import { bootstrap } from '@kominal/common-nestjs';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { StatuspageModule } from './statuspage.module';

// The status page is public and has no authenticated route, so it starts without OIDC settings.
void bootstrap(AppModule, [StatuspageModule], true, true, { requireOidc: false }).catch((error: unknown) => {
  new Logger('Bootstrap').error(error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exit(1);
});
