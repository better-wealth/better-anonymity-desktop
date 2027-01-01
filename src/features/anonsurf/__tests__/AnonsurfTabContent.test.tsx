import { renderToStaticMarkup } from 'react-dom/server';
import { vi } from 'vitest';

vi.mock('../tabs', () => ({
  StatusTab: () => <div>status-tab</div>,
  GuideTab: () => <div>guide-tab</div>,
  AdvancedTab: () => <div>advanced-tab</div>,
  AboutTab: () => <div>about-tab</div>,
}));

import { AnonsurfTabContent } from '../AnonsurfTabContent';

describe('AnonsurfTabContent', () => {
  const controller = {};

  it.each([
    ['status', 'status-tab'],
    ['guide', 'guide-tab'],
    ['advanced', 'advanced-tab'],
    ['about', 'about-tab'],
  ] as const)('renders the %s tab component', (tab: 'status' | 'guide' | 'advanced' | 'about', marker: string) => {
    const markup = renderToStaticMarkup(<AnonsurfTabContent controller={controller as never} tab={tab} />);

    expect(markup).toContain(marker);
  });

  it('returns no markup for an unknown tab id', () => {
    const markup = renderToStaticMarkup(
      <AnonsurfTabContent controller={controller as never} tab={'unknown' as never} />,
    );

    expect(markup).toBe('');
  });
});
