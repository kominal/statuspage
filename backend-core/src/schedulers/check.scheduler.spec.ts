import { Change } from '@models/change.model';
import { Status } from '@models/status.model';
import { ProbeResult } from '@services/check.service';
import { ConfiguredCheck } from '@services/configuration.service';
import { configured, testConfigurationService, withGroup } from '../test/configuration';
import { changesByRecipient, CheckScheduler } from './check.scheduler';

const online: ProbeResult = { status: Status.ONLINE, statusCode: 200, latency: 10, services: [] };

function change(status: Status, configuration = withGroup({})): Change {
  return { ...configured('acme', 'web', 'http', configuration), status, previousStatus: status === Status.ONLINE ? Status.OFFLINE : Status.ONLINE, kind: status === Status.ONLINE ? 'RECOVERY' : 'FAILURE' };
}

describe('changesByRecipient', () => {
  it('sends every change to every recipient of the group by default', () => {
    const configuration = withGroup({ recipients: ['a@example.com', 'b@example.com'] });
    const changes = [change(Status.OFFLINE, configuration), change(Status.ONLINE, configuration)];

    expect([...changesByRecipient(changes)]).toEqual([
      ['a@example.com', changes],
      ['b@example.com', changes],
    ]);
  });

  it('honours alertOn', () => {
    const failuresOnly = withGroup({ alertOn: ['FAILURE'] });
    expect([...changesByRecipient([change(Status.ONLINE, failuresOnly)])]).toEqual([]);
    expect([...changesByRecipient([change(Status.OFFLINE, failuresOnly)]).keys()]).toEqual(['ops@example.com']);

    const recoveriesOnly = withGroup({ alertOn: ['RECOVERY'] });
    expect([...changesByRecipient([change(Status.DEGRADED, recoveriesOnly)])]).toEqual([]);
  });

  it('mails nobody for a group without recipients', () => {
    expect([...changesByRecipient([change(Status.OFFLINE, withGroup({ recipients: [] }))])]).toEqual([]);
  });
});

describe('CheckScheduler', () => {
  function createScheduler(probe: () => Promise<ProbeResult>, record: (check: ConfiguredCheck) => Promise<Change | undefined> = () => Promise.resolve(undefined)): { scheduler: CheckScheduler; probeMock: jest.Mock; sendStatusChangeMail: jest.Mock } {
    const probeMock = jest.fn(probe);
    const sendStatusChangeMail = jest.fn().mockResolvedValue(undefined);
    const scheduler = new CheckScheduler(testConfigurationService(), { probe: probeMock, record: jest.fn(record) } as never, { sendStatusChangeMail } as never);
    return { scheduler, probeMock, sendStatusChangeMail };
  }

  it('probes every configured check, hidden ones included', async () => {
    const { scheduler, probeMock, sendStatusChangeMail } = createScheduler(() => Promise.resolve(online));

    await expect(scheduler.run()).resolves.toBe(true);
    expect(probeMock).toHaveBeenCalledTimes(6);
    expect(sendStatusChangeMail).not.toHaveBeenCalled();
  });

  it('mails the changes of a round in one mail per recipient', async () => {
    const { scheduler, sendStatusChangeMail } = createScheduler(
      () => Promise.resolve(online),
      (check) => Promise.resolve({ ...check, status: Status.OFFLINE, previousStatus: Status.ONLINE, kind: 'FAILURE' }),
    );

    await scheduler.run();

    // All six checks changed, but only the acme group has a recipient: its five checks, hidden ones included.
    expect(sendStatusChangeMail).toHaveBeenCalledTimes(1);
    const [recipient, changes] = sendStatusChangeMail.mock.calls[0] as [string, Change[]];
    expect(recipient).toBe('ops@example.com');
    expect(changes.map((entry) => `${entry.project.slug}/${entry.check.slug}`)).toEqual(['web/http', 'web/health', 'web/internal', 'secret/http', 'secret/health']);
  });

  it('does not start a second round while one is running', async () => {
    let release: () => void = () => undefined;
    const blocked = new Promise<ProbeResult>((resolve) => {
      release = () => resolve(online);
    });
    const { scheduler } = createScheduler(() => blocked);

    const first = scheduler.run();
    await expect(scheduler.run()).resolves.toBe(false);
    release();
    await expect(first).resolves.toBe(true);
    await expect(scheduler.run()).resolves.toBe(true);
  });

  it('keeps probing the other checks when one cannot be stored', async () => {
    let calls = 0;
    const { scheduler, probeMock } = createScheduler(
      () => Promise.resolve(online),
      () => {
        calls += 1;
        return calls === 1 ? Promise.reject(new Error('database is down')) : Promise.resolve(undefined);
      },
    );

    await expect(scheduler.run()).resolves.toBe(true);
    expect(probeMock).toHaveBeenCalledTimes(6);
  });
});
