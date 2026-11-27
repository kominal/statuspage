import { parseConfiguration } from '@helpers/configuration.helper';
import { ConfigCheck, ConfigGroup, ConfigProject, Configuration } from '@models/configuration.model';
import { Injectable } from '@nestjs/common';
import { existsSync, readFileSync } from 'fs';

const DEFAULT_CONFIGURATION_FILE = '/data/configuration.json';

export interface ConfiguredCheck {
  group: ConfigGroup;
  project: ConfigProject;
  check: ConfigCheck;
}

/** `CONFIGURATION` holds the JSON itself; without it the file `CONFIGURATION_FILE` (default /data/configuration.json) is read. */
export function loadConfiguration(env: NodeJS.ProcessEnv = process.env): Configuration {
  if (env.CONFIGURATION?.trim()) {
    return parseConfiguration(env.CONFIGURATION);
  }
  const file = env.CONFIGURATION_FILE?.trim() ? env.CONFIGURATION_FILE.trim() : DEFAULT_CONFIGURATION_FILE;
  if (!existsSync(file)) {
    throw new Error(`No configuration: set CONFIGURATION to the JSON or provide the file ${file}.`);
  }
  return parseConfiguration(readFileSync(file, 'utf8'));
}

/** What is monitored. Read and validated once at start; the application does not start with a broken configuration. */
@Injectable()
export class ConfigurationService {
  public readonly configuration: Configuration = loadConfiguration();

  /** Every check, public or not: hidden checks are monitored and mailed like the others. */
  public allChecks(): ConfiguredCheck[] {
    return this.configuration.groups.flatMap((group) => group.projects.flatMap((project) => project.checks.map((check) => ({ group, project, check }))));
  }

  public publicGroups(): ConfigGroup[] {
    return this.configuration.groups.filter((group) => group.public);
  }

  public publicGroup(groupSlug: string): ConfigGroup | undefined {
    return this.publicGroups().find((group) => group.slug === groupSlug);
  }

  /** Projects of a group the page may show. */
  public publicProjects(group: ConfigGroup): ConfigProject[] {
    return group.projects.filter((project) => project.public);
  }

  public publicProject(groupSlug: string, projectSlug: string): { group: ConfigGroup; project: ConfigProject } | undefined {
    const group = this.publicGroup(groupSlug);
    const project = group ? this.publicProjects(group).find((candidate) => candidate.slug === projectSlug) : undefined;
    return group && project ? { group, project } : undefined;
  }

  /** Checks of a project the page may show. */
  public publicChecks(project: ConfigProject): ConfigCheck[] {
    return project.checks.filter((check) => check.public);
  }
}
