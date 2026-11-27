import { mapConcurrently } from '@helpers/check.helper';
import { Change } from '@models/change.model';
import { Status } from '@models/status.model';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CheckService } from '@services/check.service';
import { ConfigurationService, ConfiguredCheck } from '@services/configuration.service';
import { MailService } from '@services/mail.service';

const CONCURRENT_CHECKS = 10;

/** Which recipient hears about which changes: a group's recipients, for the kinds of change the group asks for. */
export function changesByRecipient(changes: Change[]): Map<string, Change[]> {
  const result = new Map<string, Change[]>();
  for (const change of changes) {
    if (!change.group.alertOn.includes(change.kind)) {
      continue;
    }
    for (const recipient of change.group.recipients) {
      result.set(recipient, [...(result.get(recipient) ?? []), change]);
    }
  }
  return result;
}

@Injectable()
export class CheckScheduler {
  private readonly logger = new Logger(CheckScheduler.name);

  private running = false;

  public constructor(
    private readonly configurationService: ConfigurationService,
    private readonly checkService: CheckService,
    private readonly mailService: MailService,
  ) {}

  /**
   * Probes every configured check once a minute, ten at a time, and mails confirmed status changes. A round that is
   * still running when the next minute starts is not joined by a second one.
   *
   * @returns false when the call was skipped.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  public async run(): Promise<boolean> {
    if (this.running) {
      this.logger.warn('The previous round of checks is still running, skipping this one.');
      return false;
    }
    this.running = true;
    try {
      const results = await mapConcurrently(this.configurationService.allChecks(), CONCURRENT_CHECKS, (check) => this.runCheck(check));
      const changes = results.filter((change): change is Change => change !== undefined);

      for (const [recipient, recipientChanges] of changesByRecipient(changes)) {
        await this.mailService.sendStatusChangeMail(recipient, recipientChanges);
      }
    } catch (error) {
      this.logger.error(`Round of checks failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
    } finally {
      this.running = false;
    }
    return true;
  }

  /** One check failing to be stored (database outage) must not keep the others from being probed. */
  private async runCheck(configured: ConfiguredCheck): Promise<Change | undefined> {
    const { group, project, check } = configured;
    try {
      const result = await this.checkService.probe(check);
      if (result.status !== Status.ONLINE) {
        this.logger.log(`Check ${group.slug}/${project.slug}/${check.slug}: ${result.status} (HTTP ${result.statusCode}, ${result.latency}ms)`);
      }
      return await this.checkService.record(configured, result);
    } catch (error) {
      this.logger.error(`Check ${group.slug}/${project.slug}/${check.slug} could not be recorded: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  }
}
