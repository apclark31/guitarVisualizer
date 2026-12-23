// Lives outside api/ because Vercel deploys every file in api/ as a function.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../api/og';

const INDEX_HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const PAYLOAD = '<script>alert(1)</script>';

async function render(params: Record<string, string>): Promise<string> {
  const query = new URLSearchParams(params);
  const response = await handler(new Request(`https://fretatlas.com/api/og?${query}`));
  return response.text();
}

describe('api/og', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(INDEX_HTML)));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['chord root', { _app: 'chords', r: `</title>${PAYLOAD}`, q: 'Major' }],
    ['chord quality', { _app: 'chords', r: 'C', q: `</title>${PAYLOAD}` }],
    ['scale root', { _app: 'scales', r: `</title>${PAYLOAD}`, s: 'major' }],
    ['scale slug', { _app: 'scales', r: 'C', s: `</title>${PAYLOAD}` }],
    ['harmony key', { _app: 'harmony', k: `</title>${PAYLOAD}` }],
    ['attribute breakout', { _app: 'chords', r: `">${PAYLOAD}` }],
    ['app path', { _app: `chords">${PAYLOAD}`, r: 'C' }],
  ])('does not inject markup from the %s', async (_name, params) => {
    const html = await render(params);
    expect(html.toLowerCase()).not.toContain(PAYLOAD);
    expect(html.match(/<script/gi)).toHaveLength(INDEX_HTML.match(/<script/gi)!.length);
  });

  it('treats $ replacement patterns as literal text', async () => {
    const html = await render({ _app: 'chords', r: 'C', q: "$'$`$&" });
    expect(html).toContain('<title>C $&#39;$`$&amp; | Fret Atlas</title>');
  });

  it.each([
    [{ _app: 'chords', r: 'Fs', q: 'Major' }, 'F# Major'],
    [{ _app: 'scales', r: 'Cs', s: 'major' }, 'C# Ionian (Major)'],
    [{ _app: 'harmony', k: 'Fsmin' }, 'Chord Progression in F# Minor'],
    [{ _app: 'harmony', k: 'Bbmaj' }, 'Chord Progression in Bb Major'],
  ])('names sharps and flats correctly for %o', async (params, title) => {
    expect(await render(params)).toContain(`<title>${title} | Fret Atlas</title>`);
  });

  it('renders normal titles and metadata', async () => {
    const html = await render({ _app: 'chords', r: 'F#', q: 'Minor 7' });
    expect(html).toContain('<title>F# Minor 7 | Fret Atlas</title>');
    expect(html).toContain('property="og:title" content="F# Minor 7 | Fret Atlas"');
    expect(html).toContain('content="https://fretatlas.com/chords/?r=F%23&amp;q=Minor+7"');
    expect(html).toContain('content="https://fretatlas.com/api/og-image?r=F%23&amp;q=Minor+7"');
  });
});
