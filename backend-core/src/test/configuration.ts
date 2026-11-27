import { parseConfiguration } from '@helpers/configuration.helper';
import { ConfigGroup, Configuration } from '@models/configuration.model';
import { ConfigurationService, ConfiguredCheck } from '@services/configuration.service';

const check = (slug: string, type: 'HTTP' | 'HEALTH', isPublic = true): Record<string, unknown> => ({ slug, name: slug, type, url: `https://${slug}.example.com/`, public: isPublic });

/**
 * - acme (public): web (public: http, health, internal check hidden), secret (hidden project with public checks)
 * - hidden-group (hidden) with a public project and public check
 */
export const TEST_CONFIGURATION: Configuration = parseConfiguration(
  JSON.stringify({
    groups: [
      {
        slug: 'acme',
        name: 'Acme',
        description: 'Acme services',
        public: true,
        recipients: ['ops@example.com'],
        projects: [
          { slug: 'web', name: 'Web', public: true, checks: [check('http', 'HTTP'), check('health', 'HEALTH'), check('internal', 'HTTP', false)] },
          { slug: 'secret', name: 'Secret', public: false, checks: [check('http', 'HTTP'), check('health', 'HEALTH')] },
        ],
      },
      { slug: 'hidden-group', name: 'Hidden', public: false, projects: [{ slug: 'app', name: 'App', public: true, checks: [check('http', 'HTTP')] }] },
    ],
  }),
);

/** ConfigurationService without reading the environment. */
export function testConfigurationService(configuration: Configuration = TEST_CONFIGURATION): ConfigurationService {
  const service = Object.create(ConfigurationService.prototype) as ConfigurationService;
  Object.defineProperty(service, 'configuration', { value: configuration });
  return service;
}

export function configured(groupSlug: string, projectSlug: string, checkSlug: string, configuration: Configuration = TEST_CONFIGURATION): ConfiguredCheck {
  const found = testConfigurationService(configuration)
    .allChecks()
    .find(({ group, project, check: candidate }) => group.slug === groupSlug && project.slug === projectSlug && candidate.slug === checkSlug);
  if (!found) {
    throw new Error(`No check ${groupSlug}/${projectSlug}/${checkSlug} in the test configuration`);
  }
  return found;
}

export function withGroup(overrides: Partial<ConfigGroup>): Configuration {
  return { groups: [{ ...TEST_CONFIGURATION.groups[0], ...overrides }, ...TEST_CONFIGURATION.groups.slice(1)] };
}
