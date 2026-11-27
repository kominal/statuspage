import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Status, STATUS_PRESENTATION } from '@helpers/status';
import { TranslatePipe } from '@ngx-translate/core';

/** The coloured round icon of a status. `small` is the size used for the services of a health check. */
@Component({
  selector: 'app-status-icon',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <span class="flex shrink-0 items-center justify-center rounded-full text-white" [class]="classes()" role="img" [attr.aria-label]="presentation().label | translate">
      <i [class]="presentation().icon" aria-hidden="true"></i>
    </span>
  `,
})
export class StatusIcon {
  public readonly status = input.required<Status>();
  public readonly small = input(false);

  protected readonly presentation = computed(() => STATUS_PRESENTATION[this.status()]);
  // One string: Angular splits a string at spaces, but takes every entry of an array as a single class name.
  protected readonly classes = computed(() => `${this.presentation().background} ${this.small() ? 'h-6 w-6 text-xs' : 'h-10 w-10 text-lg'}`);
}
