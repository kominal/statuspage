import { inject, Injectable, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

export type Language = 'de' | 'en';

const STORAGE_KEY = 'language';

function storedLanguage(): Language | undefined {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'de' || stored === 'en' ? stored : undefined;
  } catch {
    return undefined;
  }
}

/** German or English: what the visitor chose before, else the browser's language. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translateService = inject(TranslateService);

  public readonly language = signal<Language>('de');

  public start(): void {
    this.apply(storedLanguage() ?? (navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en'));
  }

  public use(language: Language): void {
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Private mode: the choice lasts for this visit.
    }
    this.apply(language);
  }

  private apply(language: Language): void {
    this.language.set(language);
    this.translateService.use(language);
    document.documentElement.lang = language;
  }
}
