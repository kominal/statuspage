export enum Status {
  ONLINE = 'ONLINE',
  DEGRADED = 'DEGRADED',
  OFFLINE = 'OFFLINE',
}

/** One service a health endpoint reports on, e.g. its database. */
export class HealthServiceStatus {
  public name: string;
  public status: Status;
}

export class Group {
  public slug: string;
  public name: string;
  public description?: string;
  public status: Status;
}

export class Project {
  public slug: string;
  public name: string;
  public description?: string;
  public status: Status;
}

/** One probe of a check. */
export class CheckHistoryEntry {
  public time: Date;
  /** Milliseconds until the answer arrived; 0 when there was none. */
  public latency: number;
  public status: Status;
}

export class Check {
  public slug: string;
  public name: string;
  public description?: string;
  public status: Status;
  /** The probes of the last three hours, oldest first. */
  public history: CheckHistoryEntry[];
  /** What a health check's endpoint reported last; empty for plain HTTP checks. */
  public services: HealthServiceStatus[];
}
