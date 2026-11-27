import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StatusHttpService } from '@api/services';
import { LoadError } from '@components/load-error/load-error';
import { StatusCard } from '@components/status-card/status-card';
import { StatusIcon } from '@components/status-icon/status-icon';
import { refreshing } from '@helpers/refreshing';
import { STATUS_PRESENTATION, worstStatus } from '@helpers/status';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';

/** The start page: the overall status and one card per group. */
@Component({
  selector: 'app-groups-page',
  imports: [RouterLink, StatusCard, StatusIcon, LoadError, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './groups.page.html',
  host: { class: 'status-page' },
})
export class GroupsPage {
  private readonly statusHttpService = inject(StatusHttpService);

  protected readonly groups = refreshing(of(undefined), (_, context) => this.statusHttpService.readGroups(undefined, context));

  protected readonly overall = computed(() => {
    const groups = this.groups().value;
    return groups ? worstStatus(groups.map((group) => group.status)) : undefined;
  });
  protected readonly presentation = STATUS_PRESENTATION;
}
