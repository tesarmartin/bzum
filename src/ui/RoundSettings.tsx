// Nastavení počtu otázek v kolech. Stejná tabulka se používá na televizi i na mobilu hráče, který hru řídí.
import { useState } from 'react';
import { plural } from '../game/lines.ts';
import { DEFAULT_COUNTS, minutes, ROUNDS, type Counts } from '../game/rounds.ts';

export function RoundSettings({ counts: from, onChange: send }: { counts: Counts; onChange: (c: Counts) => void }) {
  // Vlastní kopie: rychlé klepání nesmí čekat na odpověď televize.
  const [counts, setCounts] = useState(from);
  const onChange = (c: Counts) => { setCounts(c); send(c); };
  const set = (id: keyof Counts, n: number, max: number) => onChange({ ...counts, [id]: Math.max(0, Math.min(max, n)) });
  const last = ROUNDS.filter((r) => counts[r.id] > 0).length === 1;
  return (
    <div className="rset">
      <ol>
        {ROUNDS.map((r) => {
          const n = counts[r.id];
          return (
            <li key={r.id} className={n ? '' : 'off'}>
              <span>{r.name}<small>{n ? r.unit : 'kolo se vynechá'}</small></span>
              <button type="button" aria-label={`Ubrat: ${r.name}`} disabled={n === 0 || (last && n === 1)} onClick={() => set(r.id, n - 1, r.max)}>−</button>
              <b>{n}</b>
              <button type="button" aria-label={`Přidat: ${r.name}`} disabled={n === r.max} onClick={() => set(r.id, n + 1, r.max)}>+</button>
            </li>
          );
        })}
      </ol>
      <p>Hra potrvá asi {plural(minutes(counts), 'minutu', 'minuty', 'minut')}.</p>
      <button type="button" className="btn ghost" onClick={() => onChange(DEFAULT_COUNTS)}>Vrátit výchozí počty</button>
    </div>
  );
}
