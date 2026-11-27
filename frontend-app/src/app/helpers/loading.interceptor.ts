import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { LayoutService } from '@services/layout.service';
import { finalize } from 'rxjs';

/** Requests show the global spinner unless they opt out (the background refresh does). */
export const BLOCKING = new HttpContextToken(() => true);

let requestCount = 0;

export const loadingInterceptorFn: HttpInterceptorFn = (request, next) => {
  if (!request.context.get(BLOCKING)) {
    return next(request);
  }
  const layoutService = inject(LayoutService);
  requestCount += 1;
  const requestId = `HTTP-${requestCount}`;
  layoutService.startLoading(requestId);
  return next(request).pipe(finalize(() => layoutService.stopLoading(requestId)));
};
