import type { BridgeTransport, MultitorConfiguratorState } from './state';

export const BRIDGE_EXAMPLES: Record<BridgeTransport, string> = {
  obfs4:
    'obfs4 85.31.186.98:443 011F2599C0E9B27EE74B353155E244813763C3E5 cert=ayq0XzCwhpdysn5o0EyDUbmSOx3X/oTEbzDMvczHOdBJKlvIdHHLJGkZARtT4dcBFArPg iat-mode=0',
  snowflake:
    'snowflake 192.0.2.3:80 2B280B23E1107BB62ABFC40DDCC8824814F80A72 fingerprint=2B280B23E1107BB62ABFC40DDCC8824814F80A72 url=https://snowflake-broker.torproject.net.global.prod.fastly.net/ mime=multipart/form-data fronts=foursquare.com ice=stun:stun.l.google.com:19302',
  vanilla: '141.95.33.105:9001\n37.187.7.74:9002',
  meek:
    'meek_lite 192.0.2.3:2 B9E7141C594AF25699E0079C1F0146F409495296 url=https://meek.azureedge.net/ front=ajax.aspnetcdn.com',
};

export const BRIDGE_FORMAT_HINTS: Record<BridgeTransport, { hint: string; regex: RegExp }> = {
  obfs4: {
    hint: 'obfs4 IP:PORT FINGERPRINT cert=... iat-mode=0',
    regex: /^obfs4\s+[\d.a-f:]+:\d+\s+[A-F0-9]{40}/i,
  },
  snowflake: {
    hint: 'snowflake IP:PORT FINGERPRINT url=https://...',
    regex: /^snowflake\s+/i,
  },
  vanilla: {
    hint: 'IP:PORT [FINGERPRINT]',
    regex: /^[\d.a-f:]+:\d+/i,
  },
  meek: {
    hint: 'meek_lite IP:PORT FINGERPRINT url=https://...',
    regex: /^meek/i,
  },
};

export function validateBridgeLines(transport: BridgeTransport, raw: string): string[] {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return ['No bridge lines provided yet.'];
  const format = BRIDGE_FORMAT_HINTS[transport];
  return lines.flatMap((line, index) => (format.regex.test(line) ? [] : [`Line ${index + 1} does not match ${format.hint}`]));
}

export function transportPluginLine(config: MultitorConfiguratorState): string | null {
  if (!config.useBridges) return null;
  if (config.transportPluginPath.trim()) return `${config.bridgeTransport} exec ${config.transportPluginPath.trim()}`;
  if (config.bridgeTransport === 'obfs4') return 'obfs4 exec /opt/homebrew/bin/obfs4proxy';
  if (config.bridgeTransport === 'snowflake') return 'snowflake exec /opt/homebrew/bin/snowflake-client';
  return null;
}
