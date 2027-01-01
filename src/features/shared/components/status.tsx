import type { ReactNode } from 'react';

export function StatusPill(props: { tone?: 'ok' | 'warn' | 'danger' | 'neutral'; children: ReactNode }) {
  return <span className={`status-pill ${props.tone ?? 'neutral'}`}>{props.children}</span>;
}

export function StatusPillRow(props: { children: ReactNode; className?: string }) {
  return <div className={props.className ? `pill-row ${props.className}` : 'pill-row'}>{props.children}</div>;
}
