import { describe, expect, it, vi } from 'vitest';
import handler from '../api/og-image';

// Return the element tree instead of rendering a PNG
vi.mock('@vercel/og', () => ({
  ImageResponse: class {
    element: unknown;
    constructor(element: unknown) {
      this.element = element;
    }
  },
}));

interface Element {
  key: string | null;
  props: { children?: unknown; style?: { backgroundColor?: string } };
}

async function render(query: string) {
  const response = await handler(new Request(`https://fretatlas.com/api/og-image?${query}`));
  const text: string[] = [];
  const dots: string[] = [];
  const walk = (node: unknown): void => {
    if (typeof node === 'string') text.push(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object' && 'props' in node) {
      const element = node as Element;
      if (element.key?.startsWith('dot-')) dots.push(element.props.style?.backgroundColor ?? '');
      walk(element.props.children);
    }
  };
  walk((response as unknown as { element: unknown }).element);
  return { text, dots };
}

const ROOT = '#ef4444';
const THIRD = '#3b82f6';
const FIFTH = '#22c55e';
const SEVENTH = '#eab308';

describe('api/og-image', () => {
  it('draws the shared chord shape, not a scale', async () => {
    const { text, dots } = await render('r=As&s=1-1,2-3,3-2,4-3,5-1&q=Major+7');
    expect(text).toContain('A# Major 7');
    expect(dots).toEqual([ROOT, FIFTH, SEVENTH, THIRD, FIFTH]);
  });

  it('colors and labels notes using the shared tuning', async () => {
    const { text, dots } = await render('r=D&s=0-0,1-0,2-0&q=Power+(5)&t=dropD');
    expect(text.filter(t => t === 'E')).toHaveLength(1);
    expect(dots).toEqual([ROOT, FIFTH, ROOT]);
  });

  it('skips the fretboard when the tuning cannot be read', async () => {
    const { text, dots } = await render('r=D&s=0-0&q=Major&t=nonsense');
    expect(text).toContain('D Major');
    expect(dots).toHaveLength(0);
  });

  it('ignores malformed shapes', async () => {
    const { dots } = await render('r=C&s=9-1,0-99,x,1-3&q=Major');
    expect(dots).toEqual([ROOT]);
  });

  it('still draws scales', async () => {
    const { text, dots } = await render('r=Cs&s=major');
    expect(text).toContain('C# Ionian (Major)');
    expect(dots.length).toBeGreaterThan(30);
  });
});
