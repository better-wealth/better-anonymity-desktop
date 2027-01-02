import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  session: {
    defaultSession: {
      webRequest: { onHeadersReceived: vi.fn() },
      setPermissionRequestHandler: vi.fn(),
    },
  },
}));

import { buildContentSecurityPolicy } from '../security.js';

describe('buildContentSecurityPolicy', () => {
  it('produces a strict production CSP aligned with index.html', () => {
    const csp = buildContentSecurityPolicy(undefined);
    const directives = csp.split('; ').reduce<Record<string, string>>((acc, entry) => {
      const [key, ...rest] = entry.split(' ');
      acc[key] = rest.join(' ');
      return acc;
    }, {});

    expect(directives['default-src']).toBe("'self'");
    expect(directives['script-src']).toBe("'self'");
    expect(directives['style-src']).toBe("'self' 'unsafe-inline'");
    expect(directives['img-src']).toBe("'self' data:");
    expect(directives['font-src']).toBe("'self' data:");
    expect(directives['connect-src']).toBe("'self'");
    expect(directives['object-src']).toBe("'none'");
    expect(directives['base-uri']).toBe("'self'");
    expect(directives['frame-ancestors']).toBe("'none'");
  });

  it('adds dev server origin and websocket allowances when devServerUrl is provided', () => {
    const csp = buildContentSecurityPolicy('http://127.0.0.1:3000');

    expect(csp).toContain("connect-src 'self' http://127.0.0.1:3000 ws://127.0.0.1:3000");
    expect(csp).toContain("script-src 'self' http://127.0.0.1:3000 'unsafe-inline'");
  });
});
