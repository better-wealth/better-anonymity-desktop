import type { AnonsurfTabId } from './hooks/useAnonsurfTabs';
import type { AnonsurfController } from './tabs/types';
import { AboutTab, AdvancedTab, GuideTab, StatusTab } from './tabs';

export interface AnonsurfTabContentProps {
  controller: AnonsurfController;
  tab: AnonsurfTabId;
}

export function AnonsurfTabContent(props: AnonsurfTabContentProps) {
  switch (props.tab) {
    case 'status':
      return <StatusTab controller={props.controller} />;
    case 'guide':
      return <GuideTab controller={props.controller} />;
    case 'advanced':
      return <AdvancedTab controller={props.controller} />;
    case 'about':
      return <AboutTab />;
    default:
      return null;
  }
}
