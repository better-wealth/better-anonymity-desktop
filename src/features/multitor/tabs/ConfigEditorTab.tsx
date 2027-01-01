import { TorrcEditorWorkbenchPanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function ConfigEditorTab(props: MultitorTabViewProps) {
  const torrcPreview = props.configurator.editableGeneratedFiles.find((file) => file.key === 'torrc')?.content ?? '';

  return (
    <div className="content-grid gap-top">
      <TorrcEditorWorkbenchPanel
        torrcContent={torrcPreview}
        config={props.configState}
        onSaveTorrc={() => {
          props.configurator.setSelectedGeneratedFileKey('torrc');
          void props.configurator.saveCurrentGeneratedFile();
        }}
      />
    </div>
  );
}
