import type { ReactNode } from 'react';
import { CheckCircle2, Shield } from 'lucide-react';
import type { LogsData } from '../types';

export function MetricCard(props: { title: string; value: string; icon: ReactNode }) {
  return (
    <div className="metric-card">
      <div className="metric-title">{props.icon}{props.title}</div>
      <div className="metric-value">{props.value}</div>
    </div>
  );
}

export function IssueBlock(props: { title: string; items: string[]; tone: 'warn' | 'danger'; empty: string }) {
  return (
    <div className="issue-block">
      <div className="subpanel-title">{props.title}</div>
      {props.items.length > 0 ? (
        <ul className={props.tone === 'danger' ? 'issue-list danger' : 'issue-list warn'}>
          {props.items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      ) : (
        <div className="muted">{props.empty}</div>
      )}
    </div>
  );
}

export function TagList(props: { items: string[]; emptyLabel: string }) {
  if (props.items.length === 0) {
    return <div className="muted">{props.emptyLabel}</div>;
  }
  return (
    <div className="tag-list">
      {props.items.map((item) => <span key={item} className="tag">{item}</span>)}
    </div>
  );
}

export function CheckTile(props: { label: string; ok: boolean }) {
  return (
    <div className="check-tile">
      <div className="check-tile-icon">{props.ok ? <CheckCircle2 size={16} /> : <Shield size={16} />}</div>
      <div>
        <div className="check-tile-label">{props.label}</div>
        <div className="muted">{props.ok ? 'OK' : 'Missing / false'}</div>
      </div>
    </div>
  );
}

export function flattenLogs(logs: LogsData | null): Array<{ source: string; line: string }> {
  if (!logs) {
    return [];
  }

  return [
    ...logs.files.tor_log.tail.map((line) => ({ source: 'tor', line })),
    ...logs.files.stdout_log.tail.map((line) => ({ source: 'stdout', line })),
    ...logs.files.stderr_log.tail.map((line) => ({ source: 'stderr', line })),
  ].slice(-160);
}
