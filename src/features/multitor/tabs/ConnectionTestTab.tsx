import { ConnectionTestMatrixPanel } from '../panels';
import type { MultitorTabViewProps } from './types';

export function ConnectionTestTab(props: MultitorTabViewProps) {
  return (
    <div className="content-grid gap-top">
      <ConnectionTestMatrixPanel config={props.configState} testResult={props.dashboard.connectionTests} onRunTest={() => void props.dashboard.runConnectionTests()} />
    </div>
  );
}
