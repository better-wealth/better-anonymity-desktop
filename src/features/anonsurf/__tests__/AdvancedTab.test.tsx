import { renderToStaticMarkup } from 'react-dom/server';
import { vi } from 'vitest';

const panelProps: Record<string, unknown> = {};

function stubPanel(name: string) {
  return (props: unknown) => {
    panelProps[name] = props;
    return <div>{name}</div>;
  };
}

vi.mock('../panels', () => ({
  BridgePolicyPanel: stubPanel('BridgePolicyPanel'),
  ConfigEditorPanel: stubPanel('ConfigEditorPanel'),
  ConfigValidationPanel: stubPanel('ConfigValidationPanel'),
  GeneratedFilesPanel: stubPanel('GeneratedFilesPanel'),
  NetworkServicesPanel: stubPanel('NetworkServicesPanel'),
  PfVerificationPanel: stubPanel('PfVerificationPanel'),
  ProfileStartupPanel: stubPanel('ProfileStartupPanel'),
}));

import { AdvancedTab } from '../tabs/AdvancedTab';

describe('AdvancedTab', () => {
  beforeEach(() => {
    Object.keys(panelProps).forEach((key) => delete panelProps[key]);
  });

  it('wires controller state and handlers into the advanced panels', () => {
    const controller = {
      editableConfig: 'SocksPort 9050',
      configDirty: false,
      setEditableConfig: vi.fn(),
      setConfigDirty: vi.fn(),
      handleConfigSave: vi.fn(),
      configValidationEnvelope: { ok: true },
      busyAction: 'validate',
      handleValidate: vi.fn(),
      config: { selected_profile_description: 'Desktop profile' },
      effectiveConfig: {
        profile_name: 'desktop',
        bridge_lines: ['Bridge obfs4 1.2.3.4:9001'],
      },
      selectedProfile: 'desktop',
      torUser: 'tor',
      forceStart: false,
      setSelectedProfile: vi.fn(),
      setTorUser: vi.fn(),
      setForceStart: vi.fn(),
      handleConfigInit: vi.fn(),
      handleVerify: vi.fn(),
      bridgeTransport: 'obfs4',
      replaceBridges: true,
      bridgeInput: 'Bridge obfs4 1.2.3.4:9001',
      bridgeValidation: { ok: true },
      bridgeIssue: null,
      policyPreview: { rules: ['pass quick'] },
      setBridgeTransport: vi.fn(),
      setReplaceBridges: vi.fn(),
      setBridgeInput: vi.fn(),
      handleImportBridgeFile: vi.fn(),
      handleImportBridgeText: vi.fn(),
      pfcheck: { checks: { anchor_present_runtime: true } },
      pfApplyMessage: 'PF applied',
      pfIssue: null,
      handleApplyPfRules: vi.fn(),
      refreshPfcheck: vi.fn(),
      status: { network_services: [{ name: 'en0' }] },
      handleSaveGeneratedFile: vi.fn(),
      handleExportGeneratedFiles: vi.fn(),
    };

    const markup = renderToStaticMarkup(<AdvancedTab controller={controller as never} />);
    expect(markup).toContain('ConfigEditorPanel');
    expect(markup).toContain('GeneratedFilesPanel');

    const configEditorProps = panelProps.ConfigEditorPanel as {
      onChange: (value: string) => void;
      onSave: () => void;
      editableConfig: string;
      configDirty: boolean;
    };
    expect(configEditorProps.editableConfig).toBe('SocksPort 9050');
    expect(configEditorProps.configDirty).toBe(false);
    configEditorProps.onChange('ControlPort 9051');
    expect(controller.setEditableConfig).toHaveBeenCalledWith('ControlPort 9051');
    expect(controller.setConfigDirty).toHaveBeenCalledWith(true);
    configEditorProps.onSave();
    expect(controller.handleConfigSave).toHaveBeenCalled();

    const profileStartupProps = panelProps.ProfileStartupPanel as {
      onProfileChange: (value: string) => void;
      onTorUserChange: (value: string) => void;
      onForceStartChange: (value: boolean) => void;
      onConfigInit: () => void;
      onVerify: () => void;
      effectiveProfile: string;
    };
    expect(profileStartupProps.effectiveProfile).toBe('desktop');
    profileStartupProps.onProfileChange('travel');
    profileStartupProps.onTorUserChange('daemon');
    profileStartupProps.onForceStartChange(true);
    profileStartupProps.onConfigInit();
    profileStartupProps.onVerify();
    expect(controller.setSelectedProfile).toHaveBeenCalledWith('travel');
    expect(controller.setTorUser).toHaveBeenCalledWith('daemon');
    expect(controller.setForceStart).toHaveBeenCalledWith(true);
    expect(controller.handleConfigInit).toHaveBeenCalled();
    expect(controller.handleVerify).toHaveBeenCalled();

    const bridgePolicyProps = panelProps.BridgePolicyPanel as {
      onBridgeTransportChange: (value: string) => void;
      onReplaceBridgesChange: (value: boolean) => void;
      onBridgeInputChange: (value: string) => void;
      onImportBridges: () => void;
      onImportBridgeText: () => void;
      effectiveProfileName: string;
    };
    expect(bridgePolicyProps.effectiveProfileName).toBe('desktop');
    bridgePolicyProps.onBridgeTransportChange('snowflake');
    bridgePolicyProps.onReplaceBridgesChange(false);
    bridgePolicyProps.onBridgeInputChange('Bridge snowflake ...');
    bridgePolicyProps.onImportBridges();
    bridgePolicyProps.onImportBridgeText();
    expect(controller.setBridgeTransport).toHaveBeenCalledWith('snowflake');
    expect(controller.setReplaceBridges).toHaveBeenCalledWith(false);
    expect(controller.setBridgeInput).toHaveBeenCalledWith('Bridge snowflake ...');
    expect(controller.handleImportBridgeFile).toHaveBeenCalled();
    expect(controller.handleImportBridgeText).toHaveBeenCalled();

    const pfVerificationProps = panelProps.PfVerificationPanel as {
      onApplyPf: () => void;
      onRefreshPf: () => void;
    };
    pfVerificationProps.onApplyPf();
    pfVerificationProps.onRefreshPf();
    expect(controller.handleApplyPfRules).toHaveBeenCalled();
    expect(controller.refreshPfcheck).toHaveBeenCalled();

    const generatedFilesProps = panelProps.GeneratedFilesPanel as {
      onSaveTorrc: () => void;
      onSavePfAnchor: () => void;
      onExportAll: () => void;
    };
    generatedFilesProps.onSaveTorrc();
    generatedFilesProps.onSavePfAnchor();
    generatedFilesProps.onExportAll();
    expect(controller.handleSaveGeneratedFile).toHaveBeenCalledWith('torrc');
    expect(controller.handleSaveGeneratedFile).toHaveBeenCalledWith('pf');
    expect(controller.handleExportGeneratedFiles).toHaveBeenCalled();
  });
});
