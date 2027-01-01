import { renderToStaticMarkup } from 'react-dom/server';
import { ANONSURF_TAB_OPTIONS, useAnonsurfTabs } from '../hooks/useAnonsurfTabs';

function renderHook<T>(useHook: () => T): T {
  let value: T | undefined;

  function Harness() {
    value = useHook();
    return <div>hook</div>;
  }

  renderToStaticMarkup(<Harness />);

  if (value === undefined) {
    throw new Error('Hook did not render.');
  }

  return value;
}

describe('useAnonsurfTabs', () => {
  it('returns the default status tab and the shared tab options', () => {
    const result = renderHook(() => useAnonsurfTabs());

    expect(result.tab).toBe('status');
    expect(result.tabs).toEqual(ANONSURF_TAB_OPTIONS);
    expect(result.tabs.map((item) => item.id)).toEqual(['status', 'guide', 'advanced', 'about']);
  });

  it('honors a custom initial tab', () => {
    const result = renderHook(() => useAnonsurfTabs('advanced'));

    expect(result.tab).toBe('advanced');
  });
});
