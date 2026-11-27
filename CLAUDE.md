# statuspage

Kominal Statuspage: the public status page at **status.kominal.cloud**. It probes a configured list of URLs every minute, stores the results in MongoDB, mails confirmed status changes and shows groups → projects → checks.

Multi-app repo: NestJS backend (`backend-core/`) and Angular web app (`frontend-app/`). Part of the `kominal/workspace` root; see the root [`CLAUDE.md`](../../CLAUDE.md) for shared tooling conventions. The README documents the configuration format and every environment variable; keep it in step with the code.

The architecture follows `trackify` (which follows `sentry` and `flow`), minus everything about users:

- `@kominal/common-nestjs` bootstrap, called with `{ requireOidc: false }` — **there is no login, no tenant and no authenticated route**;
- a generated Angular client via `ng-openapi-gen` (`frontend-app/src/app/api/backend-core`, ignored by lint);
- PrimeNG 22 + Tailwind 4, ngx-translate (German as fallback, English).

## Domain

- **Configuration, not data.** What is monitored comes from one JSON document (`CONFIGURATION` or a file), parsed and validated at start by `helpers/configuration.helper.ts`; `ConfigurationService` is the only way to it. There is no admin interface and nothing about the configuration is stored in the database.
- **Visibility.** `public` on group, project and check. `StatusService` is the only reader for the page and goes through `ConfigurationService.public*`: something hidden is not listed, answers 404 by its slug (also when a hidden project's checks are public) and does not count into the status of what is shown. Hidden checks are probed and mailed like the others. Covered by `status.service.spec.ts` — this leaked once.
- **Status** (`helpers/check.helper.ts`, pure): no answer or an answer outside 2xx → `OFFLINE`; a `HEALTH` check with 2xx whose body lists a service that is not `ONLINE` → `DEGRADED`; otherwise `ONLINE`. Group and project show the worst public check. A check without a record in the last 15 minutes counts as `DEGRADED`.
- **Probing** (`CheckService.probe`): `fetch` with a 10 second limit; status code 0 means no answer. Ten checks run at a time; a round that is still running skips the next minute's round.
- **Change detection** (`CheckService.record`): a new status counts once it showed in four probes in a row (`CONFIRMATIONS`) and differs from the one last announced (`CheckStateEntity`). The first confirmed status of a check is a silent baseline when it is `ONLINE`. `FAILURE` = any change to a status other than `ONLINE`, `RECOVERY` = back to `ONLINE`; `alertOn` of the group filters the mails, not the state.
- **Records.** `StatusRecordEntity` holds one document per probe, with the status as evaluated at that time and, for health checks, only the `services` of the body (never the whole body). A TTL index removes them after `RECORD_RETENTION_DAYS` (90). Changing that value on an existing database needs the `time_1` index dropped once, MongoDB does not change the option of an existing index.
- **Legacy data.** Collections are still called `statusrecords` and `checkstates` (set explicitly on the schemas). Documents written before November 2026 have no `status`; `recordStatus` and `stateStatus` derive it. Do not remove them while such documents can exist (90 days for records, forever for states).

## Frontend

- Routes: `/` groups, `/:groupSlug` projects, `/:groupSlug/:projectSlug` checks; the slugs arrive as component inputs (`withComponentInputBinding`). These addresses are public links — keep them stable.
- `helpers/refreshing.ts` loads and reloads every minute: the first load shows the spinner, refreshes run in the background (`BLOCKING` context token), a failed refresh keeps what is on screen, a 404 turns the page into the not-found page.
- The colour scheme follows the system (`dark` class set in `AppComponent`); the language is the stored choice, else the browser's.
- Tailwind only finds class names that are written out in full: status colours live in `helpers/status.ts`. `[class]` with an array takes each entry as one class name — pass a string when an entry holds several.
- Usage statistics: `loadSentry` in `main.ts`, page views only. The key comes from the build (`SENTRY_KEY` in the frontend workflow); Sentry drops events of hosts that are not set up in its organisation.

## Commands

- Lint/format from this directory: `npm run lint`, `npm run lint:fix`, `npm run format`, `npm run format:check`. These only work inside the `workspace` wrapper.
- Install: `npm install` (root), then `npm run install:all`.
- Backend tests: `npm --prefix backend-core test` (in-memory MongoDB via `mongodb-memory-server`; `src/test/configuration.ts` holds the configuration the specs share).
- Regenerate the frontend API client after backend API changes: `npm --prefix backend-core run generate-swagger`.
- Frontend dev: `npm --prefix frontend-app run start:local` (proxies `/api/core` to `localhost:3000`). Agents use `start:local:agent` (port 4300).
- Running the built stack locally: the backend always listens on 3000, which the workspace container uses itself — preload a script that rewrites the port, start an in-memory MongoDB, serve `frontend-app/dist/browser` with `/api/core` proxied to the backend, and point checks at stub endpoints. Screenshots: `frontend-app/node_modules/playwright-core` with `/usr/bin/chromium --no-sandbox`.

## Deployment

- **Stage.** Single stage: branch `production` → `status.kominal.cloud`, built against workspace `production`. The workflows publish `ghcr.io/kominal/statuspage/{backend-core,frontend-app}:production`; the repo needs `WORKSPACE_READ_TOKEN`.
- **Deployed from the infrastructure repo** (Marc's decision, Nov 2026): services `statuspage-frontend-app` and `statuspage-backend-core` in `docker-compose.backup01.yml`. It runs on backup01 on purpose, to watch kominal01 from outside. Pushing here does not deploy; the new images go live with the next run of infrastructure's `deployment.backup01.yml`.
- The monitored checks are `statuspage.kominal-backup01.json` in the infrastructure repo (passed as `CONFIGURATION`); a change there is a change to what the page shows. Secrets: `STATUSPAGE_MONGODB_CONNECTION_STRING`, shared `MAIL_*`.
- `@nestjs/testing` is a runtime dependency: the shared bootstrap imports it, and the image ships production dependencies only.
