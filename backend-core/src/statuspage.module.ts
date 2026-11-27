import { HealthController } from '@controllers/health.controller';
import { StatusController } from '@controllers/status.controller';
import { CheckStateEntity, CheckStateSchema } from '@entities/check-state.entity';
import { StatusRecordEntity, StatusRecordSchema } from '@entities/status-record.entity';
import { Module, ModuleMetadata } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CheckScheduler } from '@schedulers/check.scheduler';
import { CheckService } from '@services/check.service';
import { ConfigurationService } from '@services/configuration.service';
import { HealthService } from '@services/health.service';
import { MailService } from '@services/mail.service';
import { StatusService } from '@services/status.service';

// Exported as a named const so the swagger generator (bootstrap with GENERATE_SWAGGER) can reflect over it.
export const moduleMetadata: ModuleMetadata = {
  imports: [
    MongooseModule.forFeature([
      { name: StatusRecordEntity.name, schema: StatusRecordSchema },
      { name: CheckStateEntity.name, schema: CheckStateSchema },
    ]),
  ],
  controllers: [StatusController, HealthController],
  providers: [ConfigurationService, StatusService, CheckService, CheckScheduler, MailService, HealthService],
};

@Module(moduleMetadata)
export class StatuspageModule {}
