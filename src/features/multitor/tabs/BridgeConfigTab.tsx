import { BridgeLibraryPanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function BridgeConfigTab(props: MultitorTabViewProps) {
  const savedBridgeCount = props.configState.bridgeLines.split(/\n+/).filter((line) => line.trim()).length;

  return (
    <div className="content-grid gap-top">
      <BridgeLibraryPanel
        transport={props.configState.bridgeTransport}
        bridgeLines={props.configState.bridgeLines}
        bridgeValidation={props.dashboard.bridgeValidation}
        bridgeValidationResult={props.dashboard.bridgeValidationResult}
        bridgeMessage={props.dashboard.bridgeMessage}
        savedCount={savedBridgeCount}
        onTransportChange={props.configurator.changeBridgeTransport}
        onChangeBridgeLines={(value) => props.configurator.setConfigText('bridgeLines', value)}
        onValidate={() => void props.dashboard.validateAndAddBridges()}
        onLoadExample={props.dashboard.loadBridgeExample}
        onClear={() => {
          props.setConfigState((current) => ({ ...current, bridgeLines: '', useBridges: false }));
        }}
      />
    </div>
  );
}
