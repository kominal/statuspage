import { ConfigurationError, parseConfiguration } from './configuration.helper';

const check = { slug: 'frontend', name: 'Frontend', type: 'HTTP', url: 'https://example.com', public: true };
const project = { slug: 'app', name: 'App', public: true, checks: [check] };
const group = { slug: 'acme', name: 'Acme', public: true, projects: [project] };

function problemsOf(configuration: unknown): string[] {
  try {
    parseConfiguration(typeof configuration === 'string' ? configuration : JSON.stringify(configuration));
  } catch (error) {
    if (error instanceof ConfigurationError) {
      return error.problems;
    }
    throw error;
  }
  return [];
}

describe('parseConfiguration', () => {
  it('reads groups, projects and checks and fills the defaults', () => {
    expect(parseConfiguration(JSON.stringify({ groups: [group] }))).toEqual({
      groups: [{ slug: 'acme', name: 'Acme', description: undefined, public: true, recipients: [], alertOn: ['FAILURE', 'RECOVERY'], projects: [{ slug: 'app', name: 'App', description: undefined, public: true, checks: [{ ...check, description: undefined }] }] }],
    });
  });

  it('keeps recipients and alertOn', () => {
    const [parsed] = parseConfiguration(JSON.stringify({ groups: [{ ...group, recipients: ['ops@example.com'], alertOn: ['FAILURE'] }] })).groups;
    expect(parsed.recipients).toEqual(['ops@example.com']);
    expect(parsed.alertOn).toEqual(['FAILURE']);
  });

  it('rejects what is not JSON or not an object', () => {
    expect(problemsOf('{groups')[0]).toContain('not valid JSON');
    expect(problemsOf([])).toEqual(['the configuration must be an object with a "groups" list']);
    expect(problemsOf({})).toEqual(['groups must be a list']);
  });

  it('names every problem with its path', () => {
    const problems = problemsOf({
      groups: [
        {
          ...group,
          alertOn: ['ALWAYS'],
          projects: [
            { ...project, public: 'yes', checks: [{ ...check, type: 'PING', url: 'ftp://example.com' }, { ...check }, { ...check, slug: 'has space', name: '' }] },
            { slug: 'app', name: 'Again', public: true, checks: 'none' },
          ],
        },
      ],
    });

    expect(problems).toEqual([
      'groups[0].projects[0].public must be true or false',
      'groups[0].projects[0].checks[0].type must be HTTP or HEALTH',
      'groups[0].projects[0].checks[0].url must be an http(s) URL',
      'groups[0].projects[0].checks[1].slug "frontend" is used twice',
      'groups[0].projects[0].checks[2].slug must consist of letters, digits, ".", "_" and "-"',
      'groups[0].projects[0].checks[2].name must be a non-empty string',
      'groups[0].projects[1].checks must be a list',
      'groups[0].projects[1].slug "app" is used twice',
      'groups[0].alertOn must be a list of FAILURE / RECOVERY',
    ]);
  });
});
