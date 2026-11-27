import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { StatusHttpService } from '@api/services';
import { LoadError } from '@components/load-error/load-error';
import { StatusCard } from '@components/status-card/status-card';
import { refreshing } from '@helpers/refreshing';
import { TranslatePipe } from '@ngx-translate/core';
import { NotFoundPage } from '@pages/not-found/not-found.page';

/** The projects of one group. */
@Component({
  selector: 'app-projects-page',
  imports: [RouterLink, StatusCard, LoadError, NotFoundPage, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './projects.page.html',
  host: { class: 'status-page' },
})
export class ProjectsPage {
  private readonly statusHttpService = inject(StatusHttpService);

  /** Route parameter. */
  public readonly groupSlug = input.required<string>();

  protected readonly projects = refreshing(toObservable(this.groupSlug), (groupSlug, context) => this.statusHttpService.readProjects({ groupSlug }, context));
}
