import { StatusRecordEntity, StatusRecordModel } from '@entities/status-record.entity';
import { healthServices, worstStatus } from '@helpers/check.helper';
import { ConfigCheck, ConfigGroup, ConfigProject } from '@models/configuration.model';
import { Check, Group, Project, Status } from '@models/status.model';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { recordStatus } from './check.service';
import { ConfigurationService } from './configuration.service';

/** Checks run every minute; a check without a record in this window is not being monitored right now. */
const LATEST_WINDOW_MS = 15 * 60 * 1000;
const HISTORY_WINDOW_MS = 3 * 60 * 60 * 1000;

function checkKey(groupSlug: string, projectSlug: string, checkSlug: string): string {
  return JSON.stringify([groupSlug, projectSlug, checkSlug]);
}

interface LatestRecord {
  _id: { groupSlug: string; projectSlug: string; checkSlug: string };
  statusCode: number;
  status?: Status;
  data?: StatusRecordEntity['data'];
}

/**
 * What the public page shows. Everything here is filtered by the `public` flags of group, project and check:
 * a hidden element is neither listed nor reachable by its slug, and it does not colour the status of what is shown.
 */
@Injectable()
export class StatusService {
  public constructor(
    @InjectModel(StatusRecordEntity.name) private readonly statusRecordModel: StatusRecordModel,
    private readonly configurationService: ConfigurationService,
  ) {}

  public async readGroups(): Promise<Group[]> {
    const groups = this.configurationService.publicGroups();
    const statuses = await this.latestStatuses();
    return groups.map((group) => ({
      slug: group.slug,
      name: group.name,
      description: group.description,
      status: worstStatus(this.configurationService.publicProjects(group).flatMap((project) => this.checkStatuses(statuses, group, project))),
    }));
  }

  public async readProjects(groupSlug: string): Promise<Project[]> {
    const group = this.configurationService.publicGroup(groupSlug);
    if (!group) {
      throw new HttpException('exception.notFound', HttpStatus.NOT_FOUND);
    }
    const statuses = await this.latestStatuses(group.slug);
    return this.configurationService.publicProjects(group).map((project) => ({
      slug: project.slug,
      name: project.name,
      description: project.description,
      status: worstStatus(this.checkStatuses(statuses, group, project)),
    }));
  }

  public async readChecks(groupSlug: string, projectSlug: string): Promise<Check[]> {
    const found = this.configurationService.publicProject(groupSlug, projectSlug);
    if (!found) {
      throw new HttpException('exception.notFound', HttpStatus.NOT_FOUND);
    }
    const { group, project } = found;
    const checks = this.configurationService.publicChecks(project);

    const records = await this.statusRecordModel
      .find({ groupSlug: group.slug, projectSlug: project.slug, checkSlug: { $in: checks.map((check) => check.slug) }, time: { $gte: new Date(Date.now() - HISTORY_WINDOW_MS) } })
      .sort({ time: 1 })
      .lean();
    const latestLimit = Date.now() - LATEST_WINDOW_MS;

    return checks.map((check) => {
      const history = records.filter((record) => record.checkSlug === check.slug);
      const latest = history.at(-1);
      const current = latest && latest.time.getTime() >= latestLimit ? latest : undefined;
      return {
        slug: check.slug,
        name: check.name,
        description: check.description,
        status: current ? recordStatus(check.type, current) : Status.DEGRADED,
        history: history.map((record) => ({ time: record.time, latency: record.latency, status: recordStatus(check.type, record) })),
        services: check.type === 'HEALTH' && current ? healthServices(current.data) : [],
      };
    });
  }

  /** Status of each public check of a project; a check without a recent record counts as DEGRADED. */
  private checkStatuses(statuses: Map<string, LatestRecord>, group: ConfigGroup, project: ConfigProject): Status[] {
    return this.configurationService.publicChecks(project).map((check: ConfigCheck) => {
      const latest = statuses.get(checkKey(group.slug, project.slug, check.slug));
      return latest ? recordStatus(check.type, latest) : Status.DEGRADED;
    });
  }

  /** The newest record of every check, read with one query. */
  private async latestStatuses(groupSlug?: string): Promise<Map<string, LatestRecord>> {
    const records = await this.statusRecordModel.aggregate<LatestRecord>([
      { $match: { ...(groupSlug ? { groupSlug } : {}), time: { $gte: new Date(Date.now() - LATEST_WINDOW_MS) } } },
      { $sort: { time: -1 } },
      { $group: { _id: { groupSlug: '$groupSlug', projectSlug: '$projectSlug', checkSlug: '$checkSlug' }, statusCode: { $first: '$statusCode' }, status: { $first: '$status' }, data: { $first: '$data' } } },
    ]);
    return new Map(records.map((record) => [checkKey(record._id.groupSlug, record._id.projectSlug, record._id.checkSlug), record]));
  }
}
