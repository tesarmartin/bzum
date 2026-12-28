// Soukromá stránka /statistiky. Bez hesla správce server nic nevydá.
import { useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_COUNTS, ROUNDS, type Counts } from '../game/rounds.ts';
import { ASPECTS } from '../game/stats.ts';
import { LEVELS } from '../game/bots.ts';
import { plural } from '../game/lines.ts';
import { Prerecord } from './Prerecord.tsx';

interface Sum { seen: number; answered: number; points: number; ms: number }
interface QRow extends Sum { kind: string; cat: string; q: string; ans: string; shown: number; picks: string }
interface PRow { name: string; score: number; place: number; answered: number; correct: number; ms: number; chief: number; far: number }
interface GRow { id: string; at: number; ms: number; notv: number; counts: Counts; step: string; finished: number; skips: number; bots: string[]; people: number; players: PRow[] }
interface Tally { n: number }
interface Ratings { stars: (Tally & { stars: number })[]; good: (Tally & { i: number })[]; bad: (Tally & { i: number })[]; best: (Tally & { id: string })[]; worst: (Tally & { id: string })[]; notes: { at: number; stars: number; note: string; notv: number; people: number }[] }
interface FRow { id: string; cat: string; q: string; ans: string; opts: string; why: string; n: number; at: number; answered: number | null; points: number | null }
interface Data {
  total: { games: number; finished: number; seats: number; notv: number; skips: number; ms: number; vsbots: number; botwins: number };
  people: { people: number; back: number }; scores: { avg: number; max: number };
  ratings: Ratings; flags: FRow[]; starts: number[]; left: { step: string; n: number }[]; settings: { counts: string; n: number }[];
  rounds: (Sum & { kind: string; shown: number })[]; topics: (Sum & { cat: string; qs: number })[]; votes: { cat: string; offered: number; won: number }[]; games: GRow[];
}

const n = (x: number, d = 0) => x.toLocaleString('cs-CZ', { maximumFractionDigits: d });
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '–');
const sec = (r: Sum) => (r.answered ? `${n(r.ms / r.answered / 1000, 1)} s` : '–');
const roundName = (id: string) => (id === 'podium' ? 'Vyhlášení' : id === 'vote' ? 'Hlasování' : ROUNDS.find((r) => r.id === id)?.name ?? id);
const levelName = (id: string) => LEVELS.find((l) => l.id === id)?.name ?? id;
const KIND: Record<string, string> = { quiz: 'otázka', truth: 'tvrzení', guess: 'tip na číslo', order: 'řazení' };

async function ask<T>(password: string, body: object): Promise<T> {
  const r = await fetch('/api/statistiky', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password, ...body }) });
  const d = (await r.json().catch(() => ({ error: 'Server neodpověděl.' }))) as T & { error?: string };
  if (d.error) throw new Error(d.error);
  return d;
}
const kept = { get: () => { try { return sessionStorage.getItem('bzum-heslo') ?? ''; } catch { return ''; } }, set: (v: string) => { try { v ? sessionStorage.setItem('bzum-heslo', v) : sessionStorage.removeItem('bzum-heslo'); } catch { /* soukromé okno */ } } };

export function Statistics() {
  const [pass, setPass] = useState(kept.get);
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async (p = pass) => {
    setBusy(true); setErr('');
    try { setData(await ask<Data>(p, {})); kept.set(p); } catch (e) { setErr((e as Error).message); setData(null); }
    setBusy(false);
  };
  useEffect(() => { document.title = 'Bzum! Statistiky'; if (pass) void load(); }, []);
  if (!data) return (
    <div className="st"><form className="st-login" onSubmit={(e) => { e.preventDefault(); void load(); }}>
      <h1>Statistiky</h1><label>Heslo správce<input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} /></label>
      <button className="btn red" disabled={busy || !pass}>{busy ? 'Načítám…' : 'Otevřít'}</button>{err && <p className="err" role="alert">{err}</p>}
    </form></div>
  );
  return <Report d={data} pass={pass} busy={busy} reload={() => void load()} leave={() => { kept.set(''); setPass(''); setData(null); }} />;
}

function Report({ d, pass, busy, reload, leave }: { d: Data; pass: string; busy: boolean; reload: () => void; leave: () => void }) {
  const t = d.total;
  const reset = async () => { if (confirm('Opravdu smazat všechny statistiky? Nejde to vrátit.')) { await ask(pass, { action: 'reset' }).catch((e: Error) => alert(e.message)); reload(); } };
  const all = d.rounds.filter((r) => r.kind !== 'guess' && r.kind !== 'order').reduce((s, r) => ({ seen: s.seen + r.seen, answered: s.answered + r.answered, points: s.points + r.points, ms: s.ms + r.ms }), { seen: 0, answered: 0, points: 0, ms: 0 });
  return (
    <div className="st"><div className="st-in">
      <header><h1>Statistiky</h1><button onClick={reload} disabled={busy}>{busy ? 'Načítám…' : 'Obnovit'}</button><button onClick={() => document.querySelector('.prerec')?.scrollIntoView()}>Namluvit hlas</button><button onClick={leave}>Odhlásit</button></header>
      {d.flags.length > 0 && <Flags list={d.flags} pass={pass} />}
      {!t.games ? <p>Zatím tu nic není. První čísla se objeví po dohraném kole.</p> : <>
        <dl className="tiles">
          <Tile name="Her" value={n(t.games)} note={`${pct(t.finished, t.games)} dohraných`} />
          <Tile name="Různých hráčů" value={n(d.people.people)} note={`${n(d.people.back)} se vrátilo`} />
          <Tile name="Lidí na hru" value={n(t.seats / t.games, 1)} note={`${pct(t.notv, t.games)} her bez televize`} />
          <Tile name="Průměr bodů" value={n(d.scores.avg)} note={`rekord ${n(d.scores.max)}`} />
          <Tile name="Správně" value={pct(all.points, all.answered)} note={`odpověď za ${sec(all)}`} />
          <Tile name="Délka hry" value={t.finished ? `${n(t.ms / 60000)} min` : '–'} note={`${n(t.skips / t.games, 1)}× přeskočená řeč`} />
          <Tile name="Proti botům" value={n(t.vsbots)} note={t.vsbots ? `bot vyhrál ${pct(t.botwins, t.vsbots)}` : 'dohraných her'} />
        </dl>
        <Voices r={d.ratings} />
        <Days starts={d.starts} />
        <section><h2>Kola</h2><RoundTable d={d} /></section>
        <section><h2>Nastavené počty otázek</h2><Settings d={d} /></section>
        <Topics d={d} />
        <Questions pass={pass} cats={d.topics.map((x) => x.cat)} />
        <Games games={d.games} total={t.games} />
      </>}
      <Prerecord pass={pass} />
      <footer><p>Počítají se jen lidé. Přezdívky se po 90 dnech smažou, výsledky zůstanou. Různí hráči se počítají podle zařízení.</p><button onClick={() => void reset()}>Smazat všechny statistiky</button></footer>
    </div></div>
  );
}
/** Zpětná vazba od hráčů. */
function Voices({ r }: { r: Ratings }) {
  const sum = r.stars.reduce((s, x) => s + x.n, 0);
  if (!sum) return <section><h2>Zpětná vazba</h2><p>Zatím nikdo hru neohodnotil. Formulář se hráčům ukáže na mobilu po konci hry.</p></section>;
  const avg = r.stars.reduce((s, x) => s + x.n * x.stars, 0) / sum, top = Math.max(...r.stars.map((x) => x.n)), of = (l: { n: number }[] , f: (x: any) => boolean) => l.find(f)?.n ?? 0;
  const rounds = ROUNDS.map((x) => ({ x, best: of(r.best, (y) => y.id === x.id), worst: of(r.worst, (y) => y.id === x.id) })).filter((x) => x.best || x.worst).sort((a, b) => b.best - b.worst - (a.best - a.worst));
  return (
    <section><h2>Zpětná vazba</h2>
      <p className="avg"><b>{n(avg, 1)}</b> z 5, {plural(sum, 'hodnocení', 'hodnocení', 'hodnocení')}</p>
      <ul className="stbars">{[5, 4, 3, 2, 1].map((k) => { const c = of(r.stars, (y) => y.stars === k); return <li key={k}><span>{k}</span><div><i style={{ width: `${(c / top) * 100}%` }} /></div><b>{c}</b></li>; })}</ul>
      <div className="pair">
        <Scroll><table><thead><tr><th>Co hráči řeší</th><th>Povedlo se</th><th>Zlepšit</th></tr></thead><tbody>{ASPECTS.map((a, i) => <tr key={a}><th>{a}</th><td>{of(r.good, (y) => y.i === i)}</td><td>{of(r.bad, (y) => y.i === i)}</td></tr>)}</tbody></table></Scroll>
        {rounds.length > 0 && <Scroll><table><thead><tr><th>Kolo</th><th>Nejlepší</th><th>Nejslabší</th></tr></thead><tbody>{rounds.map(({ x, best, worst }) => <tr key={x.id}><th>{x.name}</th><td>{best}</td><td>{worst}</td></tr>)}</tbody></table></Scroll>}
      </div>
      {r.notes.length > 0 && <><h3>Vzkazy</h3><ul className="notes">{r.notes.map((x, i) => <li key={i}><p>{x.note}</p><small>{x.stars} z 5, {new Date(x.at).toLocaleDateString('cs-CZ')}, {x.notv ? 'bez televize' : 'u televize'}, {plural(x.people, 'člověk', 'lidé', 'lidí')}</small></li>)}</ul></>}
    </section>
  );
}

function Flags({ list, pass }: { list: FRow[]; pass: string }) {
  const [gone, setGone] = useState<string[]>([]);
  const rows = list.filter((f) => !gone.includes(f.id));
  const solve = async (id: string) => { try { await ask(pass, { action: 'solved', text: id }); setGone((g) => [...g, id]); } catch (e) { alert((e as Error).message); } };
  return <section className="flags"><h2>Nahlášené chyby v otázkách</h2>{rows.length === 0 && <p>Všechno vyřízeno.</p>}<ul>{rows.map((f) => (
    <li key={f.id}><div><b>{f.q}</b><p>Správně: {f.ans}{f.cat ? `. Téma: ${f.cat}` : ''}. {(JSON.parse(f.opts) as string[]).length > 2 ? `Možnosti: ${(JSON.parse(f.opts) as string[]).join(', ')}.` : ''}</p>
      <p><strong>{Object.entries(JSON.parse(f.why) as Record<string, number>).map(([k, v]) => `${k} ${v}×`).join(', ')}</strong>{f.answered ? `. Úspěšnost ${pct(f.points ?? 0, f.answered)} z ${plural(f.answered, 'odpovědi', 'odpovědí', 'odpovědí')}.` : ''}</p></div>
      <button onClick={() => void solve(f.id)}>Vyřízeno</button></li>))}</ul></section>;
}
const Tile = ({ name, value, note }: { name: string; value: string; note: string }) => <div><dt>{name}</dt><dd>{value}<small>{note}</small></dd></div>;
const Scroll = ({ children }: { children: ReactNode }) => <div className="scroll" tabIndex={0}>{children}</div>;
const Rate = ({ r }: { r: Sum }) => <td className="rate"><i style={{ width: `${r.answered ? (r.points / r.answered) * 100 : 0}%` }} /><span>{pct(r.points, r.answered)}</span></td>;

function Days({ starts }: { starts: number[] }) {
  const day = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const count = new Map<string, number>();
  for (const s of starts) { const k = day(new Date(s)); count.set(k, (count.get(k) ?? 0) + 1); }
  const today = new Date();
  const days = Array.from({ length: 30 }, (_, i) => { const x = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29 + i); return { x, n: count.get(day(x)) ?? 0 }; });
  const top = Math.max(1, ...days.map((x) => x.n));
  const hours = Array.from({ length: 24 }, (_, h) => starts.filter((s) => new Date(s).getHours() === h).length), best = hours.indexOf(Math.max(...hours));
  return (
    <section><h2>Hry za posledních 30 dní</h2>
      <div className="days">{days.map(({ x, n: c }) => <div key={+x} title={`${x.toLocaleDateString('cs-CZ')}: ${plural(c, 'hra', 'hry', 'her')}`}><b>{c || ''}</b><i style={{ height: `${(c / top) * 100}%` }} /></div>)}</div>
      <div className="days-x"><span>{days[0]!.x.toLocaleDateString('cs-CZ')}</span><span>dnes</span></div>
      <p>Nejčastěji se hra spouští mezi {best}. a {best + 1}. hodinou.</p>
    </section>
  );
}

function RoundTable({ d }: { d: Data }) {
  return <Scroll><table><thead><tr><th>Kolo</th><th>Úspěšnost</th><th>Odpovědí</th><th>Nestihli</th><th>Čas</th><th>Tady skončilo her</th></tr></thead><tbody>
    {ROUNDS.map((r) => { const x = d.rounds.find((y) => y.kind === r.id) ?? { seen: 0, answered: 0, points: 0, ms: 0 }; return <tr key={r.id}><th>{r.name}</th><Rate r={x} /><td>{n(x.answered)}</td><td>{pct(x.seen - x.answered, x.seen)}</td><td>{sec(x)}</td><td>{n(d.left.find((l) => l.step === r.id)?.n ?? 0) }</td></tr>; })}
  </tbody></table><p>U kola Tipni číslo je úspěšnost blízkost tipu, u Seřaď to podíl položek na správném místě. Mezi nedohrané se počítá i hra, která právě běží.</p></Scroll>;
}

function Settings({ d }: { d: Data }) {
  const rows = d.settings.map((s) => ({ c: { ...DEFAULT_COUNTS, ...(JSON.parse(s.counts) as Partial<Counts>) }, n: s.n })), games = rows.reduce((s, r) => s + r.n, 0);
  const own = rows.filter((r) => ROUNDS.some((x) => r.c[x.id] !== DEFAULT_COUNTS[x.id]) || r.c.total !== DEFAULT_COUNTS.total).reduce((s, r) => s + r.n, 0);
  return <><p>Výchozí počty změnilo {pct(own, games)} her. Kdo má co nastavené, je u jednotlivých her dole. V jedné hře je průměrně {n(rows.reduce((s, x) => s + x.c.total * x.n, 0) / games, 1)} kol.</p><Scroll><table><thead><tr><th>Kolo</th><th>Výchozí</th><th>Průměr</th><th>Nejčastěji</th><th>Vypnuto</th></tr></thead><tbody>
    {ROUNDS.map((r) => {
      const by = new Map<number, number>(); for (const x of rows) by.set(x.c[r.id], (by.get(x.c[r.id]) ?? 0) + x.n);
      return <tr key={r.id}><th>{r.name}</th><td>{r.count}</td><td>{n(rows.reduce((s, x) => s + x.c[r.id] * x.n, 0) / games, 1)}</td><td>{[...by].sort((a, b) => b[1] - a[1])[0]![0]}</td><td>{pct(by.get(0) ?? 0, games)}</td></tr>;
    })}
  </tbody></table></Scroll></>;
}

function Topics({ d }: { d: Data }) {
  const [more, setMore] = useState(false);
  const rows = d.topics.map((t) => ({ ...t, v: d.votes.find((v) => v.cat === t.cat) }));
  return <section><h2>Témata</h2><Scroll><table><thead><tr><th>Téma</th><th>Úspěšnost</th><th>Odpovědí</th><th>Čas</th><th>Vybráno při hlasování</th></tr></thead><tbody>
    {(more ? rows : rows.slice(0, 12)).map((t) => <tr key={t.cat}><th>{t.cat}</th><Rate r={t} /><td>{n(t.answered)}</td><td>{sec(t)}</td><td>{t.v ? `${t.v.won} z ${t.v.offered}` : '–'}</td></tr>)}
  </tbody></table></Scroll>{rows.length > 12 && <button onClick={() => setMore(!more)}>{more ? 'Zobrazit méně' : `Zobrazit všech ${rows.length}`}</button>}</section>;
}

const SORTS = [['hard', 'nejtěžší'], ['easy', 'nejlehčí'], ['most', 'nejčastější'], ['slow', 'nejpomalejší'], ['skip', 'nejvíc nestihnuté']] as const;
function Questions({ pass, cats }: { pass: string; cats: string[] }) {
  const [f, setF] = useState({ sort: 'hard', kind: '', cat: '', text: '', min: 1, offset: 0 });
  const [r, setR] = useState<{ total: number; rows: QRow[] } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let on = true;
    const t = setTimeout(() => { ask<{ total: number; rows: QRow[] }>(pass, { action: 'questions', ...f }).then((x) => { if (on) { setR(x); setErr(''); } }, (e: Error) => { if (on) setErr(e.message); }); }, 250);
    return () => { on = false; clearTimeout(t); };
  }, [f]);
  const set = (p: Partial<typeof f>) => setF({ ...f, offset: 0, ...p });
  const save = async () => {
    try {
      const { rows } = await ask<{ rows: QRow[] }>(pass, { action: 'export' });
      // Apostrof před vzorcem, aby ho Excel nespustil.
      const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const lines = [['Druh', 'Téma', 'Otázka', 'Správně', 'Kolikrát padla', 'Vidělo lidí', 'Odpovědělo', 'Úspěšnost %', 'Průměrný čas s', 'Odpovědi'], ...rows.map((q) => [KIND[q.kind] ?? q.kind, q.cat, q.q, q.ans, q.shown, q.seen, q.answered, q.answered ? n((q.points / q.answered) * 100, 1) : '', q.answered ? n(q.ms / q.answered / 1000, 1) : '', Object.entries(JSON.parse(q.picks) as Record<string, number>).map(([k, v]) => `${k}: ${v}`).join(', ')])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(cell).join(';')).join('\r\n')], { type: 'text/csv' })); a.download = 'bzum-otazky.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <section><h2>Otázky</h2>
      <div className="filters">
        <label>Seřadit<select value={f.sort} onChange={(e) => set({ sort: e.target.value })}>{SORTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Druh<select value={f.kind} onChange={(e) => set({ kind: e.target.value })}><option value="">všechny</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Téma<select value={f.cat} onChange={(e) => set({ cat: e.target.value })}><option value="">všechna</option>{[...cats].sort((a, b) => a.localeCompare(b, 'cs')).map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Aspoň odpovědí<input type="number" min={0} value={f.min} onChange={(e) => set({ min: Math.max(0, +e.target.value) })} /></label>
        <label>Hledat v otázce<input value={f.text} onChange={(e) => set({ text: e.target.value })} /></label>
        <button onClick={() => void save()}>Stáhnout vše (CSV)</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {r && <><p>{plural(r.total, 'otázka', 'otázky', 'otázek')}</p><Scroll><table className="qs"><thead><tr><th>Otázka</th><th>Úspěšnost</th><th>Odpovědí</th><th>Nestihli</th><th>Čas</th><th>Co lidé volili</th></tr></thead><tbody>
        {r.rows.map((q) => <tr key={q.q + q.ans}><th>{q.q}<small>{q.cat ? `${q.cat}, ` : ''}{KIND[q.kind] ?? q.kind}, správně: {q.ans}</small></th><Rate r={q} /><td>{n(q.answered)}</td><td>{pct(q.seen - q.answered, q.seen)}</td><td>{sec(q)}</td><td>{Object.entries(JSON.parse(q.picks) as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([k, v]) => <span key={k} className={k === q.ans ? 'good' : ''}>{k} {v}×</span>)}</td></tr>)}
      </tbody></table></Scroll>
      {r.total > 40 && <div className="pager"><button disabled={!f.offset} onClick={() => setF({ ...f, offset: f.offset - 40 })}>Předchozí</button><span>{f.offset + 1} až {Math.min(r.total, f.offset + 40)}</span><button disabled={f.offset + 40 >= r.total} onClick={() => setF({ ...f, offset: f.offset + 40 })}>Další</button></div>}</>}
    </section>
  );
}

function Games({ games, total }: { games: GRow[]; total: number }) {
  return <section><h2>Jednotlivé hry</h2>{total > games.length && <p>Posledních {games.length} z {n(total)}.</p>}
    <ul className="games">{games.map((g) => {
      const chief = g.players.find((p) => p.chief), own = ROUNDS.filter((r) => r.id in g.counts && g.counts[r.id] !== DEFAULT_COUNTS[r.id]);
      return <li key={g.id}><details><summary><b>{new Date(g.at).toLocaleString('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' })}</b><span>{g.players.map((p) => p.name || 'bez jména').join(', ')}</span><small>{g.finished ? `${n(g.ms / 60000)} min` : `nedohráno: ${roundName(g.step)}`}</small></summary>
        <Scroll><table><thead><tr><th>Hráč</th><th>Místo</th><th>Body</th><th>Správně</th><th>Čas na odpověď</th></tr></thead><tbody>{g.players.map((p, i) => <tr key={i}><th>{p.name || 'bez jména'}{p.far && !g.notv ? <small>na dálku</small> : null}</th><td>{p.place}.</td><td>{n(p.score)}</td><td>{p.correct} z {p.answered}</td><td>{p.answered ? `${n(p.ms / p.answered / 1000, 1)} s` : '–'}</td></tr>)}</tbody></table></Scroll>
        <p>{g.notv ? 'Hra bez televize.' : 'Hra na televizi.'} {g.bots.length ? `Boti: ${g.bots.map(levelName).join(', ')}.` : 'Bez botů.'} Řeč přeskočena {g.skips}×.</p>
        <p>Hru vedl hráč <b>{chief?.name || 'bez jména'}</b>. {own.length || (g.counts.total ?? DEFAULT_COUNTS.total) !== DEFAULT_COUNTS.total ? 'Nastavení (tučně změněné):' : 'Výchozí nastavení:'}</p>
        <ul className="counts">{g.counts.total !== undefined && <li className={g.counts.total !== DEFAULT_COUNTS.total ? 'own' : ''}>Kol ve hře <b>{g.counts.total}</b></li>}{ROUNDS.filter((r) => r.id in g.counts).map((r) => <li key={r.id} className={own.includes(r) ? 'own' : ''}>{r.name} <b>{g.counts[r.id]}</b></li>)}</ul>
      </details></li>;
    })}</ul></section>;
}
