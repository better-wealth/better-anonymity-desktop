import type { ReactNode } from 'react';

export { BackendErrorCallout, CodeBlock, CodeList, EmptyState, EventLogList, JsonBlock, LogBlock, MutedText, Notice, Panel, StatusPill, StatusPillRow } from './components';

export function Row(props: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="kv-row">
      <span className="kv-label">{props.label}</span>
      <span className={props.mono ? 'kv-value mono' : 'kv-value'}>{props.value}</span>
    </div>
  );
}
