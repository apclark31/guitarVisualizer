import { afterEach, describe, expect, it, vi } from 'vitest';
import { previewImagePath, warmLinkPreview } from './link-preview';

afterEach(() => vi.unstubAllGlobals());

describe('link previews', () => {
  it('keeps only the params that change the picture, in a fixed order', () => {
    const params = new URLSearchParams('v=2&q=Major&r=Fs&s=0-2&bpm=90');
    expect(previewImagePath(params)).toBe('/api/og-image?r=Fs&s=0-2&q=Major');
  });

  it('requests each picture once, even when only unrelated params differ', () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error('offline')));
    vi.stubGlobal('fetch', fetchMock);
    warmLinkPreview('https://x.test/chords/?r=C&s=1-3&q=Major&v=0');
    warmLinkPreview('https://x.test/chords/?r=C&s=1-3&q=Major&v=1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    warmLinkPreview('https://x.test/chords/?r=G&s=0-3&q=Major');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
