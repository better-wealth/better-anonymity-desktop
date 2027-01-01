import {
  BridgePolicyPanel,
  ConfigEditorPanel,
  ConfigValidationPanel,
  GeneratedFilesPanel,
  NetworkServicesPanel,
  PfVerificationPanel,
  ProfileStartupPanel,
} from '../panels';
import type { AnonsurfController } from './types';

export function AdvancedTab(props: { controller: AnonsurfController }) {
  const { controller } = props;

  return (
    <div className="content-grid gap-top">
      <div className="content-grid two-up">
        <ConfigEditorPanel
          editableConfig={controller.editableConfig}
          configDirty={controller.configDirty}
          onChange={(value) => {
            controller.setEditableConfig(value);
            controller.setConfigDirty(true);
          }}
          onSave={() => void controller.handleConfigSave()}
        />
        <div className="stack">
          <ConfigValidationPanel
            config={controller.config}
            editableConfig={controller.editableConfig}
            validationEnvelope={controller.configValidationEnvelope}
            onValidate={() => void controller.handleValidate()}
            busyAction={controller.busyAction}
          />
          <ProfileStartupPanel
            config={controller.config}
            effectiveProfile={controller.effectiveConfig?.profile_name || 'Unknown'}
            selectedProfile={controller.selectedProfile}
            torUser={controller.torUser}
            forceStart={controller.forceStart}
            onProfileChange={controller.setSelectedProfile}
            onTorUserChange={controller.setTorUser}
            onForceStartChange={controller.setForceStart}
            onConfigInit={() => void controller.handleConfigInit()}
            onVerify={() => void controller.handleVerify()}
          />
        </div>
      </div>
      <div className="content-grid two-up">
        <BridgePolicyPanel
          bridgeTransport={controller.bridgeTransport}
          replaceBridges={controller.replaceBridges}
          effectiveProfileName={controller.effectiveConfig?.profile_name || 'Unknown'}
          profileDescription={controller.config?.selected_profile_description || '—'}
          bridgeLines={controller.effectiveConfig?.bridge_lines ?? []}
          bridgeInput={controller.bridgeInput}
          bridgeValidation={controller.bridgeValidation}
          bridgeIssue={controller.bridgeIssue}
          policyPreview={controller.policyPreview}
          onBridgeTransportChange={controller.setBridgeTransport}
          onReplaceBridgesChange={controller.setReplaceBridges}
          onBridgeInputChange={controller.setBridgeInput}
          onImportBridges={() => void controller.handleImportBridgeFile()}
          onImportBridgeText={() => void controller.handleImportBridgeText()}
        />
        <PfVerificationPanel
          pfcheck={controller.pfcheck}
          busyAction={controller.busyAction}
          pfApplyMessage={controller.pfApplyMessage}
          pfIssue={controller.pfIssue}
          onApplyPf={() => void controller.handleApplyPfRules()}
          onRefreshPf={() => void controller.refreshPfcheck()}
        />
      </div>
      <div className="content-grid two-up">
        <NetworkServicesPanel services={controller.status?.network_services ?? []} />
        <GeneratedFilesPanel
          config={controller.config}
          onSaveTorrc={() => void controller.handleSaveGeneratedFile('torrc')}
          onSavePfAnchor={() => void controller.handleSaveGeneratedFile('pf')}
          onExportAll={() => void controller.handleExportGeneratedFiles()}
        />
      </div>
    </div>
  );
}
