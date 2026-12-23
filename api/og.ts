import { decodeNoteFromUrl } from '../src/shared/lib/url-notes';

export const config = { runtime: 'edge' };

function formatSlug(slug: string): string {
  return slug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

const SCALE_DISPLAY: Record<string, string> = {
  major: 'Ionian (Major)',
  minor: 'Aeolian (Natural Minor)',
  'major-pentatonic': 'Major Pentatonic',
  'minor-pentatonic': 'Minor Pentatonic',
  'major-blues': 'Major Blues',
  'melodic-minor': 'Melodic Minor',
  'harmonic-minor': 'Harmonic Minor',
  'harmonic-major': 'Harmonic Major',
  'double-harmonic-major': 'Double Harmonic Major',
  'dorian-b2': 'Dorian b2',
  'lydian-augmented': 'Lydian Augmented',
  'lydian-dominant': 'Lydian Dominant',
  'mixolydian-b6': 'Mixolydian b6',
  'locrian-nat2': 'Locrian #2',
  'locrian-nat6': 'Locrian #6',
  'ionian-augmented': 'Ionian #5',
  'dorian-sharp4': 'Dorian #4',
  'phrygian-dominant': 'Phrygian Dominant',
  'lydian-sharp9': 'Lydian #2',
  'diminished-hw': 'Diminished (H-W)',
  'diminished-wh': 'Diminished (W-H)',
  'whole-tone': 'Whole Tone',
  'bebop-major': 'Bebop Major',
  'bebop-minor': 'Bebop Minor',
  'bebop-locrian': 'Bebop Locrian',
  'hungarian-minor': 'Hungarian Minor',
  'hungarian-major': 'Hungarian Major',
  'in-sen': 'In-Sen',
};

function getScaleDisplayName(slug: string): string {
  return SCALE_DISPLAY[slug] || formatSlug(slug);
}

function buildCanonicalUrl(pathname: string, params: URLSearchParams): string {
  const clean = new URLSearchParams(params);
  clean.delete('_app');
  return `https://fretatlas.com${pathname}?${clean.toString()}`;
}

function buildOgImageUrl(params: URLSearchParams): string {
  const clean = new URLSearchParams();
  for (const key of ['r', 's', 'q', 'k', 't']) {
    const val = params.get(key);
    if (val) clean.set(key, val);
  }
  return `https://fretatlas.com/api/og-image?${clean.toString()}`;
}

function buildMeta(params: URLSearchParams, pathname: string) {
  const root = decodeNoteFromUrl(params.get('r') ?? '');

  if (pathname.startsWith('/scales') && root) {
    const scaleSlug = params.get('s');
    const name = scaleSlug ? `${root} ${getScaleDisplayName(scaleSlug)}` : `${root} Scale`;
    return {
      title: `${name} | Fret Atlas`,
      description: `Check out ${name} on Fret Atlas. Interactive scale positions, intervals, and audio playback on guitar.`,
    };
  }

  if (pathname.startsWith('/chords') && root) {
    const quality = params.get('q') || 'chord';
    const name = `${root} ${quality}`;
    return {
      title: `${name} | Fret Atlas`,
      description: `Check out ${name} on Fret Atlas. Interactive chord voicings, intervals, and audio playback on guitar.`,
    };
  }

  if (pathname.startsWith('/harmony')) {
    const key = params.get('k');
    if (key) {
      const keyRoot = decodeNoteFromUrl(key.replace(/maj|min/i, ''));
      const keyType = key.toLowerCase().includes('min') ? 'Minor' : 'Major';
      return {
        title: `Chord Progression in ${keyRoot} ${keyType} | Fret Atlas`,
        description: `Check out this chord progression in ${keyRoot} ${keyType} on Fret Atlas. Build and play progressions with interactive playback.`,
      };
    }
  }

  return null;
}

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Everything interpolated into the page comes from the URL, so it must be escaped */
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => HTML_ENTITIES[char]);
}

/**
 * Set the content of the meta tag identified by `attribute` (e.g. `name="description"`).
 * Uses a replacer function so `$&`-style patterns in the value stay literal.
 */
function setMeta(html: string, attribute: string, value: string): string {
  return html.replace(
    new RegExp(`<meta ${attribute} content="[^"]*"`),
    () => `<meta ${attribute} content="${escapeHtml(value)}"`
  );
}

export default async function handler(request: Request) {
  const url = new URL(request.url);

  const forwardedPath = request.headers.get('x-forwarded-uri')
    || request.headers.get('x-matched-path')
    || url.pathname;

  const appPath = url.searchParams.get('_app');
  const pathname = appPath ? `/${appPath}/` : forwardedPath;

  const meta = buildMeta(url.searchParams, pathname);

  if (!meta) {
    return fetch(new URL('/index.html', url.origin));
  }

  const htmlResponse = await fetch(new URL('/index.html', url.origin));
  let html = await htmlResponse.text();

  const imageUrl = buildOgImageUrl(url.searchParams);

  html = html.replace(
    /<title>[^<]*<\/title>/,
    () => `<title>${escapeHtml(meta.title)}</title>`
  );
  html = setMeta(html, 'property="og:title"', meta.title);
  html = setMeta(html, 'property="og:description"', meta.description);
  html = setMeta(html, 'name="twitter:title"', meta.title);
  html = setMeta(html, 'name="twitter:description"', meta.description);
  html = setMeta(html, 'name="description"', meta.description);
  html = setMeta(html, 'property="og:url"', buildCanonicalUrl(pathname, url.searchParams));
  html = setMeta(html, 'property="og:image"', imageUrl);
  html = setMeta(html, 'property="og:image:width"', '1200');
  html = setMeta(html, 'property="og:image:height"', '630');
  html = setMeta(html, 'name="twitter:image"', imageUrl);

  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}
