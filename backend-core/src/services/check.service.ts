import { CheckStateEntity, CheckStateModel } from '@entities/check-state.entity';
import { StatusRecordEntity, StatusRecordModel } from '@entities/status-record.entity';
import { alertKind, evaluateCheck, healthServices } from '@helpers/check.helper';
import { Change } from '@models/change.model';
import { CheckType, ConfigCheck } from '@models/configuration.model';
import { HealthServiceStatus, Status } from '@models/status.model';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { v4 } from 'uuid';
import { ConfiguredCheck } from './configuration.service';

export const CHECK_TIMEOUT_MS = 10_000;
/** A new status must show in this many probes in a row (the current one included) before it counts as a change. */
export const CONFIRMATIONS = 4;

export interface ProbeResult {
  statusCode: number;
  latency: number;
  services: HealthServiceStatus[];
  status: Status;
}

/** The status of a stored record; records written before the status was stored are evaluated from what they hold. */
export function recordStatus(type: CheckType, record: Pick<StatusRecordEntity, 'status' | 'statusCode' | 'data'>): Status {
  return record.status ?? evaluateCheck(type, record.statusCode, healthServices(record.data));
}

/** States written before the status was stored only knew "200" and "anything else". */
export function stateStatus(state: Pick<CheckStateEntity, 'status' | 'statusCode'>): Status {
  return state.status ?? (state.statusCode === 200 ? Status.ONLINE : Status.OFFLINE);
}

@Injectable()
export class CheckService {
  private readonly logger = new Logger(CheckService.name);

  public constructor(
    @InjectModel(StatusRecordEntity.name) private readonly statusRecordModel: StatusRecordModel,
    @InjectModel(CheckStateEntity.name) private readonly checkStateModel: CheckStateModel,
  ) {}

  /** Requests the check's URL once. Never throws: no answer within 10 seconds is a result, too. */
  public async probe(check: ConfigCheck): Promise<ProbeResult> {
    const start = Date.now();
    try {
      const response = await fetch(check.url, { headers: { 'User-Agent': 'kominal-statuspage', Accept: 'application/json, */*' }, signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
      const latency = Date.now() - start;

      let services: HealthServiceStatus[] = [];
      if (check.type === 'HEALTH') {
        // A health endpoint that answers 503 still says which service is down.
        services = healthServices(await response.json().catch(() => undefined));
      } else {
        await response.body?.cancel();
      }

      return { statusCode: response.status, latency, services, status: evaluateCheck(check.type, response.status, services) };
    } catch {
      return { statusCode: 0, latency: 0, services: [], status: Status.OFFLINE };
    }
  }

  /**
   * Stores the result and tells whether it completes a status change: the new status must differ from the one last
   * announced and must have shown in the three probes before this one as well, so a single slow minute mails nobody.
   */
  public async record({ group, project, check }: ConfiguredCheck, result: ProbeResult, now: Date = new Date()): Promise<Change | undefined> {
    const key = { groupSlug: group.slug, projectSlug: project.slug, checkSlug: check.slug };

    const previous = await this.statusRecordModel
      .find(key)
      .sort({ time: -1 })
      .limit(CONFIRMATIONS - 1)
      .lean();

    await this.statusRecordModel.create({
      ...key,
      uuid: v4(),
      time: now,
      statusCode: result.statusCode,
      latency: result.latency,
      status: result.status,
      data: check.type === 'HEALTH' ? { services: result.services } : undefined,
      createdAt: now,
      createdBy: 'System',
      changedAt: now,
      changedBy: 'System',
      version: 0,
    });

    if (previous.length < CONFIRMATIONS - 1 || previous.some((record) => recordStatus(check.type, record) !== result.status)) {
      return undefined;
    }

    const state = await this.checkStateModel.findOne(key).lean();
    const previousStatus = state ? stateStatus(state) : undefined;
    if (previousStatus === result.status) {
      return undefined;
    }

    await this.checkStateModel.updateOne(
      key,
      {
        $set: { status: result.status, statusCode: result.statusCode, changedAt: now, changedBy: 'System' },
        $inc: { version: 1 },
        $setOnInsert: { uuid: v4(), createdAt: now, createdBy: 'System' },
      },
      { upsert: true },
    );

    this.logger.log(`Status of ${group.slug}/${project.slug}/${check.slug}: ${previousStatus ?? 'unknown'} -> ${result.status}`);

    // A check seen for the first time that is fine is a baseline, not news.
    if (previousStatus === undefined && result.status === Status.ONLINE) {
      return undefined;
    }
    return { group, project, check, status: result.status, previousStatus, kind: alertKind(result.status) };
  }
}
