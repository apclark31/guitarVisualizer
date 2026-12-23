/**
 * Note names in shared links.
 *
 * Vercel's rewrite to api/og drops everything after a "#" in a query value, even
 * when it is encoded as %23, so sharps are written as "s" (F# -> Fs). Decoding
 * still accepts "#" so older links keep working.
 *
 * Imported by the api/ edge functions: keep this file free of app imports.
 */

export function encodeNoteForUrl(note: string): string {
  return note.replace('#', 's');
}

export function decodeNoteFromUrl(value: string): string {
  return value.replace(/^([A-G])s$/, '$1#');
}
