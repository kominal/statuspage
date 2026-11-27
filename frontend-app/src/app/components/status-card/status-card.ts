import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StatusIcon } from '@components/status-icon/status-icon';
import { Status, STATUS_PRESENTATION } from '@helpers/status';
import { TranslatePipe } from '@ngx-translate/core';

/** One group, project or check: status icon, name, description and the status in words. Further content goes below. */
@Component({
  selector: 'app-status-card',
  imports: [StatusIcon, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './status-card.html',
  host: { class: 'card' },
})
export class StatusCard {
  public readonly status = input.required<Status>();
  public readonly name = input.required<string>();
  public readonly description = input<string>();

  protected readonly presentation = computed(() => STATUS_PRESENTATION[this.status()]);
}
