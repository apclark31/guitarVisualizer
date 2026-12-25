/**
 * ChordChart - A small chord box: nut or fret number, dots, open and muted strings
 */

import { useSharedStore } from '../../../../shared/store';
import type { FretNumber } from '../../../chords/types';

const FRETS_SHOWN = 5;
const LEFT = 14;
const TOP = 14;
const STRING_GAP = 10;
const FRET_GAP = 11;
const RIGHT = LEFT + STRING_GAP * 5;
const BOTTOM = TOP + FRET_GAP * FRETS_SHOWN;

export function ChordChart({ frets, className }: { frets: readonly FretNumber[]; className?: string }) {
  const isLeftHanded = useSharedStore((state) => state.handedness) === 'left';
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  const first = Math.max(0, ...fretted) <= FRETS_SHOWN ? 1 : Math.min(...fretted);
  const x = (string: number) => (isLeftHanded ? RIGHT - string * STRING_GAP : LEFT + string * STRING_GAP);

  return (
    <svg className={className} viewBox="0 0 76 72" aria-hidden="true">
      <path
        d={`${frets.map((_, i) => `M${x(i)} ${TOP}V${BOTTOM}`).join('')}${Array.from({ length: FRETS_SHOWN + 1 }, (_, i) => `M${LEFT} ${TOP + i * FRET_GAP}H${RIGHT}`).join('')}`}
        stroke="var(--on-surface-subtle)" fill="none"
      />
      {first === 1
        ? <path d={`M${LEFT - 1} ${TOP - 0.5}H${RIGHT + 1}`} stroke="var(--on-surface)" strokeWidth="3" />
        : <text x={LEFT - 6} y={TOP + 9} textAnchor="end" fontSize="9" fill="var(--on-surface-muted)">{first}</text>}
      {frets.map((fret, i) => {
        if (fret === null) return <text key={i} x={x(i)} y="9" textAnchor="middle" fontSize="9" fill="var(--on-surface-muted)">x</text>;
        if (fret === 0) return <circle key={i} cx={x(i)} cy="6" r="2.8" fill="none" stroke="var(--on-surface-muted)" />;
        return <circle key={i} cx={x(i)} cy={TOP + (fret - first + 0.5) * FRET_GAP} r="4.2" fill="var(--on-surface)" />;
      })}
    </svg>
  );
}
