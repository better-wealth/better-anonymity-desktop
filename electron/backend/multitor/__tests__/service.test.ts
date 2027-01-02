import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getAppPath: vi.fn(() => '/mock/app'),
    getPath: vi.fn(() => '/mock/home'),
  },
}));

import { buildCommand } from '../service.js';

describe('multitor buildCommand', () => {
  const cli = '/opt/homebrew/bin/better-anonymity';

  it('passes --count for init matching better-anonymity multitor argparse', () => {
    const cmd = buildCommand(
      { tool: 'multitor', action: 'init', payload: { instances: 4 } },
      cli,
    );
    expect(cmd).toEqual([cli, 'multitor', 'init', '--count', '4']);
  });

  it('passes --config for validate when externalConfigPath is provided', () => {
    expect(
      buildCommand(
        { tool: 'multitor', action: 'validate', payload: { externalConfigPath: '/tmp/multitor.json' } },
        cli,
      ),
    ).toEqual([cli, 'multitor', 'validate', '--config', '/tmp/multitor.json']);

    expect(
      buildCommand({ tool: 'multitor', action: 'validate' }, cli),
    ).toEqual([cli, 'multitor', 'validate']);
  });

  it('drops invalid --service-name on install-launchd and uninstall-launchd', () => {
    expect(
      buildCommand(
        { tool: 'multitor', action: 'install-launchd', payload: { serviceName: 'custom.agent' } },
        cli,
      ),
    ).toEqual([cli, 'multitor', 'install-launchd']);

    expect(
      buildCommand(
        { tool: 'multitor', action: 'uninstall-launchd', payload: { serviceName: 'custom.agent' } },
        cli,
      ),
    ).toEqual([cli, 'multitor', 'uninstall-launchd']);
  });

  it('maps policy-resolve payload fields to --app, --host, and --url', () => {
    expect(
      buildCommand(
        {
          tool: 'multitor',
          action: 'policy-resolve',
          payload: { app: 'curl', host: 'example.com', url: 'https://example.com/path' },
        },
        cli,
      ),
    ).toEqual([
      cli,
      'multitor',
      'policy-resolve',
      '--app',
      'curl',
      '--host',
      'example.com',
      '--url',
      'https://example.com/path',
    ]);
  });

  it('maps legacy policyName fallback to --url, --host, or --app', () => {
    expect(
      buildCommand(
        { tool: 'multitor', action: 'policy-resolve', payload: { policyName: 'https://archive.org/details' } },
        cli,
      ),
    ).toEqual([cli, 'multitor', 'policy-resolve', '--url', 'https://archive.org/details']);

    expect(
      buildCommand(
        { tool: 'multitor', action: 'policy-resolve', payload: { policyName: 'archive.org' } },
        cli,
      ),
    ).toEqual([cli, 'multitor', 'policy-resolve', '--host', 'archive.org']);

    expect(
      buildCommand(
        { tool: 'multitor', action: 'policy-resolve', payload: { policyName: 'curl' } },
        cli,
      ),
    ).toEqual([cli, 'multitor', 'policy-resolve', '--app', 'curl']);
  });

  it('passes through raw args for generic multitor actions', () => {
    expect(
      buildCommand(
        { tool: 'multitor', action: 'status', args: ['--json', '--instance', 'tor1'] },
        cli,
      ),
    ).toEqual([cli, 'multitor', 'status', '--json', '--instance', 'tor1']);
  });
});
