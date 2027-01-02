import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getAppPath: vi.fn(() => '/mock/app'),
    getPath: vi.fn(() => '/mock/home'),
  },
}));

import { buildCommand } from '../service.js';

describe('multitor buildCommand', () => {
  const python = '/usr/bin/python3';
  const script = '/app/backends/multitor/multitor_macos.py';

  it('passes --count for init matching multitor_macos.py argparse', () => {
    const cmd = buildCommand(
      { tool: 'multitor', action: 'init', payload: { instances: 4 } },
      python,
      script,
    );
    expect(cmd).toEqual([python, script, 'init', '--count', '4']);
  });

  it('passes --config for validate when externalConfigPath is provided', () => {
    expect(
      buildCommand(
        { tool: 'multitor', action: 'validate', payload: { externalConfigPath: '/tmp/multitor.json' } },
        python,
        script,
      ),
    ).toEqual([python, script, 'validate', '--config', '/tmp/multitor.json']);

    expect(
      buildCommand({ tool: 'multitor', action: 'validate' }, python, script),
    ).toEqual([python, script, 'validate']);
  });

  it('drops invalid --service-name on install-launchd and uninstall-launchd', () => {
    expect(
      buildCommand(
        { tool: 'multitor', action: 'install-launchd', payload: { serviceName: 'custom.agent' } },
        python,
        script,
      ),
    ).toEqual([python, script, 'install-launchd']);

    expect(
      buildCommand(
        { tool: 'multitor', action: 'uninstall-launchd', payload: { serviceName: 'custom.agent' } },
        python,
        script,
      ),
    ).toEqual([python, script, 'uninstall-launchd']);
  });

  it('maps policy-resolve payload fields to --app, --host, and --url', () => {
    expect(
      buildCommand(
        {
          tool: 'multitor',
          action: 'policy-resolve',
          payload: { app: 'curl', host: 'example.com', url: 'https://example.com/path' },
        },
        python,
        script,
      ),
    ).toEqual([
      python,
      script,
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
        python,
        script,
      ),
    ).toEqual([python, script, 'policy-resolve', '--url', 'https://archive.org/details']);

    expect(
      buildCommand(
        { tool: 'multitor', action: 'policy-resolve', payload: { policyName: 'archive.org' } },
        python,
        script,
      ),
    ).toEqual([python, script, 'policy-resolve', '--host', 'archive.org']);

    expect(
      buildCommand(
        { tool: 'multitor', action: 'policy-resolve', payload: { policyName: 'curl' } },
        python,
        script,
      ),
    ).toEqual([python, script, 'policy-resolve', '--app', 'curl']);
  });

  it('passes through raw args for generic multitor actions', () => {
    expect(
      buildCommand(
        { tool: 'multitor', action: 'status', args: ['--json', '--instance', 'tor1'] },
        python,
        script,
      ),
    ).toEqual([python, script, 'status', '--json', '--instance', 'tor1']);
  });
});
