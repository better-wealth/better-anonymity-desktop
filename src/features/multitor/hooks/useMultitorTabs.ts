import { useState } from 'react';

export type MultitorTabId =
  | 'dashboard'
  | 'config-editor'
  | 'haproxy'
  | 'bridge-config'
  | 'network-pf'
  | 'logs'
  | 'connection-test'
  | 'install'
  | 'configurator'
  | 'workspaces';

export interface MultitorTabOption {
  id: MultitorTabId;
  label: string;
}

export const MULTITOR_TAB_OPTIONS: MultitorTabOption[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'config-editor', label: 'Config editor' },
  { id: 'haproxy', label: 'HAProxy stats' },
  { id: 'bridge-config', label: 'Bridge config' },
  { id: 'network-pf', label: 'Network & PF' },
  { id: 'logs', label: 'Log viewer' },
  { id: 'connection-test', label: 'Connection test' },
  { id: 'install', label: 'Install guide' },
  { id: 'configurator', label: 'Configurator' },
  { id: 'workspaces', label: 'Workspaces' },
];

export function useMultitorTabs(initialTab: MultitorTabId = 'dashboard') {
  const [tab, setTab] = useState<MultitorTabId>(initialTab);

  return {
    tab,
    setTab,
    tabs: MULTITOR_TAB_OPTIONS,
  };
}
