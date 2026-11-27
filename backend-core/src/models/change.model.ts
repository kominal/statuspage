import { AlertKind, ConfigCheck, ConfigGroup, ConfigProject } from './configuration.model';
import { Status } from './status.model';

/** A confirmed status change of one check, as it is mailed. */
export interface Change {
  group: ConfigGroup;
  project: ConfigProject;
  check: ConfigCheck;
  status: Status;
  /** Undefined for the first status ever recorded for the check. */
  previousStatus?: Status;
  kind: AlertKind;
}
