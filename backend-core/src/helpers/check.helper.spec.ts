import { Status } from '@models/status.model';
import { alertKind, evaluateCheck, healthServices, mapConcurrently, worstStatus } from './check.helper';

describe('healthServices', () => {
  it('reads the services of a health body', () => {
    expect(healthServices({ services: [{ name: 'Database', status: 'ONLINE' }, { name: 'Mail', status: 'DEGRADED' }, { name: 'Queue', status: 'DOWN' }, { status: 'ONLINE' }] })).toEqual([
      { name: 'Database', status: Status.ONLINE },
      { name: 'Mail', status: Status.DEGRADED },
      { name: 'Queue', status: Status.OFFLINE },
      { name: 'Service', status: Status.ONLINE },
    ]);
  });

  it('lists nothing for any other body', () => {
    expect(healthServices(undefined)).toEqual([]);
    expect(healthServices('OK')).toEqual([]);
    expect(healthServices({ status: 'UP' })).toEqual([]);
    expect(healthServices({ services: 'none' })).toEqual([]);
  });
});

describe('evaluateCheck', () => {
  const online = [{ name: 'Database', status: Status.ONLINE }];
  const databaseDown = [{ name: 'Database', status: Status.OFFLINE }];

  it('is ONLINE for every 2xx answer', () => {
    expect(evaluateCheck('HTTP', 200, [])).toBe(Status.ONLINE);
    expect(evaluateCheck('HTTP', 204, [])).toBe(Status.ONLINE);
    expect(evaluateCheck('HEALTH', 200, online)).toBe(Status.ONLINE);
    expect(evaluateCheck('HEALTH', 200, [])).toBe(Status.ONLINE);
  });

  it('is OFFLINE without an answer or with an answer outside 2xx', () => {
    expect(evaluateCheck('HTTP', 0, [])).toBe(Status.OFFLINE);
    expect(evaluateCheck('HTTP', 404, [])).toBe(Status.OFFLINE);
    expect(evaluateCheck('HTTP', 500, [])).toBe(Status.OFFLINE);
    expect(evaluateCheck('HEALTH', 503, databaseDown)).toBe(Status.OFFLINE);
  });

  it('is DEGRADED when a health check answers but one of its services is not online', () => {
    expect(evaluateCheck('HEALTH', 200, [...online, { name: 'Mail', status: Status.DEGRADED }])).toBe(Status.DEGRADED);
    expect(evaluateCheck('HEALTH', 200, databaseDown)).toBe(Status.DEGRADED);
  });

  it('ignores a body for plain HTTP checks', () => {
    expect(evaluateCheck('HTTP', 200, databaseDown)).toBe(Status.ONLINE);
  });
});

describe('status helpers', () => {
  it('takes the worst status', () => {
    expect(worstStatus([])).toBe(Status.ONLINE);
    expect(worstStatus([Status.ONLINE, Status.DEGRADED])).toBe(Status.DEGRADED);
    expect(worstStatus([Status.DEGRADED, Status.OFFLINE, Status.ONLINE])).toBe(Status.OFFLINE);
  });

  it('calls only the return to ONLINE a recovery', () => {
    expect(alertKind(Status.ONLINE)).toBe('RECOVERY');
    expect(alertKind(Status.DEGRADED)).toBe('FAILURE');
    expect(alertKind(Status.OFFLINE)).toBe('FAILURE');
  });

  it('limits concurrency and keeps the order', async () => {
    let active = 0;
    let peak = 0;
    const results = await mapConcurrently([30, 10, 20, 5, 15], 2, async (delay) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, delay));
      active -= 1;
      return delay * 2;
    });

    expect(results).toEqual([60, 20, 40, 10, 30]);
    expect(peak).toBe(2);
  });
});
