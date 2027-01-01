import type { BackendIssue } from '../backend-issues';

export function BackendErrorCallout(props: { issue: BackendIssue | null }) {
  if (!props.issue) return null;
  return (
    <div className="backend-error-callout">
      <div className="backend-error-title">{props.issue.title}</div>
      <div className="backend-error-message">{props.issue.message}</div>
      {props.issue.remediation.length > 0 ? (
        <ul className="backend-error-remediation">
          {props.issue.remediation.map((item) => <li key={item}>{item}</li>)}
        </ul>
      ) : null}
    </div>
  );
}
