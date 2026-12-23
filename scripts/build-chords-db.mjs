/**
 * Generates guitar.min.json, the chord data the app ships, from guitar.json.
 * Keeps only the fields chord-data.ts reads (about a third of the size).
 *
 * Run after changing guitar.json: node scripts/build-chords-db.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../src/apps/chords/data/chords-db/', import.meta.url);
const source = JSON.parse(readFileSync(new URL('guitar.json', dir), 'utf8'));

const chords = Object.fromEntries(
  Object.entries(source.chords).map(([key, entries]) => [
    key,
    entries.map(({ suffix, positions }) => ({
      suffix,
      positions: positions.map(({ frets, baseFret }) => ({ frets, baseFret })),
    })),
  ])
);

writeFileSync(new URL('guitar.min.json', dir), JSON.stringify({ chords }) + '\n');
