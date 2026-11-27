import { ALERT_KINDS, AlertKind, CHECK_TYPES, CheckType, ConfigCheck, ConfigGroup, ConfigProject, Configuration } from '@models/configuration.model';

export class ConfigurationError extends Error {
  public constructor(public readonly problems: string[]) {
    super(`Invalid configuration:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  }
}

type Json = Record<string, unknown>;

const SLUG_PATTERN = /^[A-Za-z0-9._-]+$/;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

class Validator {
  public readonly problems: string[] = [];

  public base(value: Json, path: string): { slug: string; name: string; description?: string; public: boolean } {
    const slug = typeof value.slug === 'string' ? value.slug : '';
    if (!SLUG_PATTERN.test(slug)) {
      this.problems.push(`${path}.slug must consist of letters, digits, ".", "_" and "-"`);
    }
    if (typeof value.name !== 'string' || !value.name.trim()) {
      this.problems.push(`${path}.name must be a non-empty string`);
    }
    if (value.description !== undefined && typeof value.description !== 'string') {
      this.problems.push(`${path}.description must be a string`);
    }
    if (typeof value.public !== 'boolean') {
      this.problems.push(`${path}.public must be true or false`);
    }
    return { slug, name: String(value.name), description: typeof value.description === 'string' ? value.description : undefined, public: value.public === true };
  }

  public list<T extends { slug: string }>(value: unknown, path: string, parse: (entry: Json, entryPath: string) => T): T[] {
    if (!Array.isArray(value)) {
      this.problems.push(`${path} must be a list`);
      return [];
    }
    const entries: T[] = [];
    value.forEach((entry: unknown, index) => {
      if (!isObject(entry)) {
        this.problems.push(`${path}[${index}] must be an object`);
        return;
      }
      const parsed = parse(entry, `${path}[${index}]`);
      if (entries.some((other) => other.slug === parsed.slug)) {
        this.problems.push(`${path}[${index}].slug "${parsed.slug}" is used twice`);
      }
      entries.push(parsed);
    });
    return entries;
  }

  public strings<T extends string>(value: unknown, path: string, fallback: T[], allowed?: T[]): T[] {
    if (value === undefined) {
      return fallback;
    }
    if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string' || (allowed && !allowed.includes(entry as T)))) {
      this.problems.push(`${path} must be a list of ${allowed ? allowed.join(' / ') : 'strings'}`);
      return fallback;
    }
    return value as T[];
  }

  public check(value: Json, path: string): ConfigCheck {
    const type = value.type as CheckType;
    if (!CHECK_TYPES.includes(type)) {
      this.problems.push(`${path}.type must be ${CHECK_TYPES.join(' or ')}`);
    }
    const url = typeof value.url === 'string' ? value.url : '';
    if (!/^https?:\/\/\S+$/.test(url) || !URL.canParse(url)) {
      this.problems.push(`${path}.url must be an http(s) URL`);
    }
    return { ...this.base(value, path), type, url };
  }

  public project(value: Json, path: string): ConfigProject {
    return { ...this.base(value, path), checks: this.list(value.checks, `${path}.checks`, (entry, entryPath) => this.check(entry, entryPath)) };
  }

  public group(value: Json, path: string): ConfigGroup {
    return {
      ...this.base(value, path),
      projects: this.list(value.projects, `${path}.projects`, (entry, entryPath) => this.project(entry, entryPath)),
      recipients: this.strings<string>(value.recipients, `${path}.recipients`, []),
      alertOn: this.strings<AlertKind>(value.alertOn, `${path}.alertOn`, ALERT_KINDS, ALERT_KINDS),
    };
  }
}

/**
 * Reads the JSON that describes what is monitored (groups → projects → checks) and reports every problem at once.
 * The status page has no admin interface: this file is the whole configuration.
 */
export function parseConfiguration(raw: string): Configuration {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    throw new ConfigurationError([`not valid JSON: ${error instanceof Error ? error.message : String(error)}`]);
  }
  if (!isObject(json)) {
    throw new ConfigurationError(['the configuration must be an object with a "groups" list']);
  }

  const validator = new Validator();
  const groups = validator.list(json.groups, 'groups', (entry, path) => validator.group(entry, path));
  if (validator.problems.length > 0) {
    throw new ConfigurationError(validator.problems);
  }
  return { groups };
}
