import type { ReactNode } from 'react';
import { prettyJson } from '../encoding';

function joinClasses(...values: Array<string | undefined | false>) {
  return values.filter(Boolean).join(' ');
}

export function Panel(props: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>{props.title}</h3>
          {props.subtitle ? <p className="panel-subtitle">{props.subtitle}</p> : null}
        </div>
        {props.actions ? <div className="panel-actions">{props.actions}</div> : null}
      </div>
      {props.children}
    </section>
  );
}

export function CodeBlock(props: { value: string; className?: string }) {
  return <pre className={joinClasses('code-block', props.className)}>{props.value}</pre>;
}

export function JsonBlock(props: { value: unknown; fallback?: string; className?: string }) {
  return <CodeBlock value={props.value == null ? (props.fallback ?? '{}') : prettyJson(props.value)} className={props.className} />;
}

export function LogBlock(props: { value: string; emptyLabel?: string; className?: string }) {
  const value = props.value.trim() ? props.value : props.emptyLabel ?? 'No log output yet.';
  return <CodeBlock value={value} className={joinClasses('medium-scroll', props.className)} />;
}


export interface EventLogItem {
  key?: string;
  source?: string;
  line: string;
}

export function EventLogList(props: { entries: EventLogItem[]; emptyLabel?: string; className?: string }) {
  if (props.entries.length === 0) {
    return <EmptyState>{props.emptyLabel ?? 'No events yet.'}</EmptyState>;
  }
  return (
    <div className={joinClasses('event-list mono small', props.className)}>
      {props.entries.map((entry, index) => (
        <div key={entry.key ?? `${entry.source ?? 'entry'}-${index}-${entry.line}`} className={entry.source ? 'event-row' : undefined}>
          {entry.source ? <span className="event-source">[{entry.source}]</span> : null}
          <span>{entry.line}</span>
        </div>
      ))}
    </div>
  );
}

export function CodeList(props: { values: string[]; emptyLabel?: string; className?: string }) {
  if (props.values.length === 0) {
    return <EmptyState>{props.emptyLabel ?? 'Nothing to show yet.'}</EmptyState>;
  }
  return (
    <div className={joinClasses('stack', props.className)}>
      {props.values.map((value) => (
        <CodeBlock key={value} value={value} />
      ))}
    </div>
  );
}

export function Notice(props: { tone?: 'ok' | 'warn' | 'danger' | 'neutral'; children?: ReactNode | null }) {
  if (!props.children) return null;
  return <div className={joinClasses('alert', props.tone && props.tone !== 'neutral' ? props.tone : 'neutral')}>{props.children}</div>;
}

export function MutedText(props: { children: ReactNode; mono?: boolean; className?: string }) {
  return <div className={joinClasses('muted', props.mono && 'mono', props.className)}>{props.children}</div>;
}

export function EmptyState(props: { children: ReactNode }) {
  return <div className="empty-state">{props.children}</div>;
}
