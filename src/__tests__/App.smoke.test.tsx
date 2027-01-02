import { renderToStaticMarkup } from 'react-dom/server';
import { vi } from 'vitest';

vi.mock('../features/anonsurf/AnonsurfFeature', () => ({
  AnonsurfFeature: () => <div>anonsurf-feature</div>,
}));

vi.mock('../features/multitor/MultitorFeature', () => ({
  MultitorFeature: () => <div>multitor-feature</div>,
}));

import App from '../App';

describe('App smoke', () => {
  it('renders the main shell without crashing', () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain('Better Anonymity Desktop');
    expect(markup).toContain('Overview');
    expect(markup).toContain('Anonsurf');
    expect(markup).toContain('Multi-Tor');
    expect(markup).toContain('Preload bridge unavailable');
    expect(markup).toContain('plain Vite browser preview');
  });
});
