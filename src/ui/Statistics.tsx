// Soukromá stránka /statistiky. Bez hesla správce server nic nevydá.
import { useEffect, useState, type ReactNode } from 'react';
import { cleanCounts, DEFAULT_COUNTS, ROUNDS, roundsIn, type Counts } from '../game/rounds.ts';
import { ASPECTS } from '../game/stats.ts';
import { LEVELS } from '../game/bots.ts';
import { isMail, MAIL_FROM, type IdeaRow } from '../game/idea.ts';
import { loadBank, type Level } from '../game/bank.ts';
import { plural } from '../game/lines.ts';
import { LiveGames, Online } from './Watch.tsx';
import { EmotionTest, Prerecord, VoiceTest, VoiceUse } from './Prerecord.tsx';

interface Sum { seen: number; answered: number; points: number; ms: number }
interface QRow extends Sum { kind: string; cat: string; q: string; ans: string; shown: number; picks: string; /** 0 dospělí, 13 nebo 9 dětská hra. */ age: number }
interface PRow { name: string; score: number; place: number; answered: number; correct: number; ms: number; chief: number; far: number }
interface GRow { no?: number; /** Právě se hraje. */ live?: boolean; voices?: { voice: string; n: number; say: string[] }[]; id: string; at: number; ms: number; notv: number; counts: Counts; step: string; finished: number; skips: number; bots: string[]; people: number; players: PRow[] }
interface Tally { n: number }
interface Ratings { stars: (Tally & { stars: number })[]; good: (Tally & { i: number })[]; bad: (Tally & { i: number })[]; best: (Tally & { id: string })[]; worst: (Tally & { id: string })[]; notes: { at: number; stars: number; note: string; notv: number; people: number }[] }
interface FRow { id: string; cat: string; q: string; ans: string; opts: string; why: string; who?: string; n: number; at: number; answered: number | null; points: number | null }
interface Visit { day: string; page: string; src: string; phone: number; n: number; at: number }
interface Data {
  /** Kolik her právě běží. */ live?: number;
  total: { games: number; finished: number; seats: number; notv: number; skips: number; ms: number; vsbots: number; botwins: number };
  people: { people: number; back: number }; scores: { avg: number; max: number };
  visits?: Visit[]; ratings: Ratings; flags: FRow[]; ideas?: IdeaRow[]; starts: number[]; left: { step: string; n: number }[]; /** Kolikáté kolo to bylo. */ leftAt?: { step: string; no: number; counts: Counts; n: number }[]; settings: { counts: string; n: number }[];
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
      <button type="button" className="btn ghost" onClick={() => location.assign('/')}>Hlavní stránka</button>
    </form></div>
  );
  return <Report d={data} pass={pass} busy={busy} reload={() => void load()} leave={() => { kept.set(''); setPass(''); setData(null); }} />;
}

const TABS = [['prehled', 'Přehled'], ['hry', 'Hry'], ['kola', 'Kola'], ['otazky', 'Otázky'], ['ohlasy', 'Ohlasy'], ['hlas', 'Hlas']] as const;
type Tab = (typeof TABS)[number][0];

function Report({ d, pass, busy, reload, leave }: { d: Data; pass: string; busy: boolean; reload: () => void; leave: () => void }) {
  const [tab, setTab] = useState<Tab>(() => TABS.find(([k]) => `#${k}` === location.hash)?.[0] ?? 'prehled');
  const [flags, setFlags] = useState(d.flags);
  const [ideas, setIdeas] = useState(d.ideas ?? []);
  useEffect(() => { setFlags(d.flags); setIdeas(d.ideas ?? []); }, [d]);
  const fresh = ideas.filter((x) => !x.sent).length, waits = flags.length + fresh;
  const go = (t: Tab) => { setTab(t); history.replaceState(null, '', `#${t}`); document.querySelector('.st')?.parentElement?.scrollTo(0, 0); window.scrollTo(0, 0); };
  const none = !d.total.games && tab !== 'hry' && tab !== 'ohlasy' && tab !== 'hlas';
  return (
    <div className="st"><div className="st-in">
      <header><h1>Statistiky</h1><button onClick={() => location.assign('/')}>Hlavní stránka</button><button onClick={reload} disabled={busy}>{busy ? 'Načítám…' : 'Obnovit'}</button><button onClick={leave}>Odhlásit</button></header>
      <nav className="tabs" aria-label="Části statistik">{TABS.map(([k, t]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>{t}{k === 'ohlasy' && waits > 0 && <b aria-label={`${waits} čeká na vyřízení`}>{waits}</b>}</button>)}</nav>
      {tab === 'prehled' && <Online ask={(body) => ask(pass, body)} />}
      {none ? <>{tab === 'prehled' && <Visits list={d.visits ?? []} starts={d.starts} />}<p>Zatím tu nic není. První čísla se objeví po dohraném kole.</p></>
        : tab === 'prehled' ? <Overview d={d} ideas={fresh} flags={flags.length} go={go} pass={pass} reload={reload} />
        : tab === 'hry' ? <><LiveGames ask={(body) => ask(pass, body)} /><section><h2>Odehrané hry</h2>{d.games.length ? <Games games={d.games} total={d.total.games} /> : <p>Zatím žádné.</p>}</section></>
        : tab === 'kola' ? <Rounds d={d} />
        : tab === 'otazky' ? <Questions pass={pass} cats={d.topics.map((x) => x.cat)} />
        : tab === 'ohlasy' ? <><Ideas list={ideas} pass={pass} onDone={(id) => setIdeas((l) => l.filter((x) => x.id !== id))} onMark={(id, yes) => setIdeas((l) => l.map((x) => (x.id === id ? { ...x, yes, sent: yes === null ? null : Date.now() } : x)))} /><Flags list={flags} pass={pass} onSolved={(id) => setFlags((f) => f.filter((x) => x.id !== id))} /><Voices r={d.ratings} /></>
        : <><VoiceUse pass={pass} /><EmotionTest pass={pass} /><VoiceTest pass={pass} /><Prerecord pass={pass} /></>}
    </div></div>
  );
}

// ---------- společné kousky ----------
const Tile = ({ name, value, note }: { name: string; value: string; note: string }) => <div><dt>{name}</dt><dd>{value}<small>{note}</small></dd></div>;
/** Řádek s ukazatelem: jméno a hlavní číslo hned, zbytek po klepnutí. */
function Row({ name, value, part, note, children }: { name: ReactNode; value: string; part?: number; note?: ReactNode; children?: ReactNode }) {
  const top = <><span className="rn">{name}{note && <small>{note}</small>}</span><b>{value}</b>{part !== undefined && <span className="bar"><i style={{ width: `${Math.max(0, Math.min(1, part)) * 100}%` }} /></span>}</>;
  return <li>{children ? <details><summary>{top}</summary><div className="more">{children}</div></details> : <div className="plain">{top}</div>}</li>;
}
const Facts = ({ list }: { list: [string, ReactNode][] }) => <dl className="facts">{list.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
function Pick<T extends string>({ list, value, onPick }: { list: readonly (readonly [T, string])[]; value: T; onPick: (v: T) => void }) {
  return <div className="seg">{list.map(([k, t]) => <button key={k} aria-pressed={value === k} onClick={() => onPick(k)}>{t}</button>)}</div>;
}
/** Dlouhý seznam po částech. */
function useMore(total: number, step: number) {
  const [n, setN] = useState(step);
  return { n, more: total > n ? <button className="morebtn" onClick={() => setN(n + step * 2)}>Zobrazit další ({total - n})</button> : null };
}

// ---------- přehled ----------
function Overview({ d, ideas, flags, go, pass, reload }: { d: Data; ideas: number; flags: number; go: (t: Tab) => void; pass: string; reload: () => void }) {
  const t = d.total;
  const reset = async () => { if (confirm('Opravdu smazat všechny statistiky? Nápady na otázky zůstanou, ostatní nejde vrátit.')) { await ask(pass, { action: 'reset' }).catch((e: Error) => alert(e.message)); reload(); } };
  const plain = d.rounds.filter((r) => r.kind !== 'guess' && r.kind !== 'order');
  const all = plain.reduce((s, r) => ({ seen: s.seen + r.seen, answered: s.answered + r.answered, points: s.points + r.points, ms: s.ms + r.ms }), { seen: 0, answered: 0, points: 0, ms: 0 });
  const sorted = plain.filter((r) => r.answered >= 10).sort((a, b) => a.points / a.answered - b.points / b.answered), hard = sorted[0], easy = sorted.at(-1);
  const loved = d.votes.filter((v) => v.offered >= 3).sort((a, b) => b.won / b.offered - a.won / a.offered)[0];
  const stars = d.ratings.stars.reduce((s, x) => s + x.n, 0), avg = stars ? d.ratings.stars.reduce((s, x) => s + x.n * x.stars, 0) / stars : 0;
  const news: [Tab, string, string][] = [];
  if (ideas) news.push(['ohlasy', 'Nápady na otázky', plural(ideas, 'nápad', 'nápady', 'nápadů')]);
  if (flags) news.push(['ohlasy', 'Nahlášené chyby', plural(flags, 'otázka', 'otázky', 'otázek')]);
  if (stars) news.push(['ohlasy', 'Hodnocení od hráčů', `${n(avg, 1)} z 5`]);
  if (hard && easy && hard !== easy) news.push(['kola', 'Nejtěžší kolo', `${roundName(hard.kind)}, ${pct(hard.points, hard.answered)}`], ['kola', 'Nejlehčí kolo', `${roundName(easy.kind)}, ${pct(easy.points, easy.answered)}`]);
  if (loved) news.push(['kola', 'Nejoblíbenější téma', loved.cat]);
  if (d.games[0]) news.push(['hry', 'Poslední hra', new Date(d.games[0].at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' })]);
  return <>
    <dl className="tiles">
      <Tile name="Her" value={n(t.games)} note={`${pct(t.finished, t.games - (d.live ?? 0))} dohraných`} />
      <Tile name="Různých hráčů" value={n(d.people.people)} note={`${n(d.people.back)} se vrátilo`} />
      <Tile name="Správně" value={pct(all.points, all.answered)} note={`odpověď za ${sec(all)}`} />
      <Tile name="Délka hry" value={t.finished ? `${n(t.ms / 60000)} min` : '–'} note={`${n(t.skips / t.games, 1)}× přeskočená řeč`} />
      <Tile name="Lidí na hru" value={n(t.seats / t.games, 1)} note={`${pct(t.notv, t.games)} her bez televize`} />
      <Tile name="Průměr bodů" value={n(d.scores.avg)} note={`rekord ${n(d.scores.max)}`} />
      <Tile name="Proti botům" value={n(t.vsbots)} note={t.vsbots ? `bot vyhrál ${pct(t.botwins, t.vsbots)}` : 'dohraných her'} />
    </dl>
    {news.length > 0 && <ul className="news">{news.map(([k, name, v]) => <li key={name}><button onClick={() => go(k)}><span>{name}</span><b>{v}</b></button></li>)}</ul>}
    <Visits list={d.visits ?? []} starts={d.starts} />
    <Days starts={d.starts} />
    <footer><p>Počítají se jen lidé. Přezdívky se po 90 dnech smažou, výsledky zůstanou. Různí hráči se počítají podle zařízení.</p><button onClick={() => void reset()}>Smazat všechny statistiky</button></footer>
  </>;
}

const SRC: Record<string, string> = { reklama: 'Reklama', facebook: 'Facebook', instagram: 'Instagram', vyhledavac: 'Vyhledávač', odjinud: 'Jiný web', primo: 'Přímo nebo neznámé' };
/** Návštěvy webu. Hráči, kteří se připojili mobilem přes kód, jsou zvlášť, web nehledali. */
function Visits({ list, starts }: { list: Visit[]; starts: number[] }) {
  const web = list.filter((v) => v.page !== 'mobil'), sum = (l: Visit[]) => l.reduce((s, v) => s + v.n, 0);
  const key = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`, now = new Date();
  const days = Array.from({ length: 30 }, (_, i) => { const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29 + i); return { x, n: sum(web.filter((v) => v.day === key(x))) }; });
  const total = sum(web), top = Math.max(1, ...days.map((x) => x.n)), since = Math.min(...list.map((v) => v.at)), games = starts.filter((s) => s >= since).length;
  const by = Object.keys(SRC).map((k) => ({ k, n: sum(web.filter((v) => v.src === k)) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  return (
    <section><h2>Návštěvy webu</h2>
      {!list.length ? <p>Počítají se od teď, první se ukáže s příštím návštěvníkem.</p> : <>
        <Facts list={[['Dnes', n(days[29]!.n)], ['Za 7 dní', n(days.slice(-7).reduce((s, x) => s + x.n, 0))], ['Celkem', n(total)], ['Z mobilu', pct(sum(web.filter((v) => v.phone)), total)], ['Začatých her za stejnou dobu', n(games)], ['Připojení mobilem do hry', n(sum(list.filter((v) => v.page === 'mobil')))]]} />
        <div className="days">{days.map(({ x, n: c }) => <div key={+x} title={`${x.toLocaleDateString('cs-CZ')}: ${plural(c, 'návštěva', 'návštěvy', 'návštěv')}`}><b>{c || ''}</b><i style={{ height: `${(c / top) * 100}%` }} /></div>)}</div>
        <div className="days-x"><span>{days[0]!.x.toLocaleDateString('cs-CZ')}</span><span>dnes</span></div>
        {by.length > 0 && <><h3>Odkud přišli</h3><ul className="rows">{by.map((x) => <Row key={x.k} name={SRC[x.k]} value={n(x.n)} part={x.n / total} note={pct(x.n, total)} />)}</ul></>}
        <p>Počítá se od {new Date(since).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' })}. Obnovení stránky se nepočítá, opakovaný příchod stejného člověka ano. Patří sem i tvoje vlastní návštěvy.</p>
      </>}
    </section>
  );
}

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

// ---------- kola a témata ----------
function Rounds({ d }: { d: Data }) {
  const [view, setView] = useState<'kola' | 'konec' | 'temata' | 'pocty'>('kola');
  return <><Pick list={[['kola', 'Úspěšnost kol'], ['konec', 'Kdy odcházejí'], ['temata', 'Témata'], ['pocty', 'Nastavené počty']] as const} value={view} onPick={setView} />{view === 'kola' ? <RoundList d={d} /> : view === 'konec' ? <Leaving d={d} /> : view === 'temata' ? <Topics d={d} /> : <Settings d={d} />}</>;
}
/** Kolikáté kolo z kolika. Po návratu do přerušené hry se kolo hlásí znovu, víc než poslední to ale být nemůže. */
const place = (no: number, c: Counts) => { const all = Math.max(1, roundsIn(cleanCounts(c))); return [Math.max(1, Math.min(all, no)), all] as const; };
/** Po kolika kolech lidé odcházejí. */
function Leaving({ d }: { d: Data }) {
  const by = new Map<number, Map<string, number>>(), sizes = new Map<number, number>();
  for (const l of d.leftAt ?? []) { const [at, all] = place(l.no, l.counts), m = by.get(at) ?? new Map<string, number>(); m.set(l.step, (m.get(l.step) ?? 0) + l.n); by.set(at, m); sizes.set(all, (sizes.get(all) ?? 0) + l.n); }
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0), total = [...by.values()].reduce((a, m) => a + sum(m), 0);
  if (!total) return <p>Zatím se všechny hry dohrály.</p>;
  const last = Math.max(...by.keys()), top = Math.max(...[...by.values()].map(sum)), usual = [...sizes].sort((a, b) => b[1] - a[1])[0]!;
  return <><p>Nedohraných her je {n(total)} z {n(d.total.games - (d.live ?? 0))}. Nejčastěji měly {plural(usual[0], 'kolo', 'kola', 'kol')} ({pct(usual[1], total)} z nich).</p>
    <ul className="rows">{Array.from({ length: last }, (_, i) => i + 1).map((k) => { const m = by.get(k) ?? new Map<string, number>(), x = sum(m); return <Row key={k} name={`${k}. kolo`} note={[...m].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s, c]) => `${roundName(s)} ${c}×`).join(', ') || 'nikdo'} value={`${n(x)}`} part={x / top} />; })}</ul>
    <p>Číslo je počet her, které v tomhle kole skončily. Hra, která právě běží, se nepočítá.</p></>;
}
function RoundList({ d }: { d: Data }) {
  return <><ul className="rows">{ROUNDS.map((r) => {
    const x = d.rounds.find((y) => y.kind === r.id), left = d.left.find((l) => l.step === r.id)?.n ?? 0;
    if (!x) return <Row key={r.id} name={r.name} value="–" note="ještě se nehrálo" />;
    const at = new Map<string, number>();
    for (const l of (d.leftAt ?? []).filter((y) => y.step === r.id)) { const k = place(l.no, l.counts).join('. z '); at.set(k, (at.get(k) ?? 0) + l.n); }
    const when = [...at].sort((a, b) => b[1] - a[1] || parseInt(a[0]) - parseInt(b[0])), more = when.length - 4;
    return <Row key={r.id} name={r.name} value={pct(x.points, x.answered)} part={x.answered ? x.points / x.answered : 0}><Facts list={[['Odpovědí', n(x.answered)], ['Nestihli', pct(x.seen - x.answered, x.seen)], ['Průměrný čas', sec(x)], ['Tady skončilo her', n(left)], ...(when.length ? [['Bylo to kolo', `${when.slice(0, 4).map(([k, c]) => `${k} (${c}×)`).join(', ')}${more > 0 ? ` a ${more} další` : ''}`] as [string, ReactNode]] : [])]} /></Row>;
  })}</ul><p>U kola Tipni číslo je úspěšnost blízkost tipu, u Seřaď to podíl položek na správném místě. Hra, která právě běží, se mezi nedohrané nepočítá.</p></>;
}
function Topics({ d }: { d: Data }) {
  const [by, setBy] = useState<'most' | 'hard' | 'easy' | 'loved'>('most');
  const rate = (t: Sum) => (t.answered ? t.points / t.answered : 0);
  const rows = d.topics.map((t) => ({ ...t, v: d.votes.find((v) => v.cat === t.cat) })), want = (t: (typeof rows)[number]) => (t.v ? t.v.won / t.v.offered : -1);
  if (by === 'hard') rows.sort((a, b) => rate(a) - rate(b)); if (by === 'easy') rows.sort((a, b) => rate(b) - rate(a)); if (by === 'loved') rows.sort((a, b) => want(b) - want(a) || (b.v?.won ?? 0) - (a.v?.won ?? 0));
  const m = useMore(rows.length, 12);
  return <><label className="one">Seřadit<select value={by} onChange={(e) => setBy(e.target.value as typeof by)}><option value="most">nejhranější</option><option value="loved">nejčastěji vybraná</option><option value="hard">nejtěžší</option><option value="easy">nejlehčí</option></select></label>
    <ul className="rows">{rows.slice(0, m.n).map((t) => <Row key={t.cat} name={t.cat} value={pct(t.points, t.answered)} part={rate(t)} note={t.v && by === 'loved' ? `vybráno ${t.v.won} z ${t.v.offered}` : undefined}><Facts list={[['Odpovědí', n(t.answered)], ['Průměrný čas', sec(t)], ['Zahraných otázek', n(t.qs)], ['Vybráno při hlasování', t.v ? `${t.v.won} z ${t.v.offered}` : '–']]} /></Row>)}</ul>{m.more}</>;
}
function Settings({ d }: { d: Data }) {
  const rows = d.settings.map((s) => ({ c: { ...DEFAULT_COUNTS, ...(JSON.parse(s.counts) as Partial<Counts>) }, n: s.n })).map((r) => ({ ...r, c: { ...r.c, boil: Math.min(1, r.c.boil), race: Math.min(1, r.c.race) } })), games = rows.reduce((s, r) => s + r.n, 0);
  const own = rows.filter((r) => ROUNDS.some((x) => r.c[x.id] !== DEFAULT_COUNTS[x.id]) || r.c.total !== DEFAULT_COUNTS.total).reduce((s, r) => s + r.n, 0);
  return <><p>Výchozí počty změnilo {pct(own, games)} her. V jedné hře je průměrně {n(rows.reduce((s, x) => s + x.c.total * x.n, 0) / games, 1)} kol. Kdo má co nastavené, je u jednotlivých her.</p><ul className="rows">{ROUNDS.map((r) => {
    const by = new Map<number, number>(); for (const x of rows) by.set(x.c[r.id], (by.get(x.c[r.id]) ?? 0) + x.n);
    const often = [...by].sort((a, b) => b[1] - a[1])[0]![0], off = by.get(0) ?? 0;
    return <Row key={r.id} name={r.name} note={off ? `vypnuto v ${pct(off, games)} her` : undefined} value={`${n(rows.reduce((s, x) => s + x.c[r.id] * x.n, 0) / games, 1)}`}><Facts list={[['Průměrně otázek', n(rows.reduce((s, x) => s + x.c[r.id] * x.n, 0) / games, 1)], ['Nejčastěji', often], ['Výchozí', r.count], ['Vypnuto', pct(off, games)]]} /></Row>;
  })}</ul></>;
}

// ---------- otázky ----------
const HARD: Record<Level, string> = { 1: 'lehká', 2: 'střední', 3: 'těžká' }, ENOUGH = 8;
/** Obtížnost podle skutečných odpovědí; dokud jich není dost, neříká nic. */
const real = (q: Sum): Level | null => (q.answered < ENOUGH ? null : q.points / q.answered >= 0.7 ? 1 : q.points / q.answered >= 0.45 ? 2 : 3);
function useLevels() {
  const [map, setMap] = useState<Map<string, Level> | null>(null);
  useEffect(() => { let on = true; void loadBank().then((b) => { if (!on) return;
    const m = new Map<string, Level>();
    for (const [age, d] of [[0, b], [13, b.kids?.[13]], [9, b.kids?.[9]]] as const) for (const x of d?.q ?? []) m.set(`${age}|${x[2]}|${x[3]}`, x[7] ?? 2);
    for (const x of b.looks ?? []) for (const age of x.ages) m.set(`${age}|${x.q}|${x.a}`, x.lvs?.[age] ?? x.lv);
    setMap(m); }); return () => { on = false; }; }, []);
  return (q: QRow): Level | null => (q.kind === 'quiz' ? map?.get(`${q.age}|${q.q}|${q.ans}`) ?? null : null);
}
function Questions({ pass, cats }: { pass: string; cats: string[] }) {
  const [view, setView] = useState<'seznam' | 'obtiznost'>('seznam');
  return <><Pick list={[['seznam', 'Všechny otázky'], ['obtiznost', 'Sedí obtížnost?']] as const} value={view} onPick={setView} />{view === 'seznam' ? <QuestionList pass={pass} cats={cats} /> : <Fit pass={pass} />}</>;
}
const WHO = { 0: 'dospělí', 13: 'děti 10–13', 9: 'děti 6–9' } as Record<number, string>;
/** Porovná odhadnutou obtížnost s tím, jak lidé doopravdy odpovídají. */
function Fit({ pass }: { pass: string }) {
  const [rows, setRows] = useState<QRow[] | null>(null), [err, setErr] = useState('');
  const levelOf = useLevels(), [age, setAge] = useState<'0' | '13' | '9'>('0');
  useEffect(() => { let on = true; ask<{ rows: QRow[] }>(pass, { action: 'export' }).then((x) => { if (on) setRows(x.rows); }, (e: Error) => { if (on) setErr(e.message); }); return () => { on = false; }; }, []);
  const known = (rows ?? []).filter((q) => q.age === +age).flatMap((q) => { const l = levelOf(q); return l ? [{ ...q, l }] : []; });
  const off = known.filter((q) => { const x = real(q); return x && x !== q.l; }).sort((a, b) => Math.abs(real(b)! - b.l) - Math.abs(real(a)! - a.l) || b.answered - a.answered);
  const m = useMore(off.length, 20);
  if (err) return <p className="err" role="alert">{err}</p>;
  if (!rows) return <p>Načítám…</p>;
  return <>
    <Pick list={[['0', 'Dospělí'], ['13', 'Děti 10–13'], ['9', 'Děti 6–9']] as const} value={age} onPick={setAge} />
    <ul className="rows">{([1, 2, 3] as const).map((l) => {
      const x = known.filter((q) => q.l === l), a = x.reduce((s, q) => s + q.answered, 0), p = x.reduce((s, q) => s + q.points, 0);
      return <Row key={l} name={{ 1: 'Lehké', 2: 'Střední', 3: 'Těžké' }[l]} note={`${plural(x.length, 'zahraná otázka', 'zahrané otázky', 'zahraných otázek')}, mělo by být ${{ 1: '70 % a víc', 2: '45 až 70 %', 3: 'pod 45 %' }[l]}`} value={pct(p, a)} part={a ? p / a : 0} />;
    })}</ul>
    <section><h2>Otázky, u kterých odhad nesedí</h2>
    {off.length ? <><ul className="rows qs">{off.slice(0, m.n).map((q) => <Row key={q.age + q.q + q.ans} name={q.q} note={`zařazená jako ${HARD[q.l]}, podle hráčů ${HARD[real(q)!]} (${plural(q.answered, 'odpověď', 'odpovědi', 'odpovědí')})`} value={pct(q.points, q.answered)} part={q.points / q.answered}><p>Správně: <b className="good">{q.ans}</b></p></Row>)}</ul>{m.more}</> : <p>Zatím žádné. Otázka se sem dostane, až na ni odpoví aspoň {ENOUGH} lidí.</p>}</section>
  </>;
}
const SORTS = [['hard', 'nejtěžší'], ['easy', 'nejlehčí'], ['most', 'nejčastější'], ['slow', 'nejpomalejší'], ['skip', 'nejvíc nestihnuté']] as const, PAGE = 20;
function QuestionList({ pass, cats }: { pass: string; cats: string[] }) {
  const levelOf = useLevels();
  const [f, setF] = useState({ sort: 'hard', kind: '', age: '', cat: '', text: '', min: 1, offset: 0 });
  const [r, setR] = useState<{ total: number; rows: QRow[] } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let on = true;
    const t = setTimeout(() => { ask<{ total: number; rows: QRow[] }>(pass, { action: 'questions', ...f }).then((x) => { if (on) { setR(x); setErr(''); } }, (e: Error) => { if (on) setErr(e.message); }); }, 250);
    return () => { on = false; clearTimeout(t); };
  }, [f]);
  const set = (p: Partial<typeof f>) => setF({ ...f, offset: 0, ...p });
  const turn = (by: number) => { setF({ ...f, offset: f.offset + by }); document.querySelector('.qtop')?.scrollIntoView(); };
  const save = async () => {
    try {
      const { rows } = await ask<{ rows: QRow[] }>(pass, { action: 'export' });
      // Apostrof před vzorcem, aby ho Excel nespustil.
      const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const lines = [['Druh', 'Pro koho', 'Téma', 'Otázka', 'Správně', 'Kolikrát padla', 'Vidělo lidí', 'Odpovědělo', 'Úspěšnost %', 'Průměrný čas s', 'Obtížnost', 'Podle hráčů', 'Odpovědi'], ...rows.map((q) => [KIND[q.kind] ?? q.kind, WHO[q.age] ?? '', q.cat, q.q, q.ans, q.shown, q.seen, q.answered, q.answered ? n((q.points / q.answered) * 100, 1) : '', q.answered ? n(q.ms / q.answered / 1000, 1) : '', levelOf(q) ? HARD[levelOf(q)!] : '', q.kind === 'quiz' && real(q) ? HARD[real(q)!] : '', Object.entries(JSON.parse(q.picks) as Record<string, number>).map(([k, v]) => `${k}: ${v}`).join(', ')])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(cell).join(';')).join('\r\n')], { type: 'text/csv' })); a.download = 'bzum-otazky.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { setErr((e as Error).message); }
  };
  const extra = [f.kind, f.age, f.cat, f.min !== 1].filter(Boolean).length;
  return <>
    <div className="filters qtop">
      <label>Hledat v otázce<input type="search" value={f.text} onChange={(e) => set({ text: e.target.value })} /></label>
      <label>Seřadit<select value={f.sort} onChange={(e) => set({ sort: e.target.value })}>{SORTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    </div>
    <details className="extra"><summary>Další filtry{extra ? ` (${extra})` : ''}</summary><div className="filters">
      <label>Pro koho<select value={f.age} onChange={(e) => set({ age: e.target.value })}><option value="">všichni</option>{[0, 13, 9].map((a) => <option key={a} value={a}>{WHO[a]}</option>)}</select></label>
      <label>Téma<select value={f.cat} onChange={(e) => set({ cat: e.target.value })}><option value="">všechna</option>{[...cats].sort((a, b) => a.localeCompare(b, 'cs')).map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>Druh<select value={f.kind} onChange={(e) => set({ kind: e.target.value })}><option value="">všechny</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Aspoň odpovědí<input type="number" min={0} value={f.min} onChange={(e) => set({ min: Math.max(0, +e.target.value) })} /></label>
      <button onClick={() => void save()}>Stáhnout vše (CSV)</button>
    </div></details>
    {err && <p className="err" role="alert">{err}</p>}
    {r && <><p>{plural(r.total, 'otázka', 'otázky', 'otázek')}. Klepnutím uvidíš, co lidé volili.</p><ul className="rows qs">{r.rows.map((q) => {
      const picks = Object.entries(JSON.parse(q.picks) as Record<string, number>).sort((a, b) => b[1] - a[1]), sum = picks.reduce((s, x) => s + x[1], 0);
      return <Row key={q.age + q.q + q.ans} name={q.q} note={`${plural(q.answered, 'odpověď', 'odpovědi', 'odpovědí')}${q.cat ? `, ${q.cat}` : ''}${q.age ? `, ${WHO[q.age]}` : ''}`} value={pct(q.points, q.answered)} part={q.answered ? q.points / q.answered : 0}>
        <p>Správně: <b className="good">{q.ans}</b></p>
        {picks.length > 0 && <ul className="picks">{picks.map(([k, v]) => <li key={k} className={k === q.ans ? 'good' : ''}><span>{k}</span><div><i style={{ width: `${(v / sum) * 100}%` }} /></div><b>{v}×</b></li>)}</ul>}
        <Facts list={[['Nestihli', pct(q.seen - q.answered, q.seen)], ['Průměrný čas', sec(q)], ['Padla', `${q.shown}×`], ['Druh', KIND[q.kind] ?? q.kind], ...(levelOf(q) ? [['Obtížnost', `${HARD[levelOf(q)!]}${real(q) && real(q) !== levelOf(q) ? `, podle hráčů ${HARD[real(q)!]}` : ''}`] as [string, string]] : [])]} />
      </Row>;
    })}</ul>
    {r.total > PAGE && <div className="pager"><button disabled={!f.offset} onClick={() => turn(-PAGE)}>Předchozí</button><span>{f.offset + 1} až {Math.min(r.total, f.offset + PAGE)}</span><button disabled={f.offset + PAGE >= r.total} onClick={() => turn(PAGE)}>Další</button></div>}</>}
  </>;
}

// ---------- hry ----------
const SPOKE: Record<string, string> = { prohlizec: 'hlas prohlížeče', mobil: 'hlas mobilu', ticho: 'jen text bez zvuku' };
/** az:cs-CZ-Grant:MAI-Voice-2.1 je pro čtenáře Grant. */
function voiceName(id: string): string {
  if (SPOKE[id]) return SPOKE[id];
  if (id.startsWith('gm:')) return `${id.slice(3)} (Gemini)`;
  if (id.startsWith('el:')) return 'ElevenLabs';
  const name = id.split('-').slice(2).join('-').replace(/:.*/, '').replace('Neural', '').replace('Antonin', 'Antonín');
  return id.includes('Dragon') ? `${name} HD` : name || id;
}
/** Kdo ve hře mluvil a které věty neřekl zvolený moderátor. */
function Spoke({ list }: { list: NonNullable<GRow['voices']> }) {
  const other = list.filter((v) => v.say.length);
  if (!other.length) return null;
  return <div className="spoke"><p>Věty, které neřekl zvolený moderátor:</p>{other.map((v) => <details key={v.voice}><summary>{voiceName(v.voice)}</summary><ul>{v.say.map((t) => <li key={t}>{t}</li>)}</ul></details>)}</div>;
}
function Games({ games, total }: { games: GRow[]; total: number }) {
  const m = useMore(games.length, 15);
  return <>{total > games.length && <p>Posledních {games.length} her z {n(total)}.</p>}
    <ul className="rows games">{games.slice(0, m.n).map((g) => {
      const chief = g.players.find((p) => p.chief), own = ROUNDS.filter((r) => r.id in g.counts && (r.endless ? !g.counts[r.id] : g.counts[r.id] !== DEFAULT_COUNTS[r.id])), all = g.counts.total !== undefined && g.counts.total !== DEFAULT_COUNTS.total;
      return <Row key={g.id} name={new Date(g.at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })} note={g.players.map((p) => p.name || 'bez jména').join(', ')} value={g.finished ? `${n(g.ms / 60000)} min` : g.live ? 'právě probíhá' : 'nedohráno'}>
        <ol className="res">{g.players.map((p, i) => <li key={i}><b>{p.place}.</b><span>{p.name || 'bez jména'}<small>{p.correct} z {p.answered} správně{p.answered ? `, ${n(p.ms / p.answered / 1000, 1)} s na odpověď` : ''}{p.far && !g.notv ? ', na dálku' : ''}</small></span><strong>{n(p.score)}</strong></li>)}</ol>
        <Facts list={[['Kde', g.notv ? 'bez televize' : 'na televizi'], ['Hru vedl', chief?.name || 'bez jména'], ['Boti', g.bots.length ? g.bots.map(levelName).join(', ') : 'žádní'], ['Přeskočená řeč', `${g.skips}×`], ['Mluvil', g.voices?.length ? g.voices.map((v) => `${voiceName(v.voice)} ${plural(v.n, 'věta', 'věty', 'vět')}`).join(', ') : 'nezaznamenáno'], ...(g.finished ? [] : [[g.live ? 'Právě se hraje' : 'Skončilo v kole', g.no ? `${roundName(g.step)}, ${place(g.no, g.counts).join('. z ')}` : roundName(g.step)] as [string, ReactNode]])]} />
        <Spoke list={g.voices ?? []} />
        <p>{g.counts.age ? <b>Dětská hra, {g.counts.age === 13 ? '10 až 13' : '6 až 9'} let. </b> : null}{own.length || all ? <>Změněné nastavení: {[...(all ? [`kol ve hře ${g.counts.total}`] : []), ...own.map((r) => `${r.name} ${g.counts[r.id]}`)].join(', ')}.</> : 'Hrálo se s výchozím nastavením kol.'}</p>
      </Row>;
    })}</ul>{m.more}</>;
}

// ---------- ohlasy ----------
/** Nápady na otázky z hlavní stránky. Odpověď se píše z vlastního e-mailu nebo telefonu, text je předepsaný. */
/** Nápady, které čekají na odpověď, a pod nimi sbalený archiv vyřízených. */
function Ideas({ list, pass, onDone, onMark }: { list: IdeaRow[]; pass: string; onDone: (id: string) => void; onMark: (id: string, yes: number | null) => void }) {
  const wait = list.filter((x) => !x.sent), old = list.filter((x) => x.sent).sort((a, b) => b.sent! - a.sent!), m = useMore(wait.length, 8), more = useMore(old.length, 8), [copied, setCopied] = useState('');
  const done = async (x: IdeaRow) => { if (!confirm('Smazat nápad i s přílohou a kontaktem? Nejde to vrátit.')) return; try { await ask(pass, { action: 'ideadone', text: x.id }); onDone(x.id); } catch (e) { alert((e as Error).message); } };
  const [open, setOpen] = useState<{ id: string; yes: Verdict } | null>(null);
  const mark = async (x: IdeaRow, close: boolean) => { try { await ask(pass, { action: close ? 'ideaclose' : 'ideaopen', text: x.id }); onMark(x.id, close ? 3 : null); } catch (e) { alert((e as Error).message); } };
  const copy = (x: IdeaRow) => void navigator.clipboard?.writeText([x.q, `Správně: ${x.ans}`, `Špatně: ${(JSON.parse(x.wrong) as string[]).join(', ') || 'neuvedeno'}`, `Pro koho: ${x.who}`, ...(x.note ? [`Poznámka: ${x.note}`] : []), ...(x.type ? ['Má přílohu.'] : [])].join('\n')).then(() => { setCopied(x.id); setTimeout(() => setCopied(''), 2000); });
  const row = (x: IdeaRow) => { const wrong = JSON.parse(x.wrong) as string[]; return (
    <li key={x.id}><b>{x.q}</b><p>Správně: {x.ans}.{wrong.length ? ` Špatně: ${wrong.join(', ')}.` : ''}</p><p className="fine">{new Date(x.at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' })}, {x.who}{x.note ? `. ${x.note}` : ''}</p>
      {x.type && <Attachment x={x} pass={pass} />}
      <p>{x.contact ? <>Kontakt: {x.contact}</> : 'Bez kontaktu.'}</p>
      {x.sent ? <p className="good">{x.yes === 3 ? 'Vyřízeno bez odpovědi' : 'Odpovězeno'} {new Date(x.sent).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' })}{x.yes === 3 ? '' : `: ${['otázku jsme nepřidali', 'otázka je přidaná', 'takovou už máme'][x.yes ?? 0]}`}.</p> : null}
      {open?.id === x.id && <Reply key={String(open.yes)} x={x} yes={open.yes} pass={pass} onSent={() => { const yes = open.yes; setOpen(null); onMark(x.id, yes); }} onClose={() => setOpen(null)} />}
      <div className="acts">{x.contact && !x.sent && open?.id !== x.id && <><button onClick={() => setOpen({ id: x.id, yes: 1 })}>Napsat, že je přidaná</button><button onClick={() => setOpen({ id: x.id, yes: 2 })}>Napsat, že ji už máme</button><button onClick={() => setOpen({ id: x.id, yes: 0 })}>Napsat, že ne</button></>}{!x.sent && <button onClick={() => void mark(x, true)}>Vyřídit bez odpovědi</button>}{x.sent && <button onClick={() => void mark(x, false)}>Vrátit mezi nové</button>}<button onClick={() => copy(x)}>{copied === x.id ? 'Zkopírováno' : 'Kopírovat'}</button><button onClick={() => void done(x)}>Smazat</button></div></li>); };
  return <section className="ideas"><h2>Nápady na otázky</h2>{!wait.length && <p>{list.length ? 'Všechny nápady jsou vyřízené.' : 'Zatím žádné. Posílají se tlačítkem na hlavní stránce.'}</p>}<ul>{wait.slice(0, m.n).map(row)}</ul>{m.more}
    {old.length > 0 && <details className="extra"><summary>Archiv vyřízených ({old.length})</summary><ul>{old.slice(0, more.n).map(row)}</ul>{more.more}</details>}</section>;
}
/** 1 přidaná, 0 nepřidaná, 2 už ji máme. */
type Verdict = 0 | 1 | 2;
const VERDICT = ['Tentokrát jsme ji do hry nepřidali, ale budeme rádi za další nápady.', 'Otázku jsme přidali do hry. Můžeš na ni narazit na hrajbzum.cz.', 'Takovou otázku už ve hře máme, takže jsi na dobré stopě. Budeme rádi za další nápady.'];
/** Odpověď autorovi nápadu. E-mail odejde z adresy hry, na telefonní číslo se otevře SMS. */
function Reply({ x, yes, pass, onSent, onClose }: { x: IdeaRow; yes: Verdict; pass: string; onSent: () => void; onClose: () => void }) {
  const [text, setText] = useState(`Ahoj,\n\ndíky za nápad na otázku do hry Bzum!\n„${x.q}“\n\n${VERDICT[yes]}\n\nBzum!\nhrajbzum.cz`);
  const [state, setState] = useState<'' | 'posilam' | 'hotovo'>(''), [err, setErr] = useState(''), mail = isMail(x.contact);
  const send = async () => {
    setState('posilam'); setErr('');
    try { await ask(pass, { action: 'reply', text: x.id, kind: ['ne', 'ano', 'mame'][yes], note: text }); setState('hotovo'); setTimeout(onSent, 1500); } catch (e) { setErr((e as Error).message); setState(''); }
  };
  if (state === 'hotovo') return <p className="good" role="status">E-mail je odeslaný.</p>;
  return <div className="reply"><label>{mail ? <>E-mail z {MAIL_FROM} pro {x.contact}</> : <>SMS pro {x.contact}</>}<textarea rows={9} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /></label>
    {err && <p className="err" role="alert">{err}</p>}
    <div className="acts">{mail ? <button disabled={!!state} onClick={() => void send()}>{state ? 'Odesílám…' : 'Odeslat'}</button> : <a href={`sms:${x.contact.replace(/[^\d+]/g, '')}?&body=${encodeURIComponent(text)}`}>Otevřít SMS</a>}<button onClick={onClose}>Zrušit</button></div></div>;
}
function Attachment({ x, pass }: { x: IdeaRow; pass: string }) {
  const [src, setSrc] = useState(''), [err, setErr] = useState(''), kind = x.type.split('/')[0]!, name = { image: 'fotku', audio: 'zvuk', video: 'video' }[kind] ?? 'přílohu';
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  const load = async () => {
    const r = await fetch('/api/statistiky', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pass, action: 'ideafile', text: x.id }) }).catch(() => null);
    if (!r?.ok) return setErr('Přílohu se nepodařilo načíst.');
    setSrc(URL.createObjectURL(await r.blob()));
  };
  if (!src) return <p><button className="morebtn" onClick={() => void load()}>Zobrazit {name} ({n(Math.max(0.1, x.size / 1048576), 1)} MB)</button>{err && ` ${err}`}</p>;
  return <div className="att">{kind === 'image' ? <img src={src} alt="Příloha k nápadu" /> : kind === 'audio' ? <audio src={src} controls /> : <video src={src} controls playsInline />}<a href={src} download={`napad-${x.id.slice(0, 6)}.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'video/mp4': 'mp4', 'video/webm': 'webm' }[x.type] ?? 'bin'}`}>Stáhnout</a></div>;
}
/** Kdo chybu nahlásil. U hlášení z doby, kdy se jméno neukládalo, zůstává jen datum. */
function senders(f: FRow) {
  const when = (at: number) => new Date(at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }), who = JSON.parse(f.who ?? '[]') as { name: string; why: string; at: number }[];
  if (!who.length) return `Hráč neznámý, ${when(f.at)}`;
  return <>Nahlásil: {[...who].reverse().map((w, i) => <span key={i}>{i > 0 && ', '}<b>{w.name}</b> ({f.n > 1 ? `${w.why}, ` : ''}{when(w.at)})</span>)}{f.n > who.length && ` a ${f.n - who.length}× dřív neznámý hráč`}</>;
}
function Flags({ list, pass, onSolved }: { list: FRow[]; pass: string; onSolved: (id: string) => void }) {
  const m = useMore(list.length, 8);
  const solve = async (id: string) => { try { await ask(pass, { action: 'solved', text: id }); onSolved(id); } catch (e) { alert((e as Error).message); } };
  return <section className="flags"><h2>Nahlášené chyby v otázkách</h2>{!list.length && <p>Nic nečeká na vyřízení.</p>}<ul>{list.slice(0, m.n).map((f) => (
    <li key={f.id}><div><b>{f.q}</b><p>Správně: {f.ans}{f.cat ? `. Téma: ${f.cat}` : ''}. {(JSON.parse(f.opts) as string[]).length > 2 ? `Možnosti: ${(JSON.parse(f.opts) as string[]).join(', ')}.` : ''}</p>
      <p><strong>{Object.entries(JSON.parse(f.why) as Record<string, number>).map(([k, v]) => `${k} ${v}×`).join(', ')}</strong>{f.answered ? `. Úspěšnost ${pct(f.points ?? 0, f.answered)} z ${plural(f.answered, 'odpovědi', 'odpovědí', 'odpovědí')}.` : ''}</p>
      <p>{senders(f)}</p></div>
      <button onClick={() => void solve(f.id)}>Vyřízeno</button></li>))}</ul>{m.more}</section>;
}
/** Zpětná vazba od hráčů. */
function Voices({ r }: { r: Ratings }) {
  const m = useMore(r.notes.length, 6);
  const sum = r.stars.reduce((s, x) => s + x.n, 0);
  if (!sum) return <section><h2>Hodnocení od hráčů</h2><p>Zatím nikdo hru neohodnotil. Formulář se hráčům ukáže na mobilu po konci hry.</p></section>;
  const avg = r.stars.reduce((s, x) => s + x.n * x.stars, 0) / sum, top = Math.max(...r.stars.map((x) => x.n)), of = (l: { n: number }[], f: (x: any) => boolean) => l.find(f)?.n ?? 0;
  const rounds = ROUNDS.map((x) => ({ name: x.name, up: of(r.best, (y) => y.id === x.id), down: of(r.worst, (y) => y.id === x.id) })).filter((x) => x.up || x.down).sort((a, b) => b.up - b.down - (a.up - a.down));
  const aspects = ASPECTS.map((name, i) => ({ name, up: of(r.good, (y) => y.i === i), down: of(r.bad, (y) => y.i === i) })).filter((x) => x.up || x.down);
  const Duel = ({ title, yes, no, list }: { title: string; yes: string; no: string; list: { name: string; up: number; down: number }[] }) => <div><h3>{title}</h3><table><thead><tr><th /><th>{yes}</th><th>{no}</th></tr></thead><tbody>{list.map((x) => <tr key={x.name}><th>{x.name}</th><td>{x.up || ''}</td><td>{x.down || ''}</td></tr>)}</tbody></table></div>;
  return (
    <section><h2>Hodnocení od hráčů</h2>
      <p className="avg"><b>{n(avg, 1)}</b> z 5, {plural(sum, 'hodnocení', 'hodnocení', 'hodnocení')}</p>
      <ul className="stbars">{[5, 4, 3, 2, 1].map((k) => { const c = of(r.stars, (y) => y.stars === k); return <li key={k}><span>{k}</span><div><i style={{ width: `${(c / top) * 100}%` }} /></div><b>{c}</b></li>; })}</ul>
      {r.notes.length > 0 && <><h3>Vzkazy</h3><ul className="notes">{r.notes.slice(0, m.n).map((x, i) => <li key={i}><p>{x.note}</p><small>{x.stars} z 5, {new Date(x.at).toLocaleDateString('cs-CZ')}, {x.notv ? 'bez televize' : 'u televize'}, {plural(x.people, 'člověk', 'lidé', 'lidí')}</small></li>)}</ul>{m.more}</>}
      <div className="pair">{aspects.length > 0 && <Duel title="Co hráči řeší" yes="povedlo se" no="zlepšit" list={aspects} />}{rounds.length > 0 && <Duel title="Kola" yes="nejlepší" no="nejslabší" list={rounds} />}</div>
    </section>
  );
}
