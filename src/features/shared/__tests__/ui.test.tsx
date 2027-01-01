import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { EventLogList, JsonBlock, Notice, StatusPillRow } from '../ui';

describe('shared ui components', () => {
  it('pretty prints JSON blocks', () => {
    const markup = renderToStaticMarkup(<JsonBlock value={{ alpha: 1, nested: { ok: true } }} />);
    expect(markup).toContain('{');
    expect(markup).toContain('&quot;alpha&quot;: 1');
    expect(markup).toContain('&quot;ok&quot;: true');
  });

  it('renders notice tones through the shared alert surface', () => {
    const markup = renderToStaticMarkup(<Notice tone="warn">Missing optional tools.</Notice>);
    expect(markup).toContain('alert warn');
    expect(markup).toContain('Missing optional tools.');
  });

  it('renders sourced event logs and pill rows', () => {
    const markup = renderToStaticMarkup(
      <>
        <StatusPillRow><span>one</span><span>two</span></StatusPillRow>
        <EventLogList entries={[{ source: 'status', line: 'ready' }, { line: 'plain line' }]} />
      </>,
    );
    expect(markup).toContain('pill-row');
    expect(markup).toContain('[status]');
    expect(markup).toContain('plain line');
  });
});
