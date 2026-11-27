export type CheckType = 'HTTP' | 'HEALTH';
export type AlertKind = 'FAILURE' | 'RECOVERY';

export const CHECK_TYPES: CheckType[] = ['HTTP', 'HEALTH'];
export const ALERT_KINDS: AlertKind[] = ['FAILURE', 'RECOVERY'];

export interface ConfigCheck {
  slug: string;
  name: string;
  description?: string;
  /** HTTP: the URL must answer with 2xx. HEALTH: additionally, every service in the JSON body must be ONLINE. */
  type: CheckType;
  url: string;
  public: boolean;
}

export interface ConfigProject {
  slug: string;
  name: string;
  description?: string;
  public: boolean;
  checks: ConfigCheck[];
}

export interface ConfigGroup {
  slug: string;
  name: string;
  description?: string;
  public: boolean;
  projects: ConfigProject[];
  /** Mail addresses that hear about status changes of this group's checks. */
  recipients: string[];
  /** Which changes are mailed; both when left out. */
  alertOn: AlertKind[];
}

export interface Configuration {
  groups: ConfigGroup[];
}
