import { Status } from '@models/status.model';
import { HttpException } from '@nestjs/common';
import { testConfigurationService } from '../test/configuration';
import { startTestDatabase, TestDatabase } from '../test/database';
import { StatusService } from './status.service';

const MINUTE = 60_000;

describe('StatusService', () => {
  let database: TestDatabase;
  let service: StatusService;

  /** Stores one record `minutesAgo` minutes in the past. Without `status` it looks like a record of the old version. */
  async function record(path: string, minutesAgo: number, statusCode: number, extra: { status?: Status; latency?: number; data?: unknown } = {}): Promise<void> {
    const [groupSlug, projectSlug, checkSlug] = path.split('/');
    await database.statusRecordModel.create({ groupSlug, projectSlug, checkSlug, time: new Date(Date.now() - minutesAgo * MINUTE), statusCode, latency: extra.latency ?? 50, status: extra.status, data: extra.data });
  }

  async function allOnline(): Promise<void> {
    for (const path of ['acme/web/http', 'acme/web/health', 'acme/web/internal', 'acme/secret/http', 'acme/secret/health', 'hidden-group/app/http']) {
      await record(path, 1, 200, { status: Status.ONLINE });
    }
  }

  beforeAll(async () => {
    database = await startTestDatabase();
    service = new StatusService(database.statusRecordModel, testConfigurationService());
  });
  afterEach(() => database.clear());
  afterAll(() => database.stop());

  describe('visibility', () => {
    beforeEach(allOnline);

    it('lists only public groups', async () => {
      await expect(service.readGroups()).resolves.toEqual([{ slug: 'acme', name: 'Acme', description: 'Acme services', status: Status.ONLINE }]);
    });

    it('lists only public projects', async () => {
      await expect(service.readProjects('acme')).resolves.toEqual([{ slug: 'web', name: 'Web', description: undefined, status: Status.ONLINE }]);
    });

    it('lists only public checks', async () => {
      const checks = await service.readChecks('acme', 'web');
      expect(checks.map((check) => check.slug)).toEqual(['http', 'health']);
    });

    it('answers 404 for a hidden group, also when its project and check are public', async () => {
      await expect(service.readProjects('hidden-group')).rejects.toMatchObject({ status: 404 });
      await expect(service.readChecks('hidden-group', 'app')).rejects.toMatchObject({ status: 404 });
    });

    it('answers 404 for a hidden project, also when its checks are public', async () => {
      await expect(service.readChecks('acme', 'secret')).rejects.toBeInstanceOf(HttpException);
      await expect(service.readChecks('acme', 'secret')).rejects.toMatchObject({ status: 404 });
    });

    it('answers 404 for what does not exist', async () => {
      await expect(service.readProjects('nope')).rejects.toMatchObject({ status: 404 });
      await expect(service.readChecks('acme', 'nope')).rejects.toMatchObject({ status: 404 });
    });

    it('does not let hidden checks and projects colour what is shown', async () => {
      await record('acme/web/internal', 0, 500, { status: Status.OFFLINE });
      await record('acme/secret/http', 0, 0, { status: Status.OFFLINE });

      await expect(service.readGroups()).resolves.toMatchObject([{ slug: 'acme', status: Status.ONLINE }]);
      await expect(service.readProjects('acme')).resolves.toMatchObject([{ slug: 'web', status: Status.ONLINE }]);
    });
  });

  describe('status', () => {
    it('shows the worst public check on project and group', async () => {
      await allOnline();
      await record('acme/web/health', 0, 200, { status: Status.DEGRADED });
      await expect(service.readGroups()).resolves.toMatchObject([{ status: Status.DEGRADED }]);

      await record('acme/web/http', 0, 502, { status: Status.OFFLINE });
      await expect(service.readGroups()).resolves.toMatchObject([{ status: Status.OFFLINE }]);
      await expect(service.readProjects('acme')).resolves.toMatchObject([{ status: Status.OFFLINE }]);
    });

    it('uses the newest record of each check', async () => {
      await record('acme/web/http', 3, 500, { status: Status.OFFLINE });
      await record('acme/web/http', 1, 200, { status: Status.ONLINE });
      await record('acme/web/health', 1, 200, { status: Status.ONLINE });

      await expect(service.readProjects('acme')).resolves.toMatchObject([{ status: Status.ONLINE }]);
    });

    it('counts a check without a recent record as degraded', async () => {
      await record('acme/web/http', 1, 200, { status: Status.ONLINE });
      await record('acme/web/health', 40, 200, { status: Status.ONLINE });

      await expect(service.readProjects('acme')).resolves.toMatchObject([{ status: Status.DEGRADED }]);
      const checks = await service.readChecks('acme', 'web');
      expect(checks.map((check) => check.status)).toEqual([Status.ONLINE, Status.DEGRADED]);
    });

    it('evaluates records of the old version, which carry no status', async () => {
      await record('acme/web/http', 1, 0);
      await record('acme/web/health', 1, 200, { data: { services: [{ name: 'Database', status: 'OFFLINE' }], version: '1.2.3' } });

      const checks = await service.readChecks('acme', 'web');
      expect(checks.map((check) => check.status)).toEqual([Status.OFFLINE, Status.DEGRADED]);
    });
  });

  describe('checks', () => {
    it('returns the probes of the last three hours, oldest first, and the reported services', async () => {
      await record('acme/web/http', 200, 200, { status: Status.ONLINE, latency: 999 });
      await record('acme/web/http', 2, 200, { status: Status.ONLINE, latency: 120 });
      await record('acme/web/http', 1, 0, { status: Status.OFFLINE, latency: 0 });
      await record('acme/web/health', 1, 200, {
        status: Status.DEGRADED,
        data: {
          services: [
            { name: 'Database', status: 'ONLINE' },
            { name: 'Mail', status: 'OFFLINE' },
          ],
          secret: 'not for the page',
        },
      });

      const time = expect.any(Date) as Date;
      await expect(service.readChecks('acme', 'web')).resolves.toEqual([
        {
          slug: 'http',
          name: 'http',
          description: undefined,
          status: Status.OFFLINE,
          history: [
            { time, latency: 120, status: Status.ONLINE },
            { time, latency: 0, status: Status.OFFLINE },
          ],
          services: [],
        },
        {
          slug: 'health',
          name: 'health',
          description: undefined,
          status: Status.DEGRADED,
          history: [{ time, latency: 50, status: Status.DEGRADED }],
          services: [
            { name: 'Database', status: Status.ONLINE },
            { name: 'Mail', status: Status.OFFLINE },
          ],
        },
      ]);
    });
  });
});
