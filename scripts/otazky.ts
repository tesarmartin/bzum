// Skládá otázky z tabulek ve složce fakta/ a z ručně psané banky. Výsledek: public/otazky.json
// Spuštění: npm run otazky, potom python3 scripts/obtiznost.py (doplní obtížnost)
//
// Zápis v tabulkách:
//   == id | Název tématu          začátek tématu
//   @ sloupec|sloupec             začátek tabulky, pak řádky faktů
//   ? Otázka {sloupec}? > cíl     otázka s výběrem; ~sloupec za cílem = špatné odpovědi ze stejné skupiny
//                                  ~okoli = špatné odpovědi ze sousedních řádků (u slovíček drží stejný okruh)
//   y Otázka? > rok               otázka na číslo (slouží i pro kolo Tipni číslo)
//   g Otázka? > číslo             jen pro kolo Tipni číslo
//   < / > Otázka? > název číslo   nejmenší / největší ze čtyř; volitelně odstup (1.35 násobek, +3 rozdíl) a počet kol
//   s Zadání > název číslo        podklady pro kolo Seřaď to
//   * 18 a;b;c                    srovnávacích otázek < > v tabulce bude nejvýš 18 a jen o vyjmenovaných (bez výčtu ze všech)
//   N Otázka? > název šířka délka nejbližší město
//   = Otázka                      první sloupec je správně, ostatní špatně; s „= {otazka}“ má každý řádek vlastní otázku
//   ! Tvrzení {a} … {b}. > b      tvrzení pro kolo Pravda, nebo lež; lež vznikne záměnou sloupce b (# = posunuté číslo)
//   {sloupec:v}                   skloněný tvar ze souboru fakta/tvary.md (v = kde, z = odkud, do = kam, a = koho co, ho = čeho)
//   [sloupec|x|a|i]               tvar podle rodu hodnoty: mužský | ženský | množné číslo
//   Název^                        existuje víc stejnojmenných děl, proto se u něj neptáme na rok
//   # a=b;a=b                     zkrácený zápis dvousloupcové tabulky
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prune } from './prorez.ts';

type Row = Record<string, string>;
interface Rule { kind: string; q: string; args: string[] }
type Out = [topic: number, group: number, q: string, right: string, w1: string, w2: string, w3: string];

let seed = 20261227;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mix = <T,>(a: readonly T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; };
const uniq = <T,>(a: T[]) => [...new Set(a)];
const num = (s: string) => Number(s.replace(',', '.'));
const cap = (s: string) => /^\p{Ll}\p{Lu}/u.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1);

const topics: { id: string; name: string }[] = [];
const out: Out[] = [];
const guesses: [number | string, string, number, string][] = [];
const series: { t: number; q: string; unit: string; items: [string, number][] }[] = [];
const claims: [topic: number | string, group: number, yes: 0 | 1, text: string, fix: string, own?: 1][] = [];
const seen = new Set<string>();

// ---------- skloňování a rod ----------
const FORMS: Record<string, Record<string, string>> = {};
for (const l of readFileSync('fakta/tvary.md', 'utf8').split('\n')) {
  const m = l.match(/^(\w+): (.+)$/);
  if (m) for (const p of m[2]!.split(';')) { const [a, b] = p.split('=') as [string, string]; (FORMS[m[1]!] ??= {})[a] = b; }
}
const words = (x: string) => x.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 4).map((w) => w.slice(0, Math.max(5, w.length - 2)));
const missing = new Set<string>();
const bare = (s: string) => s.replace(/\^/g, '');
function form(v: string, f?: string): string {
  if (!f || v === '-') return bare(v);
  const x = FORMS[f]?.[v];
  if (!x && f !== 'a') missing.add(`${f}: ${v}`);
  return x ?? bare(v);
}
// Dvě hodnoty, které mohou platit zároveň (Anglie a Velká Británie, fyzika a teoretická fyzika), nesmějí stát proti sobě.
const SAME = [['Anglie', 'Velká Británie', 'Skotsko', 'Wales'], ['české země', 'Česko', 'Česko a Slovensko', 'Slovensko', 'Rakousko', 'Uhersko'], ['Maďarsko', 'Uhersko', 'Slovensko'], ['Benátky', 'Janov', 'Itálie']];
function clash(a: string, b: string, col: string): boolean {
  a = bare(a); b = bare(b);
  if (SAME.some((g) => g.includes(a) && g.includes(b))) return true;
  const x = ` ${a.toLowerCase()} `, y = ` ${b.toLowerCase()} `;
  if (x.length > 5 && y.length > 5 && (x.includes(y) || y.includes(x))) return true;
  if (!['obor', 'sport', 'disciplina', 'zaklad'].includes(col)) return false;
  const stems = (t: string) => t.split(/[^\p{L}]+/u).filter((w) => w.length > 3).map((w) => w.slice(0, 5));
  return stems(x).some((w) => stems(y).includes(w));
}
const PLURAL = /^(bratři|bratranci|velké povodně|útoky|první novodobé|dvojice Tom|kláštery|hradby|pyramidy|věže|hlavy|obrazce|kamenné sochy|Plitvická jezera|Mimoni|Plejády|žlázy|světla|hvězdokupa Plejády|játra|ledviny|plíce|nadledviny|kapary|škvarky|hranolky|rozinky|sušené švestky|tzatziki|Tři sestry|Brontosauři|Lana a Lilly|Bahamy|Komory|Kapverdy|Maledivy|Filipíny|Seychely|Spojené|Šalamounovy)/i;
const FEMALE = /(ová|ská|tlá|lá|ná|cká|tná)$|^(Marie|Matka|Coco|Marilyn|Agatha|E\. L\. James|Frida|Toyen|Kateřina|Alžběta|královna|Amy|Debbie|Hayley|Gwen|Sharon|Věra|Eva|Ewa|Nora|Dana)(?!\p{L})/iu;
function gender(v: string): 0 | 1 | 2 { return PLURAL.test(v) || (/ a \p{Lu}/u.test(v) && !/^(vznik|příchod|vstup|okupace)/.test(v)) || /^Watson a/.test(v) ? 2 : FEMALE.test(v) ? 1 : 0; }
const warn: string[] = [];
let group = 0;
const UNIT: Record<string, string> = { km: 'km', km2: 'km²', metry: 'm', lidi: 'obyvatel', kilo: 'kg', prumer: 'km', cislo: 'číslo' };

const topic = (id: string, name: string) => { let i = topics.findIndex((t) => t.id === id); if (i < 0) i = topics.push({ id, name }) - 1; return i; };
function add(t: number, g: number, q: string, right: string, wrong: string[]) {
  wrong = uniq(wrong).filter((w) => w.toLowerCase() !== right.toLowerCase()).slice(0, 3);
  if (wrong.length < 3 || seen.has(`${q}|${right}`)) return;
  // Odpověď se nesmí prozradit v otázce.
  if (right.length > 3 && q.toLowerCase().includes(right.toLowerCase())) return;
  seen.add(`${q}|${right}`);
  out.push([t, g, q, cap(bare(right)), ...(wrong.map((w) => cap(bare(w))) as [string, string, string])]);
}
function nearNumbers(v: number, least = 0): string[] {
  const span = v > 1800 ? 14 : v > 1000 ? 40 : v > 300 ? 90 : v > 30 ? 9 : 5;
  const min = Math.max(least, v > 1000 ? 3 : v > 300 ? 8 : 1);
  const s = new Set<number>();
  for (let i = 0; i < 200 && s.size < 3; i++) {
    const d = min + Math.floor(rnd() * (span - min + 1)), x = v + (rnd() < 0.5 ? -d : d);
    if (x > 0 && !(v < 2027 && v > 1000 && x > 2025) && [...s].every((y) => Math.abs(y - x) >= min)) s.add(x);
  }
  return [...s].map(String);
}

function table(t: number, rules: Rule[], rows: Row[], cols: string[]) {
  const allIds = rows.map(() => ++group);
  const cell = (c: string, r: Row, q: string) => { if (!(c in r)) throw new Error(`Neznámý sloupec ${c} v „${q}“`); return r[c]!; };
  const fill = (q: string, r: Row) => q
    .replace(/\[(\w+)\|([^|\]]*)\|([^|\]]*)\|([^\]]*)\]/g, (_, c: string, ...x: string[]) => x[gender(cell(c, r, q))]!)
    .replace(/\{(\w+)(?::(\w+))?\}/g, (_, c: string, f?: string) => form(cell(c, r, q), f))
    .replace(/([Jj])ezero (?=(?:\S+ ){1,2}jezero)/, '').replace(/studio (?=Studio)/, '').replace(/ \(orgán\)/g, ' jako orgán').replace(/^\p{Ll}/u, (x) => x.toUpperCase());
  const every = rows;
  const star = rules.find((r) => r.kind === '*'), known = star?.args.length ? new Set(star.args) : null, ranked: Out[] = [];
  for (const { kind, q, args: raw } of rules) {
    if (kind === '*') continue;
    const [head, shape] = (raw[0] ?? '').split(':'), args = raw.length ? [head!, ...raw.slice(1)] : raw;
    // Stejnojmenná díla (King Kong^) mají víc možných let, takže na rok se u nich neptáme.
    const dated = 'y<>s'.includes(kind) || (kind === '!' && args[1] === '#'), twin = (r: Row) => Object.values(r).some((x) => x.endsWith('^'));
    const rows = dated ? every.filter((r) => !twin(r)) : every;
    const ids = dated ? every.flatMap((r, i) => (twin(r) ? [] : [allIds[i]!])) : allIds;
    if (kind === '!') {
      // Každý fakt dá jedno tvrzení, zhruba půl na půl pravdivé a lživé.
      const col = args[0]!, same = args[1]?.startsWith('~') ? args[1].slice(1) : null;
      const key = (r: Row) => cols.filter((c) => c !== col && new RegExp(`\{${c}[:}]`).test(q)).map((c) => r[c]).join('|');
      const ok = new Map<string, Set<string>>();
      rows.forEach((r) => { const k = key(r); if (!ok.has(k)) ok.set(k, new Set()); ok.get(k)!.add(r[col]!); });
      const done = new Set<string>();
      rows.forEach((r, i) => {
        if (done.has(key(r)) || cols.some((c) => r[c] === '-' && new RegExp(`\\{${c}[:}]`).test(q))) return;
        done.add(key(r));
        const fine = ok.get(key(r))!, truth = cap(fill(q, r));
        const pool = (rs: Row[]) => mix(uniq(rs.map((x) => x[col]!).filter((x) => x !== '-' && ![...fine].some((o) => clash(o, x, col)) && !fine.has(x))));
        const lies = args[1] === '#' ? nearNumbers(num(r[col]!), 8) : [...(same === 'okoli' ? pool(rows.slice(Math.max(0, i - 9), i + 10)) : same ? pool(rows.filter((x) => x[same] === r[same])) : []), ...pool(rows)];
        const yes = rnd() < 0.5 || !lies.length, text = yes ? truth : cap(fill(q, { ...r, [col]: lies[0]! }));
        if (seen.has(`!${text}`) || (!yes && text === truth)) return;
        // Tvrzení, které se prozradí samo (Pražský hrad leží v Praze), za otázku nestojí.
        const shown = fill(`{${col}}`, r).toLowerCase(), rest = key(r).toLowerCase();
        if (args[1] !== '#' && words(shown).some((w) => rest.includes(w))) return;
        seen.add(`!${text}`);
        claims.push([t, ids[i]!, yes ? 1 : 0, text, truth]);
      });
      continue;
    }
    if (kind === '=') { const opts = cols.filter((c) => !q.includes(`{${c}}`)); rows.forEach((r, i) => add(t, ids[i]!, fill(q, r), r[opts[0]!]!, opts.slice(1).map((c) => r[c]!))); continue; }
    if (kind === '?') {
      const col = args[0]!, same = args[1]?.startsWith('~') ? args[1].slice(1) : null;
      const valid = new Map<string, Set<string>>();
      rows.forEach((r) => { if (r[col] === '-') return; const k = fill(q, r); if (!valid.has(k)) valid.set(k, new Set()); valid.get(k)!.add(r[col]!); });
      // Dvě otázky se stejným zněním (dvě díla jednoho autora) nemají mít stejné špatné možnosti.
      const spent = new Map<string, Set<string>>();
      rows.forEach((r, i) => {
        if (Object.values(r).includes('-') && (r[col] === '-' || [...q.matchAll(/\{(\w+)[:}]/g)].some((m) => r[m[1]!] === '-'))) return;
        const text = fill(q, r), ok = valid.get(text)!;
        const pool = (rs: Row[]) => mix(uniq(rs.map((x) => x[col]!).filter((x) => x !== '-' && !ok.has(x) && ![...ok].some((o) => clash(o, x, col)) && !text.toLowerCase().includes(x.toLowerCase()))));
        const near = same === 'okoli' ? pool(rows.slice(Math.max(0, i - 9), i + 10)) : same ? pool(rows.filter((x) => x[same] === r[same])) : [];
        const gone = spent.get(text) ?? new Set<string>(), all = uniq([...near, ...pool(rows)]), pickd = [...all.filter((x) => !gone.has(x)), ...all.filter((x) => gone.has(x))].slice(0, 3);
        pickd.forEach((x) => gone.add(x)); spent.set(text, gone);
        add(t, ids[i]!, text, form(r[col]!, shape), pickd.map((x) => form(x, shape)));
      });
      continue;
    }
    if (kind === 'y' || kind === 'g') {
      const col = args[0]!;
      const many = new Map<string, number>();
      rows.forEach((r) => many.set(fill(q, r), (many.get(fill(q, r)) ?? 0) + 1));
      rows.forEach((r, i) => {
        const text = fill(q, r), v = num(r[col]!);
        if (many.get(text)! > 1) return;
        if (kind === 'y') add(t, ids[i]!, text, r[col]!, nearNumbers(v));
        if (kind === 'g' || v > 1000) guesses.push([t, text, v, kind === 'y' ? 'rok' : (UNIT[col] ?? '')]);
      });
      continue;
    }
    const [label, val] = args as [string, string];
    const all = rows.map((r, i) => ({ n: r[label]!, v: num(r[val]!), i, r })).filter((x) => Number.isFinite(x.v));
    if (kind === 's') { series.push({ t, q, unit: UNIT[val] ?? '', items: all.map((x) => [cap(x.n), x.v]) }); continue; }
    if (kind === 'N') {
      const lon = args[2]!, times = Number(args[3] ?? 1);
      const d = (a: Row, b: Row) => Math.hypot(num(a[val]!) - num(b[val]!), (num(a[lon]!) - num(b[lon]!)) * 0.64) * 111;
      for (const a of all) {
        const by = all.filter((x) => x.n !== a.n).map((x) => ({ x, d: d(a.r, x.r) })).sort((p, r) => p.d - r.d);
        for (let k = 0; k < times; k++) {
          const c = by[k * 2]!;
          const far = by.filter((x) => x.d > c.d * 1.5 + 8 && x.d < c.d * 5 + 60);
          add(t, ids[a.i]!, fill(q, a.r), c.x.n, mix(far).map((x) => x.x.n));
        }
      }
      continue;
    }
    // < a >
    if (known) for (let i = all.length - 1; i >= 0; i--) if (!known.has(all[i]!.n)) all.splice(i, 1);
    const yearly = all.every((x) => x.v > 400 && x.v < 2030);
    const gap = args[2] ?? (yearly ? '+3' : val === 'cislo' ? '+1' : '1.2'), times = Number(args[3] ?? 1);
    const beats = (a: number, b: number) => { const [lo, hi] = kind === '<' ? [a, b] : [b, a]; return gap.startsWith('+') ? hi - lo >= Number(gap) : hi >= lo * Number(gap); };
    for (const x of all) {
      const others = all.filter((o) => o.n !== x.n && beats(x.v, o.v)).sort((a, b) => Math.abs(a.v - x.v) - Math.abs(b.v - x.v));
      if (others.length < 3) continue;
      const usedSets = new Set<string>();
      for (let k = 0; k < times; k++) {
        const three = mix(others.slice(0, Math.max(8, Math.ceil(others.length * 0.45)))).filter((o, i, a) => a.findIndex((z) => z.n === o.n) === i).slice(0, 3);
        const key = `${q}|${x.n}|${three.map((o) => o.n).sort().join()}`;
        if (three.length < 3 || usedSets.has(key) || seen.has(key)) continue;
        usedSets.add(key); seen.add(key);
        (star ? ranked : out).push([t, ids[x.i]!, q, cap(x.n), ...(three.map((o) => cap(o.n)) as [string, string, string])]);
      }
    }
  }
  if (star) {
    // Půlka „nejstarší“, půlka „nejnovější“ a pokaždé jiná správná odpověď.
    const n = Number(star.q), used = new Set<string>(), kinds = uniq(ranked.map((r) => r[2])).map((q) => mix(ranked.filter((r) => r[2] === q)));
    for (let k = 0, left = n; left > 0 && kinds.some((x) => x.length); k++) {
      const r = kinds[k % kinds.length]!.pop();
      if (r && !used.has(r[3])) { used.add(r[3]); out.push(r); left--; }
    }
  }
}

// ---------- ručně psaná banka ----------
const hand = JSON.parse(readFileSync('src/data/questions.json', 'utf8')) as { categories: { id: string; name: string; questions: string[][] }[]; orders: { t: string; q: string; items: [string, string][] }[] };
const MAP: Record<string, string> = { film: 'svetovy-film', zemepis: 'staty', priroda: 'zvirata', jidlo: 'jidlo', hudba: 'svetova-hudba', sport: 'sportovci', veda: 'objevy', historie: 'svetove-dejiny' };

// ---------- tabulky ----------
for (const file of readdirSync('fakta').filter((f) => f.endsWith('.txt') && !f.includes('.js.')).sort()) {
  let t = -1, cols: string[] = [], rules: Rule[] = [], rows: Row[] = [];
  const flush = () => { if (rows.length) table(t, rules, rows, cols); rows = []; rules = []; };
  readFileSync(`fakta/${file}`, 'utf8').split('\n').forEach((raw, ln) => {
    const line = raw.trim();
    if (!line) return;
    if (line.startsWith('== ')) { flush(); const [id, name] = line.slice(3).split(' | '); t = topic(id!, name!); return; }
    if (line.startsWith('@ ')) { flush(); cols = line.slice(2).split('|'); return; }
    if (line.startsWith('= ')) { rules.push({ kind: '=', q: line.slice(2), args: [] }); return; }
    if (line.startsWith('* ')) { const [n, ...list] = line.slice(2).split(' '); rules.push({ kind: '*', q: n!, args: list.length ? list.join(' ').split(';') : [] }); return; }
    const m = line.match(/^([?yg<>sN!]) (.+) > (\w.*)$/);
    if (m) { rules.push({ kind: m[1]!, q: m[2]!, args: m[3]!.split(' ') }); return; }
    const push = (cells: string[]) => {
      if (cells.length !== cols.length || cells.some((c) => !c)) { warn.push(`${file}:${ln + 1} ${line.slice(0, 80)}`); return; }
      if (cells.length === 2 && cells[0]!.toLowerCase() === cells[1]!.toLowerCase()) return;
      rows.push(Object.fromEntries(cells.map((c, i) => [cols[i]!, c])));
    };
    if (line.startsWith('# ')) line.slice(2).split(';').forEach((p) => push(p.split('=').map((x) => x.trim())));
    else push(line.split('|').map((x) => x.trim()));
  });
  flush();
}
for (const c of hand.categories) for (const q of c.questions) { const t = topics.findIndex((x) => x.id === MAP[c.id]); add(t, ++group, q[0]!, q[1]!, q.slice(2)); }

// ---------- počítání ----------
const near = (v: number, steps: number[]) => mix(steps.flatMap((s) => [v + s, v - s]).filter((x) => x >= 0 && x !== v)).map((x) => x.toLocaleString('cs-CZ'));
const f = (n: number) => n.toLocaleString('cs-CZ');
{
  const t = topic('pocitani', 'Počítání z hlavy');
  for (let a = 6; a <= 19; a++) for (let b = 6; b <= 19; b++) if (a <= b && a * b > 40) add(t, ++group, `Kolik je ${a} krát ${b}?`, f(a * b), near(a * b, [a, b, 10, 2]));
  for (let i = 0; i < 130; i++) { const a = 25 + Math.floor(rnd() * 470), b = 17 + Math.floor(rnd() * 380); add(t, ++group, `Kolik je ${a} plus ${b}?`, f(a + b), near(a + b, [10, 1, 11, 100])); }
  for (let i = 0; i < 110; i++) { const b = 17 + Math.floor(rnd() * 300), a = b + 20 + Math.floor(rnd() * 400); add(t, ++group, `Kolik je ${a} minus ${b}?`, f(a - b), near(a - b, [10, 1, 11, 20])); }
  for (const p of [5, 10, 15, 20, 25, 30, 40, 50, 60, 75]) for (const z of [40, 60, 80, 120, 200, 240, 300, 400, 500, 800, 1200]) if ((p * z) % 100 === 0) add(t, ++group, `Kolik je ${p} procent z ${z}?`, f((p * z) / 100), near((p * z) / 100, [5, 10, 2, 20]));
  for (let a = 11; a <= 30; a++) add(t, ++group, `Kolik je ${a} na druhou?`, f(a * a), near(a * a, [a, 10, 20, 2 * a]));
  const days = ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle'];
  for (let d = 0; d < 7; d++) for (const n of [10, 15, 20, 25, 30, 40, 50, 100]) add(t, ++group, `Dnes je ${days[d]}. Jaký den bude za ${n} dní?`, days[(d + n) % 7]!, mix(days.filter((x) => x !== days[(d + n) % 7])));
}
{
  const t = topic('rimske', 'Římské číslice');
  const rim = (n: number) => { let s = ''; for (const [v, r] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as [number, string][]) while (n >= v) { s += r; n -= v; } return s; };
  const pool = uniq([...Array.from({ length: 60 }, (_, i) => i + 4), 69, 74, 88, 90, 95, 99, 100, 149, 150, 199, 400, 444, 499, 500, 555, 900, 999, 1000, 1348, 1415, 1492, 1618, 1620, 1789, 1848, 1914, 1918, 1939, 1945, 1968, 1989, 1993, 1999, 2000, 2004, 2012, 2024]);
  for (const n of pool) {
    const w = mix([n + 1, n - 1, n + 2, n + 5, n - 5, n + 10, n > 45 ? n - 10 : n + 20].filter((x) => x > 0));
    const g = ++group;
    add(t, g, `Které číslo je římsky ${rim(n)}?`, String(n), w.map(String));
    add(t, g, `Jak se římsky zapíše číslo ${n}?`, rim(n), w.map(rim));
  }
}
{
  const t = topic('jednotky', 'Jednotky a převody');
  const ONE: Record<string, string> = { kilometrů: 'kilometr' };
  const FEW: Record<string, string> = { kilometrů: 'kilometry', metrů: 'metry', centimetrů: 'centimetry', kilogramů: 'kilogramy', tun: 'tuny', litrů: 'litry', hektolitrů: 'hektolitry', hodin: 'hodiny', minut: 'minuty', dní: 'dny', týdnů: 'týdny', roků: 'roky', tuctů: 'tucty', kop: 'kopy', bajtů: 'bajty', hektarů: 'hektary', kilowattů: 'kilowatty', 'metrů krychlových': 'metry krychlové', století: 'století' };
  const PART: Record<string, string> = { kilometrů: 'kilometru', metrů: 'metru', centimetrů: 'centimetru', kilogramů: 'kilogramu', tun: 'tuny', litrů: 'litru', hektolitrů: 'hektolitru', hodin: 'hodiny', minut: 'minuty', hektarů: 'hektaru', kilowattů: 'kilowattu', 'metrů krychlových': 'metru krychlového' };
  const U: [string, string, number, number[]][] = [
    ['kilometrů', 'metrů', 1000, [2, 3.5, 7, 0.5, 12]], ['metrů', 'centimetrů', 100, [3, 4.5, 12, 0.25, 8]], ['centimetrů', 'milimetrů', 10, [7, 12, 2.5, 45]],
    ['kilogramů', 'gramů', 1000, [2, 1.5, 0.25, 6]], ['tun', 'kilogramů', 1000, [3, 0.5, 2.5, 7]], ['litrů', 'mililitrů', 1000, [2, 0.33, 0.5, 1.5]], ['hektolitrů', 'litrů', 100, [3, 2.5, 7, 12]],
    ['hodin', 'minut', 60, [3, 5, 1.5, 24, 8]], ['minut', 'sekund', 60, [4, 7, 15, 2.5]], ['dní', 'hodin', 24, [3, 5, 7, 10]], ['týdnů', 'dní', 7, [6, 8, 12, 20]], ['roků', 'měsíců', 12, [3, 5, 7, 12]],
    ['tuctů', 'kusů', 12, [3, 5, 6, 10]], ['kop', 'kusů', 60, [2, 3, 5]], ['bajtů', 'bitů', 8, [4, 7, 16, 32]], ['hektarů', 'metrů čtverečních', 10000, [2, 5, 0.5]], ['kilowattů', 'wattů', 1000, [2, 3.5, 11]],
    ['decimetrů krychlových', 'litrů', 1, [5, 12, 40]], ['metrů krychlových', 'litrů', 1000, [2, 0.5, 9]], ['kilometrů', 'centimetrů', 100000, [1, 2]], ['století', 'let', 100, [3, 5, 12]],
  ];
  for (const [a, b, k, vs] of U) for (const v of vs) {
    const r = Math.round(v * k * 1000) / 1000;
    add(t, ++group, `Kolik ${b} ${v === 1 ? `je 1 ${ONE[a]}` : v >= 2 && v <= 4 && Number.isInteger(v) ? `jsou ${v} ${FEW[a]}` : Number.isInteger(v) ? `je ${f(v)} ${a}` : `je ${f(v)} ${PART[a]}`}?`, f(r), mix(k === 60 || k === 24 || k === 12 || k === 7 || k === 8 ? [r + k, r - k, r + 10, r * 2, r + k / 2] : [r * 10, r / 10, r * 100, r / 100]).filter((x) => x > 0 && Number.isInteger(x * 1000)).map(f));
  }
  for (const [co, jed, w] of ([['elektrický odpor', 'ohm'], ['elektrické napětí', 'volt'], ['elektrický proud', 'ampér'], ['výkon', 'watt'], ['síla', 'newton'], ['tlak', 'pascal'], ['frekvence', 'hertz'], ['energie a práce', 'joule'], ['teplota v základní soustavě SI', 'kelvin'], ['svítivost', 'kandela'], ['látkové množství', 'mol'], ['hlasitost', 'decibel'], ['kapacita kondenzátoru', 'farad'], ['radioaktivita', 'becquerel'], ['ryzost zlata a hmotnost diamantů', 'karát'], ['magnetická indukce', 'tesla'], ['osvětlení', 'lux'], ['rychlost lodí', 'uzel'], ['indukčnost', 'henry'], ['množství dat', 'bajt'], ['výměra pozemku', 'hektar'], ['elektrický náboj', 'coulomb']] as [string, string, string?][])) {
    const all = ['ohm', 'volt', 'ampér', 'watt', 'newton', 'pascal', 'hertz', 'joule', 'kelvin', 'kandela', 'mol', 'decibel', 'farad', 'becquerel', 'tesla', 'lux', 'henry', 'coulomb'];
    void w; add(t, ++group, `V jaké jednotce se měří ${co}?`, jed, mix(all.filter((x) => x !== jed)));
  }
}

{
  // Jen celá období vlády; charakteristiky panovníků jsou v tabulce vladci (fakta/dejiny.txt).
  const t = topic('vladci', 'Panovníci a prezidenti');
  const reign = (q: string, place: string, list: [string, number, number][]) => {
    for (const [who, from, to] of list) {
      const g = ++group;
      add(t, g, q.replace('v roce #', `v letech ${from} až ${to}`), who, mix(list.filter((x) => x[0] !== who)).sort((a, b) => Math.abs(a[1] - from) - Math.abs(b[1] - from)).slice(0, 5).sort(() => rnd() - 0.5).map((x) => x[0]));
      if (to - from > 1) add(t, g, `V jakém období ${place.split('/')[gender(who)] ?? place} ${who}${who === 'Donald Trump' ? ' poprvé' : ''}?`, `${from} až ${to}`, mix(list.filter((x) => x[0] !== who)).map((x) => `${x[1]} až ${x[2]}`));
    }
  };
  reign('Kdo vládl českým zemím v roce #?', 'vládl českým zemím/vládla českým zemím', [['Přemysl Otakar První', 1198, 1230], ['Václav První', 1230, 1253], ['Přemysl Otakar Druhý', 1253, 1278], ['Václav Druhý', 1283, 1305], ['Jan Lucemburský', 1310, 1346], ['Karel Čtvrtý', 1346, 1378], ['Václav Čtvrtý', 1378, 1419], ['Jiří z Poděbrad', 1458, 1471], ['Vladislav Jagellonský', 1471, 1516], ['Ludvík Jagellonský', 1516, 1526], ['Ferdinand První Habsburský', 1526, 1564], ['Maxmilián Druhý', 1564, 1576], ['Rudolf Druhý', 1576, 1611], ['Matyáš Habsburský', 1611, 1619], ['Ferdinand Druhý', 1620, 1637], ['Ferdinand Třetí', 1637, 1657], ['Leopold První', 1657, 1705], ['Josef První', 1705, 1711], ['Karel Šestý', 1711, 1740], ['Marie Terezie', 1743, 1780], ['Josef Druhý', 1780, 1790], ['Leopold Druhý', 1790, 1792], ['František První', 1792, 1835], ['Ferdinand Dobrotivý', 1835, 1848], ['František Josef První', 1848, 1916], ['Karel První', 1916, 1918]]);
  reign('Kdo byl prezidentem Československa nebo Česka v roce #?', 'byl prezidentem', [['Tomáš Garrigue Masaryk', 1918, 1935], ['Klement Gottwald', 1948, 1953], ['Antonín Zápotocký', 1953, 1957], ['Antonín Novotný', 1957, 1968], ['Ludvík Svoboda', 1968, 1975], ['Gustáv Husák', 1975, 1989], ['Václav Klaus', 2003, 2013], ['Miloš Zeman', 2013, 2023]]);
  reign('Kdo byl prezidentem Spojených států v roce #?', 'byl americkým prezidentem', [['George Washington', 1789, 1797], ['Thomas Jefferson', 1801, 1809], ['Abraham Lincoln', 1861, 1865], ['Theodore Roosevelt', 1901, 1909], ['Woodrow Wilson', 1913, 1921], ['Franklin Delano Roosevelt', 1933, 1945], ['Harry Truman', 1945, 1953], ['Dwight Eisenhower', 1953, 1961], ['John Fitzgerald Kennedy', 1961, 1963], ['Lyndon Johnson', 1963, 1969], ['Richard Nixon', 1969, 1974], ['Gerald Ford', 1974, 1977], ['Jimmy Carter', 1977, 1981], ['Ronald Reagan', 1981, 1989], ['George Bush starší', 1989, 1993], ['Bill Clinton', 1993, 2001], ['George Bush mladší', 2001, 2009], ['Barack Obama', 2009, 2017], ['Donald Trump', 2017, 2021], ['Joe Biden', 2021, 2025]]);
  reign('Kdo vládl na britském trůnu v roce #?', 'vládl na britském trůnu/vládla na britském trůnu', [['Jindřich Osmý', 1509, 1547], ['Alžběta První', 1558, 1603], ['Karel První Stuart', 1625, 1649], ['královna Viktorie', 1837, 1901], ['Eduard Sedmý', 1901, 1910], ['Jiří Pátý', 1910, 1936], ['Jiří Šestý', 1936, 1952], ['Alžběta Druhá', 1952, 2022]]);
}

add(topics.findIndex((x) => x.id === 'osobnosti'), ++group, 'Kde se narodil Elon Musk?', 'V Jihoafrické republice', ['Ve Spojených státech', 'V Kanadě', 'V Austrálii']);

// ---------- ručně psané tipy na číslo; stejné otázky z tabulek ustoupí ----------
type Guess = [string, string, number, string];
const named = (name: string) => { const i = topics.findIndex((x) => x.name === name); return i >= 0 ? i : name; };
for (const [name, q, value, unit] of JSON.parse(readFileSync('src/data/guesses.json', 'utf8')) as Guess[]) {
  const about = q.match(/\p{Lu}\p{L}{3,}/gu)?.filter((w) => !q.startsWith(w)) ?? [];
  for (let i = guesses.length - 1; i >= 0; i--) if (guesses[i]![2] === value && about.some((w) => guesses[i]![1].includes(w.slice(0, 5)))) guesses.splice(i, 1);
  guesses.push([named(name), q, value, unit]);
}

// ---------- ručně psaná tvrzení ----------
for (const [name, yes, text, fix] of JSON.parse(readFileSync('src/data/claims.json', 'utf8')) as [string, 0 | 1, string, string][]) {
  const t = topics.findIndex((x) => x.name === name);
  claims.push([t >= 0 ? t : name, ++group, yes, text, fix, 1]);
}

// ---------- kontrola a zápis ----------
// Otázka, ve které se kořen správné odpovědi prozradí (a špatných ne), se vyřadí.
const leaks = out.filter(([, , q, right, ...w]) => { const low = q.toLowerCase(), hit = (o: string) => words(o).some((x) => low.includes(x)); return hit(right) && !w.some(hit); });
if (process.argv.includes('--prozrazene')) console.log(leaks.map((l) => `${l[2]} → ${l[3]}`).join('\n'));
for (const l of leaks) out.splice(out.indexOf(l), 1);
console.log(`Vyřazeno, protože se odpověď prozradila: ${leaks.length}`);

const errors: string[] = [];
for (const [t, , q, ...opts] of out) {
  if (t < 0) errors.push(`bez tématu: ${q}`);
  if (new Set(opts.map((o) => o.toLowerCase())).size !== 4) errors.push(`stejné možnosti: ${q} ${opts}`);
  if (/[{}]/.test(q) || opts.some((o) => !o || o.length > 70) || q.length > 170) errors.push(`podezřelé: ${q} ${opts}`);
}
for (const c of claims) if (/[{}[\]()^]/.test(c[3] + c[4]) || c[3].length > 150) errors.push(`podezřelé tvrzení: ${c[3]}`);
for (const q of out) if (/\(a\)|\(|: \p{L}.*\?$|\^|\[/u.test(q[2]) && !/^(Kdo stojí za|Ve kterém roce (se|byl)|.*(film|filmu|hru|hra) )/.test(q[2])) errors.push(`šablona: ${q[2]}`); else if (q.slice(3).some((o) => /[(^]/.test(String(o).replace('(orgán)', '')))) errors.push(`závorka v možnosti: ${q}`);
if (missing.size) errors.push(...[...missing].map((x) => `chybí tvar → ${x}`));
const count = topics.map((x, i) => ({ ...x, n: out.filter((q) => q[0] === i).length }));
if (warn.length) console.log(`Vynechané řádky (${warn.length}):\n  ${warn.slice(0, 40).join('\n  ')}`);
if (errors.length) { console.error(errors.slice(0, 30).join('\n')); process.exit(1); }
if (process.argv.includes('--vypis')) console.log(count.map((c) => `${String(c.n).padStart(5)}  ${c.name}`).join('\n'));
console.log(`Témat: ${count.length}, otázek: ${out.length}, z toho různých znění: ${new Set(out.map((q) => q[2])).size}, čísel k tipování: ${guesses.length}, řad k seřazení: ${series.length}, tvrzení: ${claims.length} (pravdivých ${claims.filter((c) => c[2]).length})`);
const { orders } = hand;
const line = (x: unknown) => JSON.stringify(x);
const bank = prune({ topics: count, q: out, guesses, claims, orders, series } as Parameters<typeof prune>[0]);
console.log(`Po prořezání: témat ${bank.topics.length}, otázek ${bank.q.length}, tvrzení ${bank.claims.length}`);
writeFileSync('public/otazky.json', `{"topics":${line(bank.topics)},\n${(['q', 'guesses', 'claims', 'orders', 'series'] as const).map((k) => `"${k}":[\n${bank[k].map(line).join(',\n')}\n]`).join(',\n')}}\n`);
