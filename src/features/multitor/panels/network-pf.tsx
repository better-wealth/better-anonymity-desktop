import { Play, RefreshCw, Shield } from 'lucide-react';
import { BackendErrorCallout, CodeBlock, CodeList, Notice, Panel, StatusPill, StatusPillRow } from '../../shared/ui';
import type { ApplyPfRulesResult, NetworkInterfaceInfo, ProxyTestResult } from '../../../../electron/backend/core/ipc-contract';
import { issueFromHelperResult } from '../../shared/backend-issues';
import type { MultitorConfiguratorState } from '../configurator';

export function NetworkPfManagerPanel(props: {
  config: MultitorConfiguratorState;
  interfaces: NetworkInterfaceInfo[];
  detectedDefaultInterface: string | null;
  pfContent: string;
  pfApplyMessage: string;
  pfResult: ApplyPfRulesResult | null;
  onAutoDetectInterface: () => void;
  onSelectInterface: (name: string) => void;
  onApplyPf: () => void;
}) {
  return (
    <div className="content-grid two-up compact-grid">
      <Panel title="Network interfaces">
        <div className="stats-table-wrap">
          <table className="stats-table">
            <thead><tr><th></th><th>Interface</th><th>Label</th><th>Type</th><th>Status</th><th>IP</th></tr></thead>
            <tbody>
              {props.interfaces.map((item) => (
                <tr key={item.name} className={props.config.interfaceName === item.name ? 'selected-row' : ''} onClick={() => props.onSelectInterface(item.name)}>
                  <td>{props.config.interfaceName === item.name ? '◉' : '○'}</td>
                  <td>{item.name}</td><td>{item.label}</td><td>{item.type}</td><td>{item.default ? 'default' : item.status}</td><td>{item.ip || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="button-row wrap compact-actions">
          <button className="secondary-button" onClick={props.onAutoDetectInterface}><RefreshCw size={16} /> Auto-detect active interface</button>
        </div>
      </Panel>
      <Panel title="PF firewall rules">
        <StatusPillRow className="compact-top"><StatusPill tone="neutral">Kill switch rules — interface: {props.config.interfaceName}</StatusPill></StatusPillRow>
        <CodeBlock value={props.pfContent} />
        <Notice tone="ok">{props.pfApplyMessage}</Notice>
        <BackendErrorCallout issue={issueFromHelperResult(props.pfResult)} />
        <div className="button-row wrap compact-actions">
          <button className="primary-button" onClick={props.onApplyPf}><Shield size={16} /> Apply (sudo pfctl)</button>
        </div>
      </Panel>
    </div>
  );
}

export function ConnectionTestMatrixPanel(props: {
  config: MultitorConfiguratorState;
  testResult: ProxyTestResult | null;
  onRunTest: () => void;
}) {
  const commands = [
    `curl --socks5 127.0.0.1:${props.config.socksBase} https://check.torproject.org/api/ip`,
    `curl --proxy http://127.0.0.1:${props.config.privoxyBase} https://check.torproject.org/api/ip`,
    `curl --socks5-hostname 127.0.0.1:${props.config.socksBase} https://check.torproject.org/api/ip`,
    `curl http://127.0.0.1:${props.config.haproxyStatsPort}/haproxy?stats;csv`,
    `printf 'AUTHENTICATE
GETINFO circuit-status
QUIT
' | nc 127.0.0.1 ${props.config.controlBase}`,
  ];
  return (
    <div className="content-grid two-up compact-grid">
      <Panel title="Connection test" subtitle="Backend-driven test matrix across SOCKS, HTTP, HAProxy, and Tor control.">
        <BackendErrorCallout issue={issueFromHelperResult(props.testResult)} />
        <button className="primary-button" onClick={props.onRunTest}><Play size={16} /> Run connection test</button>
        {props.testResult ? (
          <div className="stack compact-top">
            <StatusPillRow>
              <StatusPill tone={props.testResult.ok ? 'ok' : 'warn'}>{props.testResult.entries.filter((entry) => entry.ok).length}/{props.testResult.entries.length} checks passed</StatusPill>
              <StatusPill tone="neutral">{new Date(props.testResult.ranAt).toLocaleTimeString()}</StatusPill>
            </StatusPillRow>
            {props.testResult.entries.map((entry) => (
              <div key={entry.key} className="list-card align-start">
                <div>
                  <strong>{entry.label}</strong>
                  <div className="muted mono">{entry.command}</div>
                  <div className="muted">{entry.summary}</div>
                </div>
                <StatusPill tone={entry.ok ? 'ok' : 'danger'}>{entry.ok ? 'OK' : 'Fail'}</StatusPill>
              </div>
            ))}
          </div>
        ) : null}
      </Panel>
      <Panel title="Manual test commands">
        <CodeList values={commands} />
      </Panel>
    </div>
  );
}
