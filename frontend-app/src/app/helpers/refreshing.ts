import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, Observable, of, scan, startWith, switchMap, timer } from 'rxjs';
import { BLOCKING } from './loading.interceptor';

/** The checks run once a minute, so that is how often the page asks again. */
export const REFRESH_INTERVAL_MS = 60_000;

export interface Loaded<T> {
  /** Undefined until the first answer; kept when a later refresh fails. */
  value?: T;
  /** `notFound`: the address does not exist (any more). `unavailable`: the status could not be loaded. */
  error?: 'notFound' | 'unavailable';
}

/**
 * Loads data for the given parameters and reloads it every minute. The first request of each parameter set shows
 * the global spinner; refreshes run in the background, and a failed refresh keeps the data that is on screen.
 * Must be called in an injection context (a field initialiser); the polling ends with the component.
 */
export function refreshing<P, T>(params$: Observable<P>, load: (params: P, context: HttpContext) => Observable<T>): Signal<Loaded<T>> {
  return toSignal(
    params$.pipe(
      switchMap((params) =>
        timer(0, REFRESH_INTERVAL_MS).pipe(
          switchMap((round) =>
            load(params, new HttpContext().set(BLOCKING, round === 0)).pipe(
              map((value): Loaded<T> => ({ value })),
              catchError((error: unknown) => of<Loaded<T>>({ error: error instanceof HttpErrorResponse && error.status === 404 ? 'notFound' : 'unavailable' })),
            ),
          ),
          scan((previous, current) => (current.error === 'unavailable' ? { ...previous, error: current.error } : current), {} as Loaded<T>),
          startWith<Loaded<T>>({}),
        ),
      ),
    ),
    { initialValue: {} },
  );
}
