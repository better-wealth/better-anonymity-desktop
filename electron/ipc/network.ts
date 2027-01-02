import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { ipcMain } from 'electron';
import type {
  ApplyPfRulesRequest,
  ApplyPfRulesResult,
  BridgeValidationRequest,
  BridgeValidationResult,
  HaproxyBackendStat,
  HaproxyStatsRequest,
  HaproxyStatsResult,
  NetworkInterfaceInfo,
  NetworkInterfacesResult,
  ProxyTestEntry,
  ProxyTestRequest,
  ProxyTestResult,
} from '../backend/core/ipc-contract.js';
import { resolveBinary, runElevatedCommand, runProcess, shellQuote } from '../backend/core/utils.js';
import { DEFAULT_TOOL_TIMEOUT_MS, classifyHelperFailure, helperErrorFields } from './support.js';

export function assertValidPort(port: unknown, label = 'Port'): number {
  if (typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError(`${label} must be an integer between 1 and 65535.`);
  }
  return port;
}

function parseHardwarePortLabels(raw: string): Map<string, string> {
  const labels = new Map<string, string>();
  const blocks = raw.split(/\n\n+/);
  for (const block of blocks) {
    const lines = block.split(/\n+/);
    const hardwarePort = lines.find((line) => line.startsWith('Hardware Port:'))?.split(':').slice(1).join(':').trim();
    const device = lines.find((line) => line.startsWith('Device:'))?.split(':').slice(1).join(':').trim();
    if (hardwarePort && device) {
      labels.set(device, hardwarePort);
    }
  }
  return labels;
}

function inferInterfaceType(name: string, label: string): NetworkInterfaceInfo['type'] {
  const lower = `${name} ${label}`.toLowerCase();
  if (name === 'lo0' || lower.includes('loopback')) return 'lo';
  if (name.startsWith('utun') || lower.includes('vpn')) return 'vpn';
  if (lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('airport')) return 'wifi';
  if (name.startsWith('en')) return 'eth';
  return 'other';
}

async function getDefaultInterfaceName(): Promise<string | null> {
  const routeBinary = await resolveBinary('route');
  if (!routeBinary) {
    return null;
  }
  const result = await runProcess(routeBinary, ['-n', 'get', 'default'], 4_000);
  const match = result.stdout.match(/interface:\s+(\S+)/);
  return match?.[1] ?? null;
}

async function handleGetNetworkInterfaces(): Promise<NetworkInterfacesResult> {
  try {
    const labels = new Map<string, string>();
    const networksetupBinary = await resolveBinary('networksetup');
    if (networksetupBinary) {
      const hardware = await runProcess(networksetupBinary, ['-listallhardwareports'], 5_000);
      if (hardware.code === 0 && hardware.stdout.trim()) {
        for (const [key, value] of parseHardwarePortLabels(hardware.stdout)) {
          labels.set(key, value);
        }
      }
    }

    const defaultInterface = await getDefaultInterfaceName();
    const snapshot = os.networkInterfaces();
    const names = new Set<string>([...Object.keys(snapshot), ...labels.keys()]);

    const interfaces: NetworkInterfaceInfo[] = Array.from(names).map((name) => {
      const entries = (snapshot[name] ?? []).filter((entry) => !entry.internal || name === 'lo0');
      const primaryV4 = entries.find((entry) => entry.family === 'IPv4') ?? entries[0] ?? null;
      const label = labels.get(name) ?? (name === 'lo0' ? 'Loopback' : name);
      return {
        name,
        label,
        type: inferInterfaceType(name, label),
        status: primaryV4 ? 'up' : 'down',
        ip: primaryV4?.address ?? null,
        mac: primaryV4?.mac ?? null,
        default: defaultInterface === name,
      } satisfies NetworkInterfaceInfo;
    }).sort((left, right) => {
      if (left.default !== right.default) return left.default ? -1 : 1;
      if (left.status !== right.status) return left.status === 'up' ? -1 : 1;
      return left.name.localeCompare(right.name);
    });

    return {
      interfaces,
      detectedDefault: defaultInterface,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to inspect network interfaces.';
    return {
      interfaces: [],
      detectedDefault: null,
      ...helperErrorFields('network_probe_failed', message),
    };
  }
}

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

async function handleFetchHaproxyStats(request: HaproxyStatsRequest): Promise<HaproxyStatsResult> {
  let port: number;
  try {
    port = assertValidPort(request.port, 'HAProxy stats port');
  } catch (error) {
    return {
      ok: false,
      url: 'http://127.0.0.1:<invalid-port>/haproxy?stats;csv',
      fetchedAt: new Date().toISOString(),
      backends: [],
      summary: { totalSessions: 0, totalBytesIn: 0, totalBytesOut: 0, healthyBackends: 0, totalBackends: 0 },
      ...helperErrorFields('invalid_config', error instanceof Error ? error.message : 'Invalid HAProxy stats port.'),
    };
  }
  const url = `http://127.0.0.1:${port}/haproxy?stats;csv`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), request.timeoutMs ?? DEFAULT_TOOL_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {};
    if (request.username || request.password) {
      headers.Authorization = `Basic ${Buffer.from(`${request.username ?? ''}:${request.password ?? ''}`).toString('base64')}`;
    }
    const response = await fetch(url, { headers, signal: controller.signal });
    const raw = await response.text();
    if (!response.ok) {
      return {
        ok: false,
        url,
        fetchedAt: new Date().toISOString(),
        raw,
        backends: [],
        summary: { totalSessions: 0, totalBytesIn: 0, totalBytesOut: 0, healthyBackends: 0, totalBackends: 0 },
        ...classifyHelperFailure(`HAProxy stats returned HTTP ${response.status}.`, { status: response.status }),
      };
    }

    const lines = raw.split(/\r?\n/).filter((line) => line.trim());
    const headerLine = lines.find((line) => line.startsWith('# '));
    if (!headerLine) {
      return {
        ok: false,
        url,
        fetchedAt: new Date().toISOString(),
        raw,
        backends: [],
        summary: { totalSessions: 0, totalBytesIn: 0, totalBytesOut: 0, healthyBackends: 0, totalBackends: 0 },
        ...helperErrorFields('backend_output_error', 'HAProxy stats endpoint did not return CSV headers.'),
      };
    }
    const headersList = parseCsvLine(headerLine.replace(/^#\s*/, ''));
    const rows = lines.filter((line) => !line.startsWith('# ')).map(parseCsvLine).map((values) => Object.fromEntries(headersList.map((key, index) => [key, values[index] ?? ''])));

    const backends: HaproxyBackendStat[] = rows
      .filter((row) => row.svname && !['FRONTEND', 'BACKEND'].includes(row.svname))
      .map((row) => ({
        proxyName: row.pxname ?? '',
        backendName: row.svname ?? '',
        status: row.status ?? 'UNKNOWN',
        sessions: Number(row.scur ?? '0') || 0,
        bytesIn: Number(row.bin ?? '0') || 0,
        bytesOut: Number(row.bout ?? '0') || 0,
        lastChangeSeconds: row.lastchg ? Number(row.lastchg) || 0 : null,
        raw: row,
      }));

    return {
      ok: true,
      url,
      fetchedAt: new Date().toISOString(),
      raw,
      backends,
      summary: {
        totalSessions: backends.reduce((sum, row) => sum + row.sessions, 0),
        totalBytesIn: backends.reduce((sum, row) => sum + row.bytesIn, 0),
        totalBytesOut: backends.reduce((sum, row) => sum + row.bytesOut, 0),
        healthyBackends: backends.filter((row) => /UP|OPEN|no check/i.test(row.status)).length,
        totalBackends: backends.length,
      },
    };
  } catch (error) {
    return {
      ok: false,
      url,
      fetchedAt: new Date().toISOString(),
      backends: [],
      summary: { totalSessions: 0, totalBytesIn: 0, totalBytesOut: 0, healthyBackends: 0, totalBackends: 0 },
      ...classifyHelperFailure(error instanceof Error ? error.message : 'Failed to fetch HAProxy stats.'),
    };
  } finally {
    clearTimeout(timeout);
  }
}

const BRIDGE_PATTERNS: Record<BridgeValidationRequest['transport'], { hint: string; regex: RegExp }> = {
  obfs4: { hint: 'obfs4 IP:PORT FINGERPRINT cert=... iat-mode=0', regex: /^obfs4\s+[\d.a-f:]+:\d+\s+[A-F0-9]{40}/i },
  snowflake: { hint: 'snowflake IP:PORT FINGERPRINT url=https://...', regex: /^snowflake\s+/i },
  vanilla: { hint: 'IP:PORT [FINGERPRINT]', regex: /^[\d.a-f:]+:\d+/i },
  meek: { hint: 'meek_lite IP:PORT FINGERPRINT url=https://...', regex: /^meek/i },
};

async function handleValidateBridgeLines(request: BridgeValidationRequest): Promise<BridgeValidationResult> {
  const pattern = BRIDGE_PATTERNS[request.transport];
  const lines = request.lines.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const normalizedLines = Array.from(new Set(lines));
  const issues: string[] = [];
  if (normalizedLines.length === 0) {
    issues.push('No bridge lines provided.');
  }
  normalizedLines.forEach((line, index) => {
    if (!pattern.regex.test(line)) {
      issues.push(`Line ${index + 1} does not match ${pattern.hint}`);
    }
  });
  const ok = issues.length === 0;
  return {
    ok,
    hint: pattern.hint,
    normalizedLines,
    validCount: ok ? normalizedLines.length : 0,
    issues,
    ...(ok ? {} : { ...helperErrorFields('invalid_bridge_input', issues.join(' '), { hint: pattern.hint, normalizedLines }), error: issues.join(' ') }),
  };
}

function summarizeCurlResult(output: string): string {
  const trimmed = output.trim();
  if (!trimmed) return 'No response body.';
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (typeof parsed.IsTor === 'boolean') {
      return parsed.IsTor ? `Tor check passed (${String(parsed.IP ?? 'unknown IP')})` : 'Tor check failed.';
    }
  } catch {
    // ignore
  }
  return trimmed.split(/\r?\n/)[0] ?? trimmed;
}

async function runProxyCommand(command: string, args: string[], timeoutMs: number, summaryFromOutput = false): Promise<ProxyTestEntry> {
  const result = await runProcess(command, args, timeoutMs);
  const output = [result.stdout.trim(), result.stderr.trim()].filter(Boolean).join('\n');
  return {
    key: `${command}:${args[0] ?? 'run'}`,
    label: command,
    ok: result.code === 0,
    command: [command, ...args].join(' '),
    summary: summaryFromOutput ? summarizeCurlResult(output) : (result.code === 0 ? 'Command succeeded.' : `Command failed with exit ${result.code}`),
    output,
  };
}

async function probeHaproxyStats(port: number, username: string | undefined, password: string | undefined, timeoutMs: number): Promise<ProxyTestEntry> {
  const statsUrl = `http://127.0.0.1:${port}/haproxy?stats;csv`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {};
    if (username || password) {
      headers.Authorization = `Basic ${Buffer.from(`${username ?? ''}:${password ?? ''}`).toString('base64')}`;
    }
    const response = await fetch(statsUrl, { headers, signal: controller.signal });
    const body = (await response.text()).trim();
    return {
      key: 'haproxy-stats',
      label: 'HAProxy stats',
      ok: response.ok,
      command: `GET ${statsUrl}`,
      summary: response.ok ? `HAProxy stats responded (HTTP ${response.status}).` : `HAProxy stats returned HTTP ${response.status}.`,
      output: body.slice(0, 16384),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'HAProxy stats probe failed.';
    return {
      key: 'haproxy-stats',
      label: 'HAProxy stats',
      ok: false,
      command: `GET ${statsUrl}`,
      summary: 'HAProxy stats probe failed.',
      output: message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function handleRunProxyTests(request: ProxyTestRequest): Promise<ProxyTestResult> {
  const timeoutMs = request.timeoutMs ?? DEFAULT_TOOL_TIMEOUT_MS;
  const curlBinary = await resolveBinary('curl');
  const entries: ProxyTestEntry[] = [];

  if (!curlBinary) {
    entries.push({
      key: 'curl-missing',
      label: 'curl',
      ok: false,
      command: 'curl',
      summary: 'curl is not installed.',
      output: 'Install curl to run proxy connectivity tests.',
    });
    return { ok: false, ranAt: new Date().toISOString(), entries, ...helperErrorFields('missing_dependencies', 'curl is not installed.', { entries }) };
  }

  let safeSocksPort: number | null = null;
  try {
    safeSocksPort = assertValidPort(request.socksPort, 'SOCKS5 port');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid SOCKS5 port.';
    entries.push({
      key: 'socks5-test',
      label: 'SOCKS5 test',
      ok: false,
      command: 'socks5://127.0.0.1:<invalid-port>',
      summary: 'Invalid SOCKS5 port.',
      output: message,
    });
    entries.push({
      key: 'dns-test',
      label: 'DNS via Tor',
      ok: false,
      command: 'socks5h://127.0.0.1:<invalid-port>',
      summary: 'Invalid SOCKS5 port.',
      output: message,
    });
  }

  if (safeSocksPort !== null) {
    entries.push({
      ...(await runProxyCommand(curlBinary, ['--socks5', `127.0.0.1:${safeSocksPort}`, 'https://check.torproject.org/api/ip', '--max-time', String(Math.ceil(timeoutMs / 1000)), '-sS'], timeoutMs, true)),
      key: 'socks5-test',
      label: 'SOCKS5 test',
    });
  }

  if (request.httpPort !== undefined && request.httpPort !== null) {
    try {
      const safeHttpPort = assertValidPort(request.httpPort, 'HTTP proxy port');
      entries.push({
        ...(await runProxyCommand(curlBinary, ['--proxy', `http://127.0.0.1:${safeHttpPort}`, 'https://check.torproject.org/api/ip', '--max-time', String(Math.ceil(timeoutMs / 1000)), '-sS'], timeoutMs, true)),
        key: 'http-test',
        label: 'HTTP proxy test',
      });
    } catch (error) {
      entries.push({
        key: 'http-test',
        label: 'HTTP proxy test',
        ok: false,
        command: 'http://127.0.0.1:<invalid-port>',
        summary: 'Invalid HTTP proxy port.',
        output: error instanceof Error ? error.message : 'Invalid HTTP proxy port.',
      });
    }
  }

  if (safeSocksPort !== null) {
    entries.push({
      ...(await runProxyCommand(curlBinary, ['--socks5-hostname', `127.0.0.1:${safeSocksPort}`, 'https://check.torproject.org/api/ip', '--max-time', String(Math.ceil(timeoutMs / 1000)), '-sS'], timeoutMs, true)),
      key: 'dns-test',
      label: 'DNS via Tor',
    });
  }

  try {
    const safeStatsPort = assertValidPort(request.statsPort, 'HAProxy stats port');
    entries.push(await probeHaproxyStats(safeStatsPort, request.statsUsername, request.statsPassword, timeoutMs));
  } catch (error) {
    entries.push({
      key: 'haproxy-stats',
      label: 'HAProxy stats',
      ok: false,
      command: 'GET http://127.0.0.1:<invalid-port>/haproxy?stats;csv',
      summary: 'Invalid HAProxy stats port.',
      output: error instanceof Error ? error.message : 'Invalid HAProxy stats port.',
    });
  }

  let safeControlPort: number | null = null;
  try {
    safeControlPort = assertValidPort(request.controlPort, 'Tor control port');
  } catch (error) {
    entries.push({
      key: 'tor-control',
      label: 'Tor control',
      ok: false,
      command: 'tcp://127.0.0.1:<invalid-port>',
      summary: 'Invalid Tor control port.',
      output: error instanceof Error ? error.message : 'Control port must be an integer between 1 and 65535.',
    });
  }

  if (safeControlPort !== null) {
    const controlPort = safeControlPort;
    const probe = await new Promise<{ ok: boolean; output: string }>((resolve) => {
      const socket = net.createConnection({ host: '127.0.0.1', port: controlPort });
      let buf = '';
      let settled = false;
      const done = (ok: boolean, output: string) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve({ ok, output: output.trim() });
      };
      socket.setTimeout(Math.min(timeoutMs, 5000));
      socket.on('connect', () => {
        socket.write('AUTHENTICATE\r\nGETINFO circuit-status\r\nQUIT\r\n');
      });
      socket.on('data', (chunk) => {
        buf += chunk.toString('utf8');
        if (buf.length > 16384) done(true, buf.slice(0, 16384));
      });
      socket.on('end', () => done(buf.length > 0, buf));
      socket.on('timeout', () => done(false, 'Timed out waiting for Tor control port.'));
      socket.on('error', (err) => done(false, err.message));
    });
    entries.push({
      key: 'tor-control',
      label: 'Tor control',
      ok: probe.ok,
      command: `tcp://127.0.0.1:${controlPort}`,
      summary: probe.ok ? 'Tor control port responded.' : 'Tor control probe failed.',
      output: probe.output,
    });
  }

  const ok = entries.every((entry) => entry.ok);
  const base = {
    ok,
    ranAt: new Date().toISOString(),
    entries,
  };
  if (ok) {
    return base;
  }
  const failing = entries.filter((entry) => !entry.ok);
  const hasMissing = failing.some((entry) => /not installed/i.test(entry.summary));
  const hasTorIssue = failing.some((entry) => /connection refused|tor check failed|control command failed|no response body|failed with exit/i.test(`${entry.summary} ${entry.output}`.toLowerCase()));
  if (hasMissing) {
    return { ...base, ...helperErrorFields('missing_dependencies', 'One or more required test tools are missing.', { entries: failing }) };
  }
  if (hasTorIssue) {
    return { ...base, ...helperErrorFields('tor_not_running', 'One or more proxy endpoints are not responding.', { entries: failing }) };
  }
  return { ...base, ...helperErrorFields('command_failed', 'One or more proxy connectivity tests failed.', { entries: failing }) };
}

async function handleApplyPfRules(request: ApplyPfRulesRequest): Promise<ApplyPfRulesResult> {
  const anchorName = request.anchorName?.trim() || 'multitor';
  if (!/^[a-zA-Z0-9._-]{1,64}$/.test(anchorName)) {
    return {
      ok: false,
      anchorName,
      stagedPath: '',
      applied: false,
      stdout: '',
      stderr: '',
      ...helperErrorFields('invalid_arguments', 'Invalid PF anchor name; only [a-zA-Z0-9._-] allowed.'),
    };
  }
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'privacy-suite-pf-'));
  const stagedPath = path.join(tempRoot, `${anchorName}.conf`);
  try {
    await writeFile(stagedPath, request.rules, 'utf8');
    if (!request.apply) {
      return {
        ok: true,
        anchorName,
        stagedPath,
        applied: false,
        stdout: 'PF rules staged only.',
        stderr: '',
      };
    }

    const commandLine = `pfctl -E >/dev/null 2>&1 || true; pfctl -a ${shellQuote(anchorName)} -f ${shellQuote(stagedPath)}; pfctl -a ${shellQuote(anchorName)} -s rules`;
    const result = await runElevatedCommand(commandLine, request.timeoutMs ?? DEFAULT_TOOL_TIMEOUT_MS);
    return {
      ok: result.code === 0,
      anchorName,
      stagedPath,
      applied: result.code === 0,
      stdout: result.stdout,
      stderr: result.stderr,
      ...(result.code === 0 ? {} : classifyHelperFailure(result.stderr || result.stdout || 'PF apply failed.')),
    };
  } catch (error) {
    return {
      ok: false,
      anchorName,
      stagedPath,
      applied: false,
      stdout: '',
      stderr: '',
      ...classifyHelperFailure(error instanceof Error ? error.message : 'PF apply failed.'),
    };
  } finally {
    await rm(tempRoot, { recursive: true, force: true }).catch(() => undefined);
  }
}

export function registerNetworkIpcHandlers(): void {
  ipcMain.handle('privacy-suite:get-network-interfaces', async () => handleGetNetworkInterfaces());
  ipcMain.handle('privacy-suite:fetch-haproxy-stats', async (_event, request: HaproxyStatsRequest) => handleFetchHaproxyStats(request));
  ipcMain.handle('privacy-suite:validate-bridge-lines', async (_event, request: BridgeValidationRequest) => handleValidateBridgeLines(request));
  ipcMain.handle('privacy-suite:run-proxy-tests', async (_event, request: ProxyTestRequest) => handleRunProxyTests(request));
  ipcMain.handle('privacy-suite:apply-pf-rules', async (_event, request: ApplyPfRulesRequest) => handleApplyPfRules(request));
}
