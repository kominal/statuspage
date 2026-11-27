import { getMailSettings, getName } from '@helpers/environment';
import { ERROR_ICON, LOGO_ICON, SUCCESS_ICON, WARNING_ICON } from '@helpers/mail-icons';
import { MailIcon, renderStatusMail, STATUS_ICONS, subjectIcon } from '@helpers/mail.helper';
import { Change } from '@models/change.model';
import { ISendMailOptions, MailerService } from '@nestjs-modules/mailer';
import { Injectable, Logger } from '@nestjs/common';

const ICON_IMAGES: Record<MailIcon, string> = { success: SUCCESS_ICON, warning: WARNING_ICON, error: ERROR_ICON };

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  public constructor(private readonly mailerService: MailerService) {}

  /** One mail per recipient with all status changes of this minute. Never throws: a mail server outage must not stop the checks. */
  public async sendStatusChangeMail(recipient: string, changes: Change[]): Promise<void> {
    const settings = getMailSettings();
    if (!settings) {
      this.logger.warn('MAIL_CONNECTION_STRING or MAIL_SENDER is not set, skipping the status mail.');
      return;
    }

    const icons = [...new Set(changes.map((change) => STATUS_ICONS[change.status]))];
    const attachments: ISendMailOptions['attachments'] = [{ filename: 'logo.png', path: LOGO_ICON, cid: 'logo.png', contentDisposition: 'inline' }, ...icons.map((icon) => ({ filename: `${icon}.png`, path: ICON_IMAGES[icon], cid: `${icon}.png`, contentDisposition: 'inline' as const }))];
    const name = getName();

    try {
      await this.mailerService.sendMail({
        to: recipient,
        from: `"Statuspage" <${settings.sender}>`,
        subject: `${subjectIcon(changes)} ${name ? `| ${name} ` : ''}| Statuspage Report`,
        html: renderStatusMail(changes),
        attachments,
      });
      this.logger.log(`Status mail with ${changes.length} change(s) sent to ${recipient}.`);
    } catch (error) {
      this.logger.error(`Failed to send the status mail to ${recipient}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
