import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CheckHistoryEntry } from '@api/models';
import { Status, worstStatus } from '@helpers/status';
import { TranslatePipe } from '@ngx-translate/core';

// Written out in full so that Tailwind finds the classes.
const BAR_COLORS: Record<Status, string> = { ONLINE: 'bg-green-600', DEGRADED: 'bg-amber-500', OFFLINE: 'bg-red-600' };

/** Three hours of probes are 180 values; more bars than this get too thin to read on a phone. */
const MAX_BARS = 90;

interface Bar {
  time: Date;
  /** The slowest answer among the probes of the bar; 0 when none of them got an answer. */
  latency: number;
  status: Status;
  color: string;
  height: number;
}

/**
 * Bar chart of a check's probes: as high as the response time, coloured by the status. Long histories are thinned
 * out by joining neighbouring probes into one bar that shows their slowest answer and their worst status.
 */
@Component({
  selector: 'app-latency-history',
  imports: [DatePipe, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './latency-history.html',
  host: { class: 'flex flex-col gap-1' },
})
export class LatencyHistory {
  public readonly history = input.required<CheckHistoryEntry[]>();

  /** Probes that got an answer; only they have a response time. */
  private readonly answered = computed(() => this.history().filter((entry) => entry.latency > 0));

  protected readonly max = computed(() => Math.max(0, ...this.answered().map((entry) => entry.latency)));
  protected readonly average = computed(() => {
    const answered = this.answered();
    return answered.length > 0 ? Math.round(answered.reduce((sum, entry) => sum + entry.latency, 0) / answered.length) : 0;
  });

  protected readonly bars = computed((): Bar[] => {
    const history = this.history();
    const max = this.max();
    const size = Math.max(1, Math.ceil(history.length / MAX_BARS));
    const bars: Bar[] = [];
    for (let start = 0; start < history.length; start += size) {
      const probes = history.slice(start, start + size);
      const latency = Math.max(...probes.map((probe) => probe.latency));
      const status = worstStatus(probes.map((probe) => probe.status));
      bars.push({
        time: probes[0].time,
        latency,
        status,
        color: BAR_COLORS[status],
        // Probes without an answer have no response time: the bar fills the whole height so the gap is visible.
        height: latency > 0 && max > 0 ? Math.max(6, Math.round((latency / max) * 100)) : 100,
      });
    }
    return bars;
  });
}
