import { bootstrapApplication } from '@angular/platform-browser';
import { loadSentry } from '@kominal/common-angular/sentry';
import { AppComponent } from './app/app.component';
import { getAppConfig } from './app/app.config';

function showBootstrapError(): void {
  const root = document.querySelector('app-root');
  if (!root) {
    return;
  }
  // The page is otherwise blank until Angular boots; show a recoverable message instead of a white screen.
  root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;gap:16px;text-align:center;padding:24px;">
      <h1 style="font-size:1.25rem;margin:0;">We couldn't load the status page</h1>
      <p style="margin:0;color:#666;max-width:420px;">This is usually a temporary connection problem. Please check your connection and try again.</p>
      <button onclick="window.location.reload()" style="padding:8px 20px;border:none;border-radius:6px;background:#2f7774;color:#fff;font-size:1rem;cursor:pointer;">Retry</button>
    </div>`;
}

// Usage statistics go to Kominal Sentry: page views only. Local builds carry no key and report nothing.
loadSentry({ key: SENTRY_KEY, environment: SENTRY_ENVIRONMENT, project: 'statuspage', service: 'frontend-app', pageViewsOnly: true });

bootstrapApplication(AppComponent, getAppConfig(window.location.origin)).catch((error: unknown) => {
  console.error(error);
  showBootstrapError();
});
