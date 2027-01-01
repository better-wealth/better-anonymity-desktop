import { classifyMessage, createBackendError, descriptorForErrorCode } from '../error-normalization.js';

describe('error normalization', () => {
  it('returns the matching descriptor for known error codes and falls back for unknown codes', () => {
    expect(descriptorForErrorCode('missing_dependencies')).toMatchObject({
      code: 'missing_dependencies',
      title: 'Required tools are missing',
    });
    expect(descriptorForErrorCode('totally-unknown')).toMatchObject({
      code: 'command_failed',
      title: 'Command failed',
    });
  });

  it('creates structured backend errors with remediation', () => {
    const error = createBackendError('pf_failure', 'pfctl failed to apply anchor', { exitCode: 1 });

    expect(error).toEqual({
      type: 'pf_failure',
      title: 'PF firewall action failed',
      message: 'pfctl failed to apply anchor',
      remediation: [
        'Check that pfctl is installed and available.',
        'Retry the action with administrator privileges and review the PF output details.',
      ],
      details: { exitCode: 1 },
    });
  });

  it('classifies permission, PF, launchctl, dependency, tor, bridge, and config failures', () => {
    expect(classifyMessage('Operation not permitted: Full Disk Access missing').type).toBe('permission_denied');
    expect(classifyMessage('pfctl: anchor load failed').type).toBe('pf_failure');
    expect(classifyMessage('launchctl bootstrap failed for plist').type).toBe('launchctl_failure');
    expect(classifyMessage('missing tor and haproxy binaries').type).toBe('missing_dependencies');
    expect(classifyMessage('SOCKS connection refused because Tor is not running').type).toBe('tor_not_running');
    expect(classifyMessage('Bridge line parse error').type).toBe('invalid_bridge_input');
    expect(classifyMessage('Config validation failed').type).toBe('invalid_config');
  });

  it('falls back to command_failed when no classifier matches', () => {
    const error = classifyMessage('Something unexpected happened.');

    expect(error.type).toBe('command_failed');
    expect(error.title).toBe('Command failed');
    expect(error.message).toBe('Something unexpected happened.');
  });
});
