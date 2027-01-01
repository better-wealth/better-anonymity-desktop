import { BridgeConfigTab, ConfigEditorTab, ConfiguratorTab, ConnectionTestTab, DashboardTab, HaproxyTab, InstallTab, LogsTab, NetworkPfTab, WorkspacesTab } from './tabs';
import type { MultitorTabContentProps } from './tabs/types';

export function MultitorTabContent(props: MultitorTabContentProps) {
  switch (props.tab) {
    case 'dashboard':
      return <DashboardTab {...props} />;
    case 'config-editor':
      return <ConfigEditorTab {...props} />;
    case 'haproxy':
      return <HaproxyTab {...props} />;
    case 'bridge-config':
      return <BridgeConfigTab {...props} />;
    case 'network-pf':
      return <NetworkPfTab {...props} />;
    case 'logs':
      return <LogsTab {...props} />;
    case 'connection-test':
      return <ConnectionTestTab {...props} />;
    case 'install':
      return <InstallTab {...props} />;
    case 'configurator':
      return <ConfiguratorTab {...props} />;
    case 'workspaces':
      return <WorkspacesTab {...props} />;
    default:
      return null;
  }
}
