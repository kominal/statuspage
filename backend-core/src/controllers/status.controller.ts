import { CustomOperationName } from '@kominal/common-nestjs';
import { Check, Group, Project } from '@models/status.model';
import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { StatusService } from '@services/status.service';

/** The whole API of the public page: read-only and without authentication. */
@ApiTags('status-http')
@Controller('status')
export class StatusController {
  public constructor(private readonly statusService: StatusService) {}

  @Get('groups')
  @CustomOperationName()
  public readGroups(): Promise<Group[]> {
    return this.statusService.readGroups();
  }

  @Get('groups/:groupSlug/projects')
  @CustomOperationName()
  public readProjects(@Param('groupSlug') groupSlug: string): Promise<Project[]> {
    return this.statusService.readProjects(groupSlug);
  }

  @Get('groups/:groupSlug/projects/:projectSlug/checks')
  @CustomOperationName()
  public readChecks(@Param('groupSlug') groupSlug: string, @Param('projectSlug') projectSlug: string): Promise<Check[]> {
    return this.statusService.readChecks(groupSlug, projectSlug);
  }
}
