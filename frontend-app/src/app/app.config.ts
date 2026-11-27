import { HttpResponse, HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, importProvidersFrom, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, TitleStrategy, withComponentInputBinding } from '@angular/router';
import { loadingInterceptorFn } from '@helpers/loading.interceptor';
import { TranslateTitleStrategy } from '@helpers/title.strategy';
import { PRIMENG_LICENSE } from '@kominal/common-angular/license';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { definePreset, palette } from '@primeuix/themes';
import Preset from '@primeuix/themes/material';
import { providePrimeNG } from 'primeng/config';
import { map } from 'rxjs';
import { ApiModule } from './api/backend-core/api.module';
import { routes } from './app.routes';

const DATE_STRING = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:.\d+)?(?:Z|(\+|-)([\d|:]*))?$/;

function parseDates(body: object): unknown {
  return JSON.parse(JSON.stringify(body), (_, value: unknown) => (typeof value === 'string' && DATE_STRING.test(value) ? new Date(value) : value));
}

// The generated client types timestamps as Date; JSON delivers strings.
const dateInterceptorFn: HttpInterceptorFn = (request, next) =>
  next(request).pipe(
    map((event) => {
      if (event instanceof HttpResponse && event.body && typeof event.body === 'object' && event.headers.get('content-type')?.includes('application/json')) {
        return event.clone({ body: parseDates(event.body) });
      }
      return event;
    }),
  );

export function getAppConfig(baseUrl: string): ApplicationConfig {
  return {
    providers: [
      importProvidersFrom(ApiModule.forRoot({ rootUrl: `${baseUrl}/api/core` })),
      provideZoneChangeDetection({ eventCoalescing: true }),
      // Route parameters (:groupSlug, :projectSlug) arrive as component inputs.
      provideRouter(routes, withComponentInputBinding()),
      provideHttpClient(withInterceptors([loadingInterceptorFn, dateInterceptorFn])),
      providePrimeNG({
        license: PRIMENG_LICENSE,
        ripple: true,
        theme: {
          preset: definePreset(Preset, {
            semantic: { primary: palette('#2f7774') },
          }),
          options: { darkModeSelector: '.dark' },
        },
      }),
      { provide: TitleStrategy, useClass: TranslateTitleStrategy },
      provideTranslateService({ fallbackLang: 'de', loader: provideTranslateHttpLoader({ prefix: './i18n/', suffix: '.json' }) }),
    ],
  };
}
