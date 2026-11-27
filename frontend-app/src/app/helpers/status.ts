import { Check } from '@api/models';

export type Status = Check['status'];

const SEVERITY: Record<Status, number> = { ONLINE: 0, DEGRADED: 1, OFFLINE: 2 };

export interface StatusPresentation {
  /** Font Awesome classes. */
  icon: string;
  /** Tailwind classes; written out in full so that Tailwind finds them. */
  background: string;
  text: string;
  /** Translation key. */
  label: string;
}

export const STATUS_PRESENTATION: Record<Status, StatusPresentation> = {
  ONLINE: { icon: 'fas fa-check', background: 'bg-green-600', text: 'text-green-700 dark:text-green-400', label: 'status.ONLINE' },
  DEGRADED: { icon: 'fas fa-triangle-exclamation', background: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-400', label: 'status.DEGRADED' },
  OFFLINE: { icon: 'fas fa-xmark', background: 'bg-red-600', text: 'text-red-700 dark:text-red-400', label: 'status.OFFLINE' },
};

/** The worst status of a list; ONLINE for an empty one. */
export function worstStatus(statuses: Status[]): Status {
  return statuses.reduce<Status>((worst, status) => (SEVERITY[status] > SEVERITY[worst] ? status : worst), 'ONLINE');
}
