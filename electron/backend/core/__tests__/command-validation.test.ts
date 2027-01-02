import { describe, expect, it } from 'vitest';
import { validateCommandRequest, validateStreamRequest } from '../command-validation.js';

describe('validateCommandRequest', () => {
  it('accepts valid commands with valid profiles', () => {
    expect(validateCommandRequest({ tool: 'anonsurf', action: 'status', profile: 'default' })).toBeNull();
    expect(validateCommandRequest({ tool: 'anonsurf', action: 'start', profile: 'work_profile-1.0', privileged: true, payload: { force: true } })).toBeNull();
    expect(validateCommandRequest({ tool: 'multitor', action: 'init', privileged: false, payload: { instances: 4 } })).toBeNull();
  });

  it('rejects profile injection attempts and invalid profile names', () => {
    const badProfiles = [
      '',
      '../etc/passwd',
      'prod; rm -rf /',
      '$(whoami)',
      'profile with spaces',
      'a'.repeat(65),
      'foo/bar',
      'foo\nbar',
    ];

    for (const profile of badProfiles) {
      const error = validateCommandRequest({ tool: 'anonsurf', action: 'status', profile });
      expect(error, `expected profile ${JSON.stringify(profile)} to be rejected`).not.toBeNull();
      expect(error?.message).toContain('Profile');
    }
  });

  it('rejects non-string profiles', () => {
    const error = validateCommandRequest({ tool: 'anonsurf', action: 'status', profile: 123 as unknown as string });
    expect(error).not.toBeNull();
    expect(error?.message).toContain('Profile');
  });

  it('enforces the privileged action allowlist', () => {
    expect(validateCommandRequest({ tool: 'anonsurf', action: 'status', privileged: true })).not.toBeNull();
    expect(validateCommandRequest({ tool: 'multitor', action: 'status', privileged: true })).not.toBeNull();
    expect(validateCommandRequest({ tool: 'multitor', action: 'init', privileged: true, payload: { instances: 2 } })).not.toBeNull();
    expect(validateCommandRequest({ tool: 'multitor', action: 'kill', privileged: true })).not.toBeNull();
    expect(validateCommandRequest({ tool: 'multitor', action: 'install-launchd', privileged: true })).not.toBeNull();
    expect(validateCommandRequest({ tool: 'multitor', action: 'uninstall-launchd', privileged: true })).not.toBeNull();
    expect(validateCommandRequest({ tool: 'anonsurf', action: 'config-save', privileged: true, payload: { inlineBase64: 'dGVzdA==' } })).toBeNull();
    expect(validateCommandRequest({ tool: 'anonsurf', action: 'pf-apply', privileged: true, payload: { inlineBase64: 'dGVzdA==' } })).toBeNull();
  });

  it('rejects unknown actions and invalid timeouts', () => {
    expect(validateCommandRequest({ tool: 'anonsurf', action: 'bogus' as never })).not.toBeNull();
    expect(validateCommandRequest({ tool: 'anonsurf', action: 'status', timeoutMs: 0 })).not.toBeNull();
    expect(validateCommandRequest({ tool: 'anonsurf', action: 'status', timeoutMs: 999_999 })).not.toBeNull();
  });
});

describe('validateStreamRequest', () => {
  it('validates stream profile and intervalMs', () => {
    expect(validateStreamRequest({ tool: 'anonsurf', kind: 'status', profile: 'default_1.2' })).toBeNull();
    expect(validateStreamRequest({ tool: 'anonsurf', kind: 'status', profile: 'bad;profile' })).not.toBeNull();
    expect(validateStreamRequest({ tool: 'anonsurf', kind: 'status', intervalMs: 100 })).not.toBeNull();
  });
});
