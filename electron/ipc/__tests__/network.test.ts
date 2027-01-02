import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  ipcMain: {
    handle: vi.fn(),
  },
  BrowserWindow: {
    getFocusedWindow: vi.fn(),
    getAllWindows: vi.fn(() => []),
  },
}));

import { assertValidPort } from '../network.js';

describe('assertValidPort', () => {
  it('accepts valid TCP port integers', () => {
    expect(assertValidPort(1)).toBe(1);
    expect(assertValidPort(80)).toBe(80);
    expect(assertValidPort(9050)).toBe(9050);
    expect(assertValidPort(65535)).toBe(65535);
  });

  it('rejects out-of-range, non-integer, and non-numeric values', () => {
    const invalidValues: unknown[] = [
      0,
      -1,
      65536,
      3.14,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      '9050',
      '9050;id',
      '',
      null,
      undefined,
      true,
      false,
      {},
    ];

    for (const value of invalidValues) {
      expect(() => assertValidPort(value, 'SOCKS5 port'), `expected ${String(value)} to throw`).toThrow(RangeError);
    }
  });
});
