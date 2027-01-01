import { DependencyPanel, GuideStepsPanel, InstallNotesPanel } from '../panels';
import type { AnonsurfController } from './types';

export function GuideTab(props: { controller: AnonsurfController }) {
  const { controller } = props;

  return (
    <div className="content-grid gap-top">
      <GuideStepsPanel
        deps={controller.deps}
        backendPath={controller.backendInfo?.paths.primary || 'backends/anonsurf/anonsurf.py'}
        installCheck={controller.installCheck}
        onCheckInstallation={() => void controller.handleCheckInstallation()}
        onInstallMissing={() => void controller.handleInstallDeps()}
        busyAction={controller.busyAction}
      />
      <div className="content-grid two-up">
        <DependencyPanel deps={controller.deps} depsEnvelope={controller.installCheck?.depsEnvelope ?? null} onInstallDeps={() => void controller.handleInstallDeps()} />
        <InstallNotesPanel
          backendStatus={controller.backendInfo?.status}
          backendNotes={controller.backendInfo?.notes}
          backendDependencies={controller.backendInfo?.dependencies}
          onRefreshPaths={() => void Promise.all([
            controller.refreshConfig(),
            controller.refreshStatus(),
            controller.refreshDeps(),
            controller.refreshPfcheck(),
            controller.refreshPolicyPreview(),
          ])}
        />
      </div>
    </div>
  );
}
