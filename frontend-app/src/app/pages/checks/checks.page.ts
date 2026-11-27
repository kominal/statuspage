import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { StatusHttpService } from '@api/services';
import { LatencyHistory } from '@components/latency-history/latency-history';
import { LoadError } from '@components/load-error/load-error';
import { StatusCard } from '@components/status-card/status-card';
import { StatusIcon } from '@components/status-icon/status-icon';
import { refreshing } from '@helpers/refreshing';
import { TranslatePipe } from '@ngx-translate/core';
import { NotFoundPage } from '@pages/not-found/not-found.page';

/** The checks of one project, each with its response times and, for health checks, the services it reports. */
@Component({
  selector: 'app-checks-page',
  imports: [RouterLink, StatusCard, StatusIcon, LatencyHistory, LoadError, NotFoundPage, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './checks.page.html',
  host: { class: 'status-page' },
})
export class ChecksPage {
  private readonly statusHttpService = inject(StatusHttpService);

  /** Route parameters. */
  public readonly groupSlug = input.required<string>();
  public readonly projectSlug = input.required<string>();

  private readonly path = computed(() => ({ groupSlug: this.groupSlug(), projectSlug: this.projectSlug() }));

  protected readonly checks = refreshing(toObservable(this.path), (path, context) => this.statusHttpService.readChecks(path, context));
}
