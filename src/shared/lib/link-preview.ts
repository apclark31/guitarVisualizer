/**
 * Link preview images (the picture shown when a link is pasted in Slack, etc.)
 *
 * previewImagePath is shared with the api/og edge function so both request exactly
 * the same URL, which is what the image is cached under.
 */

/** Query params that affect the picture; everything else is dropped */
const PREVIEW_PARAMS = ['r', 's', 'q', 'k', 't'] as const;

export function previewImagePath(params: URLSearchParams): string {
  const clean = new URLSearchParams();
  for (const key of PREVIEW_PARAMS) {
    const value = params.get(key);
    if (value) clean.set(key, value);
  }
  return `/api/og-image?${clean.toString()}`;
}

/** Pictures already requested since the page loaded */
const requested = new Set<string>();

/**
 * Ask the server to draw a link's picture as soon as the link is copied, so it is
 * more likely to be ready when the link is pasted. At most once per picture per
 * page load, and never allowed to affect sharing.
 */
export function warmLinkPreview(shareUrl: string): void {
  const path = previewImagePath(new URL(shareUrl).searchParams);
  if (requested.has(path)) return;
  requested.add(path);
  fetch(path, { priority: 'low' }).catch(() => {
    // The picture is still drawn on demand when the link is opened
  });
}
