// Zpětná vazba po konci hry. Stačí jedno klepnutí na známku, zbytek je dobrovolný.
import { ASPECTS, type Rating } from '../game/stats.ts';
import type { PhoneView } from '../game/types.ts';

export type Draft = Omit<Rating, 'id' | 'stars'> & { stars: number };
export const emptyDraft: Draft = { stars: 0, good: [], bad: [], note: '' };
const WORDS = ['', 'Nebavilo mě to', 'Nic moc', 'Ušlo to', 'Bavilo mě to', 'Paráda!'];

export function Stars({ value, onPick }: { value: number; onPick: (n: number) => void }) {
  return (
    <div className="fbstars" role="group" aria-label="Známka od 1 do 5, 5 je nejlepší">
      {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={value === n} aria-label={`${n} z 5: ${WORDS[n]}`} className={n <= value ? 'on' : ''} onClick={() => onPick(n)}><svg viewBox="0 0 48 46" aria-hidden="true"><path d="M24 2l6.800 13.800 15.200 2.200-11 10.700 2.600 15.200L24 36.700 10.400 43.900 13 28.700 2 18l15.200-2.200z" /></svg></button>)}
    </div>
  );
}

function Chips({ title, on, off, onChange }: { title: string; on: number[]; /** Vybráno v druhé skupině, tady nedává smysl. */ off: number[]; onChange: (v: number[]) => void }) {
  return (
    <fieldset><legend>{title}</legend><div className="fbchips">
      {ASPECTS.map((a, i) => <button key={a} type="button" disabled={off.includes(i)} aria-pressed={on.includes(i)} onClick={() => onChange(on.includes(i) ? on.filter((x) => x !== i) : [...on, i])}>{a}</button>)}
    </div></fieldset>
  );
}

export function Feedback({ rounds, d, onChange, onSend, onClose }: { rounds: NonNullable<PhoneView['rate']>['rounds']; d: Draft; onChange: (d: Draft) => void; onSend: () => void; onClose: () => void }) {
  const set = (p: Partial<Draft>) => onChange({ ...d, ...p });
  const pick = (label: string, key: 'best' | 'worst') => (
    <label>{label}<select value={d[key] ?? ''} onChange={(e) => set({ [key]: e.target.value || undefined })}><option value="">nevím</option>{rounds.map((r) => <option key={r.id} value={r.id} disabled={d[key === 'best' ? 'worst' : 'best'] === r.id}>{r.name}</option>)}</select></label>
  );
  return (
    <form className="feedback" onSubmit={(e) => { e.preventDefault(); if (d.stars) onSend(); }}>
      <h2>Jak se ti hra líbila?</h2>
      <Stars value={d.stars} onPick={(stars) => set({ stars })} />
      <p className="fbword" aria-live="polite">{WORDS[d.stars]}</p>
      <Chips title="Co se povedlo?" on={d.good} off={d.bad} onChange={(good) => set({ good })} />
      <Chips title="Co zlepšit?" on={d.bad} off={d.good} onChange={(bad) => set({ bad })} />
      <div className="two">{pick('Nejlepší kolo', 'best')}{pick('Nejslabší kolo', 'worst')}</div>
      <label>Vzkaz pro autora<textarea rows={4} maxLength={500} value={d.note} placeholder="Co ti chybělo, co tě naštvalo, co přidat…" onChange={(e) => set({ note: e.target.value })} /></label>
      <button className="btn red" disabled={!d.stars}>Odeslat</button>
      <button type="button" className="btn ghost" onClick={onClose}>Zpět</button>
      <p className="privacy">Odpověď uvidí jen provozovatel hry.</p>
    </form>
  );
}
