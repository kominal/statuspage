# Statuspage

A public status page. The backend requests a list of URLs once a minute, stores every result and mails the people
responsible when a status changes. The frontend shows groups, their projects and each project's checks with the
response times of the last three hours.

- **Backend** (`backend-core/`): NestJS, MongoDB.
- **Frontend** (`frontend-app/`): Angular, PrimeNG, Tailwind; German and English.

There is no login and no admin interface: what is monitored is described in one JSON document.

## Configuration

`CONFIGURATION` holds the JSON itself; without it the file named by `CONFIGURATION_FILE` (default
`/data/configuration.json`) is read. The backend does not start with an invalid configuration and lists every problem
in its log.

```json
{
  "groups": [
    {
      "slug": "acme",
      "name": "Acme",
      "description": "Acme's products",
      "public": true,
      "recipients": ["ops@example.com"],
      "alertOn": ["FAILURE", "RECOVERY"],
      "projects": [
        {
          "slug": "shop",
          "name": "Shop",
          "public": true,
          "checks": [
            { "slug": "website", "name": "Website", "type": "HTTP", "url": "https://shop.example.com", "public": true },
            { "slug": "api", "name": "API", "type": "HEALTH", "url": "https://shop.example.com/api/health", "public": true }
          ]
        }
      ]
    }
  ]
}
```

- **`public`** on a group, project or check decides whether the page shows it. Anything hidden is still monitored and
  mailed, but it is neither listed nor reachable by its address, and it does not colour the status of what is shown.
- **`recipients`** (optional) hear about status changes of the group's checks; **`alertOn`** (optional, default both)
  limits that to failures or recoveries.
- Slugs are part of the page's addresses (`/<group>/<project>`) and must be unique within their parent.

### Checks and statuses

| Type     | Online                                                         | Degraded                                      | Offline                             |
| -------- | -------------------------------------------------------------- | --------------------------------------------- | ----------------------------------- |
| `HTTP`   | the URL answers with 2xx within 10 seconds                     | –                                             | no answer, or an answer outside 2xx |
| `HEALTH` | as `HTTP`, and every service in the JSON body reports `ONLINE` | 2xx, but at least one service is not `ONLINE` | no answer, or an answer outside 2xx |

A health endpoint answers with `{ "services": [{ "name": "Database", "status": "ONLINE" }] }`; the page lists these
services below the check.

A group or project shows the worst status of its public checks. A status change is mailed once it showed in four
probes in a row, so a single slow minute mails nobody.

### Environment variables

| Variable                    | Required | Description                                                                        |
| --------------------------- | -------- | ---------------------------------------------------------------------------------- |
| `CONFIGURATION`             | yes\*    | The configuration as JSON (\*or `CONFIGURATION_FILE` / `/data/configuration.json`) |
| `MONGODB_CONNECTION_STRING` | yes      | MongoDB the results are stored in                                                  |
| `MAIL_CONNECTION_STRING`    | no       | SMTP server for the status mails, e.g. `smtps://user:password@smtp.example.com`    |
| `MAIL_SENDER`               | no       | Sender address of the status mails                                                 |
| `NAME`                      | no       | Prefix of the mail subject, usually the name of the server the status page runs on |
| `RECORD_RETENTION_DAYS`     | no       | How long results are kept (default 90)                                             |

Without both `MAIL_*` variables no mails are sent.

## Development

Statuspage is part of the `kominal/workspace` checkout (`projects/statuspage`) and only builds there.

```bash
npm install                      # in the workspace root and in projects/statuspage
npm run install:all
npm --prefix backend-core test
npm --prefix backend-core run build
npm --prefix frontend-app run build
npm run lint && npm run format:check
```

After a change to the API: `npm --prefix backend-core run generate-swagger` regenerates `swagger.json` and the
Angular client in `frontend-app/src/app/api/backend-core`; both are committed.

## Security

See [SECURITY.md](SECURITY.md).
