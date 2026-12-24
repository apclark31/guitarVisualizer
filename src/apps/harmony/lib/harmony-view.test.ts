import { expect, it } from 'vitest';
import { getViewFromUrl, HARMONY_PATHS } from './harmony-view';

it.each([
  ['/harmony/', '', null],
  ['/harmony', '', null],
  ['/harmony/', '?k=Cmaj&p=1,5,6,4', 'progressions'],
  ['/harmony/', '?utm_source=x', null],
  [HARMONY_PATHS.progressions, '', 'progressions'],
  [HARMONY_PATHS.explorer, '', 'explorer'],
  ['/harmony/explorer', '', 'explorer'],
  ['/harmony/something-else/', '', null],
])('%s%s opens %s', (pathname, search, view) => {
  expect(getViewFromUrl(pathname, search)).toBe(view);
});
