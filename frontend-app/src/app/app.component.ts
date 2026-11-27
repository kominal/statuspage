import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LanguageService } from '@services/language.service';
import { LayoutService } from '@services/layout.service';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ProgressSpinnerModule],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'flex flex-col h-full' },
})
export class AppComponent {
  protected readonly layoutService = inject(LayoutService);

  public constructor() {
    inject(LanguageService).start();

    // The page follows the system's colour scheme; PrimeNG and Tailwind both switch on the `dark` class.
    const darkMode = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (): void => {
      document.documentElement.classList.toggle('dark', darkMode.matches);
    };
    apply();
    darkMode.addEventListener('change', apply);
  }
}
