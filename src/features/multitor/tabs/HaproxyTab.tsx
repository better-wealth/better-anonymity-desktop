import { CodeBlock, Panel } from '../../shared/ui';
import { HaproxyStatsRichPanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function HaproxyTab(props: MultitorTabViewProps) {
  const haproxyPreview = props.configurator.editableGeneratedFiles.find((file) => file.key === 'haproxy')?.content ?? '';

  return (
    <div className="content-grid gap-top">
      <HaproxyStatsRichPanel
        statusSnapshot={props.dashboard.statusSnapshot}
        config={props.configState}
        stats={props.dashboard.haproxyStats}
        onRefresh={() => void props.dashboard.refreshHaproxyStats()}
      />
      <Panel title="HAProxy preview" subtitle="Generated HAProxy config preview from the active configurator state.">
        <CodeBlock value={haproxyPreview} />
      </Panel>
    </div>
  );
}
