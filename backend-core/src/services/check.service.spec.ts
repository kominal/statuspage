import { Status } from '@models/status.model';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { configured } from '../test/configuration';
import { startTestDatabase, TestDatabase } from '../test/database';
import { CheckService, ProbeResult, recordStatus, stateStatus } from './check.service';

const result = (status: Status, statusCode = status === Status.ONLINE ? 200 : 500): ProbeResult => ({ status, statusCode, latency: 42, services: [] });

describe('CheckService', () => {
  let database: TestDatabase;
  let service: CheckService;
  const http = configured('acme', 'web', 'http');
  const health = configured('acme', 'web', 'health');

  beforeAll(async () => {
    database = await startTestDatabase();
    service = new CheckService(database.statusRecordModel, database.checkStateModel);
  });
  afterEach(() => database.clear());
  afterAll(() => database.stop());

  /** Records the same status `times` minutes in a row and returns what each call reported. */
  async function recordTimes(times: number, status: Status, startMinute: number): Promise<(Status | undefined)[]> {
    const changes: (Status | undefined)[] = [];
    for (let index = 0; index < times; index += 1) {
      changes.push((await service.record(http, result(status), new Date(2026, 10, 27, 12, startMinute + index)))?.status);
    }
    return changes;
  }

  describe('record', () => {
    it('stores every result with its status', async () => {
      await service.record(health, { status: Status.DEGRADED, statusCode: 200, latency: 80, services: [{ name: 'Mail', status: Status.OFFLINE }] });

      const stored = await database.statusRecordModel.find().lean();
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({ groupSlug: 'acme', projectSlug: 'web', checkSlug: 'health', statusCode: 200, latency: 80, status: Status.DEGRADED, data: { services: [{ name: 'Mail', status: Status.OFFLINE }] }, createdBy: 'System', version: 0 });
      expect(stored[0].uuid).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('stores a healthy check as the baseline without reporting a change', async () => {
      expect(await recordTimes(6, Status.ONLINE, 0)).toEqual([undefined, undefined, undefined, undefined, undefined, undefined]);
      await expect(database.checkStateModel.findOne().lean()).resolves.toMatchObject({ status: Status.ONLINE, statusCode: 200 });
    });

    it('reports a failure once it showed four times in a row, and then not again', async () => {
      await recordTimes(4, Status.ONLINE, 0);

      expect(await recordTimes(5, Status.OFFLINE, 4)).toEqual([undefined, undefined, undefined, Status.OFFLINE, undefined]);

      const change = await service.record(http, result(Status.OFFLINE), new Date(2026, 10, 27, 12, 20));
      expect(change).toBeUndefined();
    });

    it('describes the change', async () => {
      await recordTimes(4, Status.ONLINE, 0);
      await recordTimes(3, Status.OFFLINE, 4);

      await expect(service.record(http, result(Status.OFFLINE), new Date(2026, 10, 27, 12, 7))).resolves.toMatchObject({ status: Status.OFFLINE, previousStatus: Status.ONLINE, kind: 'FAILURE', check: { slug: 'http' }, group: { slug: 'acme' } });
    });

    it('reports the recovery', async () => {
      await recordTimes(4, Status.ONLINE, 0);
      await recordTimes(4, Status.OFFLINE, 4);

      expect(await recordTimes(4, Status.ONLINE, 8)).toEqual([undefined, undefined, undefined, Status.ONLINE]);
    });

    it('does not report a blip', async () => {
      await recordTimes(4, Status.ONLINE, 0);

      expect(await recordTimes(2, Status.OFFLINE, 4)).toEqual([undefined, undefined]);
      expect(await recordTimes(5, Status.ONLINE, 6)).toEqual([undefined, undefined, undefined, undefined, undefined]);
    });

    it('reports a check that is down from its first record on', async () => {
      expect(await recordTimes(4, Status.OFFLINE, 0)).toEqual([undefined, undefined, undefined, Status.OFFLINE]);
    });

    it('does not mail when a healthy check is first seen by the new version', async () => {
      // State and records as the old version wrote them: status codes only.
      const key = { groupSlug: 'acme', projectSlug: 'web', checkSlug: 'http' };
      await database.checkStateModel.create({ ...key, statusCode: 200 });
      for (let minute = 0; minute < 3; minute += 1) {
        await database.statusRecordModel.create({ ...key, time: new Date(2026, 10, 27, 11, minute), statusCode: 200, latency: 10 });
      }

      expect(await recordTimes(3, Status.ONLINE, 0)).toEqual([undefined, undefined, undefined]);
    });

    it('treats changing error codes as one outage', async () => {
      await recordTimes(4, Status.ONLINE, 0);
      await recordTimes(4, Status.OFFLINE, 4);

      const change = await service.record(http, result(Status.OFFLINE, 502), new Date(2026, 10, 27, 12, 9));
      expect(change).toBeUndefined();
    });
  });

  describe('legacy data', () => {
    it('derives the status of old records and states', () => {
      expect(recordStatus('HTTP', { statusCode: 200 })).toBe(Status.ONLINE);
      expect(recordStatus('HTTP', { statusCode: 0 })).toBe(Status.OFFLINE);
      expect(recordStatus('HEALTH', { statusCode: 200, data: { services: [{ name: 'Database', status: Status.OFFLINE }] } })).toBe(Status.DEGRADED);
      expect(recordStatus('HTTP', { statusCode: 500, status: Status.DEGRADED })).toBe(Status.DEGRADED);
      expect(stateStatus({ statusCode: 200 })).toBe(Status.ONLINE);
      expect(stateStatus({ statusCode: 0 })).toBe(Status.OFFLINE);
    });
  });

  describe('probe', () => {
    let server: Server;
    let origin: string;

    beforeAll(async () => {
      server = createServer((request, response) => {
        const send = (status: number, body: unknown): void => {
          response.writeHead(status, { 'Content-Type': 'application/json' });
          response.end(JSON.stringify(body));
        };
        switch (request.url) {
          case '/ok':
            return send(200, {});
          case '/created':
            return send(201, {});
          case '/missing':
            return send(404, {});
          case '/health-ok':
            return send(200, { services: [{ name: 'Database', status: 'ONLINE' }] });
          case '/health-degraded':
            return send(200, {
              services: [
                { name: 'Database', status: 'ONLINE' },
                { name: 'Mail', status: 'OFFLINE' },
              ],
            });
          case '/health-down':
            return send(503, { services: [{ name: 'Database', status: 'OFFLINE' }] });
          case '/not-json':
            response.writeHead(200, { 'Content-Type': 'text/html' });
            return response.end('<html></html>');
          default:
            return request.socket.destroy();
        }
      });
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });
    afterAll(() => new Promise((resolve) => server.close(resolve)));

    const probe = (type: 'HTTP' | 'HEALTH', path: string): Promise<ProbeResult> => service.probe({ slug: 'x', name: 'x', public: true, type, url: `${origin}${path}` });

    it('keeps the real status code', async () => {
      await expect(probe('HTTP', '/ok')).resolves.toMatchObject({ statusCode: 200, status: Status.ONLINE, services: [] });
      await expect(probe('HTTP', '/created')).resolves.toMatchObject({ statusCode: 201, status: Status.ONLINE });
      await expect(probe('HTTP', '/missing')).resolves.toMatchObject({ statusCode: 404, status: Status.OFFLINE });
    });

    it('reports 0 when there is no answer', async () => {
      await expect(probe('HTTP', '/drop')).resolves.toEqual({ statusCode: 0, latency: 0, services: [], status: Status.OFFLINE });
      await expect(service.probe({ slug: 'x', name: 'x', public: true, type: 'HTTP', url: 'http://127.0.0.1:1/' })).resolves.toMatchObject({ statusCode: 0, status: Status.OFFLINE });
    });

    it('reads the services of a health endpoint', async () => {
      await expect(probe('HEALTH', '/health-ok')).resolves.toMatchObject({ statusCode: 200, status: Status.ONLINE, services: [{ name: 'Database', status: Status.ONLINE }] });
      await expect(probe('HEALTH', '/health-degraded')).resolves.toMatchObject({ statusCode: 200, status: Status.DEGRADED });
      await expect(probe('HEALTH', '/health-down')).resolves.toMatchObject({ statusCode: 503, status: Status.OFFLINE, services: [{ name: 'Database', status: Status.OFFLINE }] });
    });

    it('accepts a health endpoint that does not answer with JSON', async () => {
      await expect(probe('HEALTH', '/not-json')).resolves.toMatchObject({ statusCode: 200, status: Status.ONLINE, services: [] });
    });
  });
});
