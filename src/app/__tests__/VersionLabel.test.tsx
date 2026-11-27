import { render, screen } from '@testing-library/react';
import { VersionLabel } from '../VersionLabel';

describe('версия на главном экране', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('показывает версию и время сборки бандла', async () => {
    const build = new Date(2026, 10, 27, 18, 5).getTime();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ version: build, files: [] }))));

    render(<VersionLabel />);

    expect(await screen.findByText(`v.${__APP_VERSION__} · 27.11.2026 18:05`)).toBeInTheDocument();
  });

  it('без bundle.json (режим разработки) — только версия', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Not found', { status: 404 })));

    render(<VersionLabel />);

    expect(await screen.findByText(`v.${__APP_VERSION__}`)).toBeInTheDocument();
  });
});
