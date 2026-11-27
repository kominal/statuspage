import { CustomOperationName } from '@kominal/common-nestjs';
import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { HealthReport, HealthService } from '@services/health.service';
import { Response } from 'express';

export function isHealthy(report: HealthReport): boolean {
  return report.services.every(({ status }) => status === 'ONLINE');
}

@ApiTags('health-http')
@Controller('health')
export class HealthController {
  public constructor(private readonly healthService: HealthService) {}

  // 503 while the database is unreachable, so the container health check and an outside monitor notice
  // (same behaviour as trackify and flow).
  @Get()
  @CustomOperationName()
  public readHealth(@Res({ passthrough: true }) response: Response): HealthReport {
    const report = this.healthService.readHealth();
    if (!isHealthy(report)) {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return report;
  }
}
