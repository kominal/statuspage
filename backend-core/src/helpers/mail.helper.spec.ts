import { Change } from '@models/change.model';
import { Status } from '@models/status.model';
import { configured } from '../test/configuration';
import { renderStatusMail, subjectIcon } from './mail.helper';

const change = (status: Status, previousStatus?: Status): Change => ({ ...configured('acme', 'web', 'http'), status, previousStatus, kind: status === Status.ONLINE ? 'RECOVERY' : 'FAILURE' });

describe('status mail', () => {
  it('picks the subject icon from the worst change', () => {
    expect(subjectIcon([change(Status.ONLINE)])).toBe('✅');
    expect(subjectIcon([change(Status.ONLINE), change(Status.DEGRADED)])).toBe('⚠️');
    expect(subjectIcon([change(Status.DEGRADED), change(Status.OFFLINE)])).toBe('❌');
  });

  it('renders one row per change with the matching icon and the previous status', () => {
    const html = renderStatusMail([change(Status.OFFLINE, Status.ONLINE), change(Status.DEGRADED)]);

    expect(html).toContain('Statuspage Report');
    expect(html).not.toContain('Bagpack');
    expect(html).toContain('cid:error.png');
    expect(html).toContain('cid:warning.png');
    expect(html).not.toContain('cid:success.png');
    expect(html).toMatch(/Online<\/td>\s*<td[^>]*><img[^>]*error\.png[^>]*> Offline/);
  });

  it('escapes names from the configuration', () => {
    const base = change(Status.OFFLINE);
    const html = renderStatusMail([{ ...base, check: { ...base.check, name: '<script>alert(1)</script>' } }]);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)');
  });
});
