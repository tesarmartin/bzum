// Nastavení počtu otázek v kolech. Stejná tabulka se používá na televizi i na mobilu hráče, který hru řídí.
import { useState } from 'react';
import { plural } from '../game/lines.ts';
import { DEFAULT_COUNTS, FIRST, fitsAge, LAST, minutes, ROUNDS, roundsIn, TOTAL, type Counts } from '../game/rounds.ts';

export function RoundSettings({ counts: from, onChange: send }: { counts: Counts; onChange: (c: Counts) => void }) {
  // Vlastní kopie: rychlé klepání nesmí čekat na odpověď televize.
  const [counts, setCounts] = useState(from);
  const onChange = (c: Counts) => { setCounts(c); send(c); };
  const set = (id: keyof Counts, n: number, max: number) => onChange({ ...counts, [id]: Math.max(0, Math.min(max, n)) });
  const plays = roundsIn(counts), mine = ROUNDS.filter((r) => fitsAge(r.id, counts.age));
  const last = mine.filter((r) => counts[r.id] > 0).length === 1;
  return (
    <div className="rset">
      <ol className="total"><li>
        <span>Kol v jedné hře<small>Nejvýš {TOTAL.max}. První a poslední je dané, ostatní se losují</small></span>
        <button type="button" aria-label="Ubrat kolo" disabled={plays <= 2} onClick={() => onChange({ ...counts, total: plays - 1 })}>−</button>
        <b>{plays}</b>
        <button type="button" aria-label="Přidat kolo" disabled={plays >= Math.min(TOTAL.max, mine.filter((r) => counts[r.id] > 0).length)} onClick={() => onChange({ ...counts, total: plays + 1 })}>+</button>
      </li></ol>
      <ol>
        {mine.map((r) => {
          const n = counts[r.id];
          return (
            <li key={r.id} className={n ? '' : 'off'}>
              <span>{r.name}<small>{!n ? 'kolo se nelosuje' : r.id === FIRST ? `vždy první, ${r.unit}` : r.id === LAST ? `vždy poslední, ${r.unit}` : r.unit}</small></span>
              {r.endless ? <button type="button" className="flip" disabled={last && n > 0} onClick={() => set(r.id, n ? 0 : 1, 1)}>{n ? 'Vypnout' : 'Zapnout'}</button> : <>
              <button type="button" aria-label={`Ubrat: ${r.name}`} disabled={n === 0 || (last && n === 1)} onClick={() => set(r.id, n - 1, r.max)}>−</button>
              <b>{n}</b>
              <button type="button" aria-label={`Přidat: ${r.name}`} disabled={n === r.max} onClick={() => set(r.id, n + 1, r.max)}>+</button></>}
            </li>
          );
        })}
      </ol>
      {counts.age > 0 && <p>V dětské hře se kola {ROUNDS.filter((r) => !fitsAge(r.id, counts.age)).map((r) => r.name).join(', ')} nehrají.</p>}
      <p>Hra potrvá asi {plural(minutes(counts), 'minutu', 'minuty', 'minut')}.</p>
      <button type="button" className="btn ghost" onClick={() => onChange({ ...DEFAULT_COUNTS, age: counts.age })}>Vrátit výchozí počty</button>
    </div>
  );
}
