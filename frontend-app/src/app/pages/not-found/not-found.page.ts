import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

/** For addresses that do not exist; the list pages also show it when the API answers 404 for a group or project. */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="card items-center py-10 text-center" data-testid="not-found">
      <i class="fas fa-compass text-muted-color text-4xl" aria-hidden="true"></i>
      <h1 class="text-color m-0 text-xl font-semibold">{{ 'error.notFound.title' | translate }}</h1>
      <span class="text-muted-color">{{ 'error.notFound.text' | translate }}</span>
      <a routerLink="/" class="text-primary font-semibold">{{ 'error.notFound.action' | translate }}</a>
    </div>
  `,
  host: { class: 'status-page' },
})
export class NotFoundPage {}
