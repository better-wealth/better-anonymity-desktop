import { ConfiguratorBridgePanel, ConfiguratorEditorPanel, ConfiguratorProxyPanel, ConfiguratorRuntimePanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function ConfiguratorTab(props: MultitorTabViewProps) {
  return (
    <div className="content-grid gap-top">
      <div className="content-grid two-up compact-grid">
        <ConfiguratorRuntimePanel
          config={props.configState}
          onSetNumber={props.configurator.setConfigNumber}
          onSetText={props.configurator.setConfigText}
          onSetBoolean={props.configurator.setConfigBoolean}
          onApplyPreset={props.configurator.applyAnonymityPreset}
        />
        <ConfiguratorBridgePanel
          config={props.configState}
          bridgeValidation={props.dashboard.bridgeValidation}
          onSetText={props.configurator.setConfigText}
          onSetBoolean={props.configurator.setConfigBoolean}
          onTransportChange={props.configurator.changeBridgeTransport}
          onChooseBridgeFile={() => void props.configurator.chooseBridgeFile()}
        />
      </div>
      <div className="content-grid two-up compact-grid">
        <ConfiguratorProxyPanel
          config={props.configState}
          onSetNumber={props.configurator.setConfigNumber}
          onSetText={props.configurator.setConfigText}
          onSetBoolean={props.configurator.setConfigBoolean}
        />
        <ConfiguratorEditorPanel
          files={props.configurator.editableGeneratedFiles}
          selectedKey={props.configurator.selectedGeneratedFileKey}
          onSelectKey={props.configurator.setSelectedGeneratedFileKey}
          currentFile={props.configurator.selectedGeneratedFile}
          fileActionMessage={props.configurator.fileActionMessage}
          saveBusy={props.configurator.saveBusy}
          exportBusy={props.configurator.exportBusy}
          importBusy={props.configurator.importBusy}
          externalConfigPath={props.configurator.externalConfigPath}
          validationOutput={props.configurator.validationOutput}
          validationTone={props.configurator.validationTone}
          validationSource={props.configurator.validationSource}
          policyPreview={props.configurator.policyPreview}
          onChangeCurrentFile={props.configurator.setCurrentGeneratedFileContent}
          onResetCurrentFile={props.configurator.resetCurrentGeneratedFile}
          onReadCurrentFile={() => void props.configurator.importCurrentGeneratedFile()}
          onImportBundle={() => void props.configurator.importGeneratedBundle()}
          onChooseExternalConfig={() => void props.configurator.chooseExternalConfigFile()}
          onSetExternalConfigPath={props.configurator.setExternalConfigPath}
          onValidate={() => void props.configurator.validateConfiguratorSelection()}
          onLoadBackendExample={() => void props.configurator.loadBackendExample()}
          onRefreshPolicyPreview={() => void props.configurator.refreshPolicyPreview()}
          onSaveCurrent={() => void props.configurator.saveCurrentGeneratedFile()}
          onExportAll={() => void props.configurator.exportAllGeneratedFiles()}
          manifestTone={props.configurator.bundleManifestTone}
          manifestReport={props.configurator.bundleManifestReport}
        />
      </div>
    </div>
  );
}
