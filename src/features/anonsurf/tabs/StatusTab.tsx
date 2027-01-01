import {
  ActivityPanel,
  CurrentStatePanel,
  LogsPanel,
  QuickSettingsPanel,
  RuntimeControlsPanel,
  SecurityChecklistPanel,
  StatusStoryPanel,
  VerifySummaryPanel,
} from '../panels';
import type { AnonsurfController } from './types';

export function StatusTab(props: { controller: AnonsurfController }) {
  const { controller } = props;

  return (
    <div className="content-grid gap-top">
      <div className="content-grid two-up">
        <RuntimeControlsPanel
          busyAction={controller.busyAction}
          selectedProfile={controller.effectiveConfig?.profile_name || controller.selectedProfile}
          isActive={controller.isActive}
          summary={controller.summary}
          logsStreaming={controller.logsStream.streaming}
          statusStreaming={controller.statusStream.streaming}
          onToggle={() => void controller.handleToggle()}
          onInit={() => void controller.handleInit()}
          onValidate={() => void controller.handleValidate()}
          onNewnym={() => void controller.handleNewnym()}
          backendIssue={controller.backendIssue}
        />
        <SecurityChecklistPanel status={controller.status} verifyData={controller.verifyData} pfcheck={controller.pfcheck} />
      </div>
      <div className="content-grid two-up">
        <CurrentStatePanel status={controller.status} config={controller.config} backendPath={controller.backendInfo?.paths.primary || 'Unknown'} />
        <QuickSettingsPanel status={controller.status} config={controller.config} />
      </div>
      <div className="content-grid two-up">
        <StatusStoryPanel status={controller.status} verifyData={controller.verifyData} logs={controller.logs} />
        <ActivityPanel activity={controller.activity} />
      </div>
      <div className="content-grid two-up">
        <VerifySummaryPanel verifyData={controller.verifyData} onVerify={() => void controller.handleVerify()} busyAction={controller.busyAction} />
        <LogsPanel logs={controller.logs} logsStreaming={controller.logsStream.streaming} statusStreaming={controller.statusStream.streaming} />
      </div>
    </div>
  );
}
