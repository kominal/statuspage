import { AlertKind, CheckType } from '@models/configuration.model';
import { HealthServiceStatus, Status } from '@models/status.model';

const SEVERITY: Record<Status, number> = { [Status.ONLINE]: 0, [Status.DEGRADED]: 1, [Status.OFFLINE]: 2 };

/**
 * The services a health endpoint lists in its body (`{ "services": [{ "name": "Database", "status": "ONLINE" }] }`).
 * Anything a service reports other than ONLINE or DEGRADED counts as OFFLINE; a body of another shape lists nothing.
 */
export function healthServices(body: unknown): HealthServiceStatus[] {
  const services = typeof body === 'object' && body !== null ? (body as { services?: unknown }).services : undefined;
  if (!Array.isArray(services)) {
    return [];
  }
  return services
    .filter((service): service is { name: unknown; status: unknown } => typeof service === 'object' && service !== null)
    .map((service) => ({
      name: typeof service.name === 'string' ? service.name : 'Service',
      status: service.status === Status.ONLINE || service.status === Status.DEGRADED ? (service.status as Status) : Status.OFFLINE,
    }));
}

/**
 * What one probe says about a check:
 * - no answer (status code 0) or an answer outside 2xx → OFFLINE;
 * - a health check that answers 2xx but lists a service that is not ONLINE → DEGRADED;
 * - otherwise ONLINE.
 */
export function evaluateCheck(type: CheckType, statusCode: number, services: HealthServiceStatus[]): Status {
  if (statusCode < 200 || statusCode >= 300) {
    return Status.OFFLINE;
  }
  if (type === 'HEALTH' && services.some((service) => service.status !== Status.ONLINE)) {
    return Status.DEGRADED;
  }
  return Status.ONLINE;
}

/** The status of a group or project is the worst status among its checks; without checks it is ONLINE. */
export function worstStatus(statuses: Status[]): Status {
  return statuses.reduce<Status>((worst, status) => (SEVERITY[status] > SEVERITY[worst] ? status : worst), Status.ONLINE);
}

/** A change back to ONLINE is a recovery; every other change is a failure (including DEGRADED ↔ OFFLINE). */
export function alertKind(status: Status): AlertKind {
  return status === Status.ONLINE ? 'RECOVERY' : 'FAILURE';
}

/** Runs `task` for every item, at most `limit` at a time, and keeps the order of the results. */
export async function mapConcurrently<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await task(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}
