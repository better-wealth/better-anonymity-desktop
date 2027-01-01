import { NetworkPfManagerPanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function NetworkPfTab(props: MultitorTabViewProps) {
  const pfPreview = props.configurator.editableGeneratedFiles.find((file) => file.key === 'pf')?.content ?? '';

  return (
    <div className="content-grid gap-top">
      <NetworkPfManagerPanel
        config={props.configState}
        interfaces={props.dashboard.networkSnapshot?.interfaces ?? []}
        detectedDefaultInterface={props.dashboard.networkSnapshot?.detectedDefault ?? null}
        pfContent={pfPreview}
        pfApplyMessage={props.dashboard.pfApplyMessage}
        pfResult={props.dashboard.pfApplyResult}
        onAutoDetectInterface={() => void props.dashboard.autoDetectInterface()}
        onSelectInterface={(name) => props.configurator.setConfigText('interfaceName', name)}
        onApplyPf={() => void props.dashboard.applyPfRulesNow(pfPreview)}
      />
    </div>
  );
}
