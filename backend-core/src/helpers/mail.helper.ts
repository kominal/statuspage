import { Change } from '@models/change.model';
import { Status } from '@models/status.model';
import mjml2html from 'mjml';

export type MailIcon = 'success' | 'warning' | 'error';

export const STATUS_ICONS: Record<Status, MailIcon> = { [Status.ONLINE]: 'success', [Status.DEGRADED]: 'warning', [Status.OFFLINE]: 'error' };
const STATUS_LABELS: Record<Status, string> = { [Status.ONLINE]: 'Online', [Status.DEGRADED]: 'Degraded', [Status.OFFLINE]: 'Offline' };

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** The icon of the subject: the worst status among the changes. */
export function subjectIcon(changes: Change[]): string {
  if (changes.some((change) => change.status === Status.OFFLINE)) {
    return '❌';
  }
  return changes.some((change) => change.status === Status.DEGRADED) ? '⚠️' : '✅';
}

export function renderStatusMail(changes: Change[]): string {
  const cell = 'padding: 5px 15px 5px 0;';
  const rows = changes.map(
    ({ group, project, check, status, previousStatus }) => `
          <tr style="border-bottom: 1px solid #e9e9e9;">
            <td style="${cell}">${escapeHtml(group.name)}</td>
            <td style="${cell}">${escapeHtml(project.name)}</td>
            <td style="${cell}">${escapeHtml(check.name)}</td>
            <td style="${cell}">${previousStatus ? STATUS_LABELS[previousStatus] : '-'}</td>
            <td style="${cell}"><img width="24px" alt="" src="cid:${STATUS_ICONS[status]}.png" style="vertical-align: middle;" /> ${STATUS_LABELS[status]}</td>
          </tr>`,
  );

  const template = `<mjml>
  <mj-body width="1000px">
    <mj-section>
      <mj-column>
        <mj-image width="100px" src="cid:logo.png"></mj-image>
        <mj-text align="center" font-weight="bold">Statuspage Report</mj-text>
        <mj-divider border-color="#051b56"></mj-divider>
        <mj-table>
          <tr style="border-bottom: 1px solid #e9e9e9; font-weight: bold;">
            <td style="${cell}">Group</td>
            <td style="${cell}">Project</td>
            <td style="${cell}">Check</td>
            <td style="${cell}">Before</td>
            <td style="${cell}">Now</td>
          </tr>${rows.join('')}
        </mj-table>
      </mj-column>
    </mj-section>
  </mj-body>
</mjml>`;

  return mjml2html(template).html;
}
