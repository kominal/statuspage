import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Language, LanguageService } from '@services/language.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './header.html',
  host: { class: 'bg-surface-0 dark:bg-surface-900 block' },
})
export class Header {
  protected readonly languageService = inject(LanguageService);
  protected readonly languages: Language[] = ['de', 'en'];
}
