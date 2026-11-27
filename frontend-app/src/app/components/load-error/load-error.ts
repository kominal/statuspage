import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { MessageModule } from 'primeng/message';

/** Shown when the status could not be loaded; the page keeps trying every minute. */
@Component({
  selector: 'app-load-error',
  imports: [MessageModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<p-message severity="warn" icon="fas fa-triangle-exclamation" data-testid="load-error">{{ 'error.unavailable' | translate }}</p-message>`,
})
export class LoadError {}
