// Banka otázek. Velkou banku stahuje televize z /otazky.json, malá ručně psaná je záloha přímo v kódu.
import hand from '../data/questions.json' with { type: 'json' };
import handGuesses from '../data/guesses.json' with { type: 'json' };
import handClaims from '../data/claims.json' with { type: 'json' };
import type { Category } from './types.ts';

export interface Question { key: string; cat: string; q: string; opts: string[]; correct: number }
/** Tvrzení do kola Pravda, nebo lež. `fix` je věta, jak je to doopravdy. */
export interface Claim { key: string; cat: string; text: string; yes: boolean; fix: string }
export interface OrderTask { key: string; q: string; items: [string, string][] }
export interface GuessTask { q: string; value: number; unit: string; min: number; max: number; step: number }

type Row = [topic: number, group: number, q: string, right: string, ...wrong: string[]];
export interface BankData {
  topics: { id: string; name: string }[];
  q: Row[];
  guesses: [topic: number | string, q: string, value: number, unit: string][];
  claims: [topic: number | string, group: number, yes: number, text: string, fix: string, own?: number][];
  orders?: { t: string; q: string; items: [string, string][] }[];
  series: { t: number; q: string; unit: string; items: [string, number][] }[];
}

export function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
/** Styl otázky, aby se v kole pořád neptalo stejně: „nejstarší/nejtěžší…“, „Ve kterém roce…“, „Kdo režíroval film…“ */
export const styleOf = (q: string): string =>
  /^(Kter|Kdo|Co)\S* z .*(\bnej|jako (první|poslední))/.test(q) ? 'srovnání' : /^(Ve kterém roce|Do kterého roku|V jakém období|Kdo .* v letech)/.test(q) ? 'letopočet' : q.split(' ').slice(0, 3).join(' ').replace(/^(Který|Která|Které|Kterou|Kdo) z (těchto|nich)/, 'Který z');
/** „Který z těchto filmů je nejnovější?“ jde rozhodnout, jen když jsou vidět všechny možnosti najednou. */
export const compares = (q: string): boolean => amongThese(q) && /(^|\s)(nej\p{L}|jako (první|poslední)|dřív|později)/iu.test(q);
/** „Které z těchto měst…“ se bez zobrazených možností nedá vědět, jen hádat. */
const amongThese = (q: string) => /(těchto|těmto|těmito|z nich|z toho)(?!\p{L})/iu.test(q);
export const needsOptions = (q: string): boolean => amongThese(q) || /^(Která postava patří|Které slovo je|Co se stalo v|Co se v českých)/.test(q);
const rnd = (n: number) => Math.floor(Math.random() * n);
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const fmt = (n: number) => n.toLocaleString('cs-CZ');

const SMALL: BankData = {
  topics: hand.categories.map(({ id, name }) => ({ id, name })),
  q: hand.categories.flatMap((c, t) => c.questions.map((q, i) => [t, t * 100 + i, ...q] as unknown as Row)),
  guesses: handGuesses as unknown as BankData['guesses'],
  claims: handClaims.map(([cat, yes, text, fix], i) => [cat, 9000 + i, yes, text, fix, 1] as BankData['claims'][number]),
  series: [],
};

let loaded: Promise<BankData> | null = null;
/** Stáhne velkou banku. Když to nejde, hraje se s malou. */
export function loadBank(): Promise<BankData> {
  loaded ??= fetch(`${import.meta.env.BASE_URL}otazky.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))) as Promise<BankData>)
    .catch(() => { loaded = null; return SMALL; });
  return loaded;
}

export class Bank {
  used: Set<string>;
  private data: BankData;
  private byTopic: Row[][];
  /** Fakta, na která už v této hře padla otázka, aby se neptala dvakrát na totéž z jiné strany. */
  private groups = new Set<number>();
  /** Styly posledních otázek, nejnovější na konci. */
  private styles: string[] = [];
  constructor(data: BankData = SMALL, used: string[] = []) {
    this.data = data; this.used = new Set(used);
    this.byTopic = data.topics.map(() => []);
    for (const r of data.q) this.byTopic[r[0]]!.push(r);
  }
  private vague: Set<string> | null = null;
  /** Otázka, která bez zobrazených možností nemá jednu jasnou odpověď: ptá se na ně, nebo má v bance víc správných řešení. */
  blind = (q: string): boolean => {
    if (!this.vague) {
      const one = new Map<string, unknown>();
      this.vague = new Set();
      for (const r of this.data.q) { if (one.has(r[2]) && one.get(r[2]) !== r[3]) this.vague.add(r[2]); one.set(r[2], r[3]); }
    }
    return needsOptions(q) || this.vague.has(q);
  };
  newGame() { this.groups.clear(); this.styles = []; }

  /** Čtyři témata k hlasování. `skip` je stejný jako u `take`: téma, kterému by nezbyly otázky, se nenabídne. */
  categories(exclude: string[], skip?: (q: string) => boolean): Category[] {
    const all = this.data.topics.filter((_, t) => !skip || new Set(this.byTopic[t]!.filter((r) => !skip(r[2])).map((r) => r[1])).size >= Math.min(8, this.byTopic[t]!.length));
    const left = all.filter((c) => !exclude.includes(c.id));
    return shuffle(left.length >= 4 ? left : all).slice(0, 4).map(({ id, name }) => ({ id, name }));
  }

  /** Otázky z tématu, nebo namíchané tak, aby každé téma mělo stejnou šanci. `short` vynechá dlouhé možnosti, `skip` otázky, které se do kola nehodí. */
  take(n: number, topicId: string | null, short = false, skip?: (q: string) => boolean): Question[] {
    const fits = (r: Row) => !skip?.(r[2]) && (!short || (r[2].length < 80 && r.slice(3).every((o) => String(o).length <= 28)));
    const t = this.data.topics.findIndex((x) => x.id === topicId);
    const pickFrom = (rows: Row[]): Row => {
      const ok = rows.filter(fits), fresh = ok.filter((r) => !this.groups.has(r[1]));
      const best = fresh.filter((r) => !this.used.has(hash(r[2] + r[3])));
      const pool = best.length ? best : fresh.length ? fresh : ok.length ? ok : rows;
      // Ze stylů, které v posledních otázkách zazněly nejméně, se jeden vylosuje.
      const by = new Map<string, Row[]>();
      for (const r of pool) { const s = styleOf(r[2]); by.set(s, [...(by.get(s) ?? []), r]); }
      const last = this.styles.slice(-10), heard = (s: string) => last.filter((x) => x === s).length * (s === 'srovnání' ? 3 : 1) + (last.at(-1) === s ? 5 : 0);
      const least = Math.min(...[...by.keys()].map(heard)), style = shuffle([...by.keys()].filter((s) => heard(s) === least))[0]!;
      const rowsOf = by.get(style)!;
      this.styles.push(style);
      return rowsOf[rnd(rowsOf.length)]!;
    };
    let order = shuffle(this.byTopic.filter((x) => x.length));
    return Array.from({ length: n }, () => {
      if (!order.length) order = shuffle(this.byTopic.filter((x) => x.length));
      // Malé téma se může vyčerpat; pak se radši sáhne jinam, než aby se otázka opakovala.
      const own = t >= 0 ? this.byTopic[t]! : null;
      const alive = (rows: Row[]) => rows.some((x) => fits(x) && !this.groups.has(x[1]));
      while (!(own && alive(own)) && order.length > 1 && !alive(order.at(-1)!)) order.pop();
      const r = pickFrom(own && alive(own) ? own : order.pop()!);
      const key = hash(r[2] + r[3]);
      this.used.add(key); this.groups.add(r[1]);
      const opts = shuffle(r.slice(3).map(String));
      return { key, cat: this.data.topics[r[0]]!.name, q: r[2], opts, correct: opts.indexOf(r[3]) };
    });
  }

  /** Půlka z ručně psaných tvrzení, půlka z velké banky; pravd a lží je zhruba stejně a pořadí je náhodné. */
  takeClaims(n: number): Claim[] {
    const all = this.data.claims ?? SMALL.claims, by = new Map<string, BankData['claims']>();
    for (const c of all) { const k = `${c[5] ? 'own' : 'big'}:${c[0]}`; by.set(k, [...(by.get(k) ?? []), c]); }
    const own = [...by.keys()].filter((k) => k.startsWith('own')), big = [...by.keys()].filter((k) => k.startsWith('big'));
    let a = shuffle(own), b = shuffle(big);
    const start = rnd(2), truth = shuffle(Array.from({ length: n }, (_, i) => (i + start) % 2));
    return truth.map((yes, i) => {
      if (!a.length) a = shuffle(own);
      if (!b.length) b = shuffle(big);
      const list = by.get((i % 2 === start && a.length) || !b.length ? a.pop()! : b.pop()!)!;
      const right = list.filter((c) => c[2] === yes), pool = right.length ? right : list;
      const fresh = pool.filter((c) => !this.groups.has(c[1])), best = fresh.filter((c) => !this.used.has(hash(c[3])));
      const from = best.length ? best : fresh.length ? fresh : pool, c = from[rnd(from.length)]!, key = hash(c[3]);
      this.used.add(key); this.groups.add(c[1]);
      return { key, cat: typeof c[0] === 'string' ? c[0] : this.data.topics[c[0]]!.name, text: c[3], yes: c[2] === 1, fix: c[4] };
    });
  }

  takeOrders(n: number): OrderTask[] {
    const orders = this.data.orders ?? hand.orders;
    const ready = shuffle(orders.filter((o) => !this.used.has(hash(o.q + o.items[0]![0]))));
    const series = shuffle(this.data.series);
    const out: OrderTask[] = [];
    for (let i = 0; out.length < n && i < 200; i++) {
      const s = series.length ? series[i % series.length]! : null;
      if (s && (i % 2 !== 0 || !ready.length)) {
        const years = s.items.every((x) => x[1] > 400 && x[1] < 2100);
        const four: [string, number][] = [];
        for (const it of shuffle(s.items)) if (four.length < 4 && four.every((o) => o[0] !== it[0] && (years ? Math.abs(o[1] - it[1]) >= 4 : s.unit === 'číslo' ? Math.abs(o[1] - it[1]) >= 2 : Math.max(o[1], it[1]) / Math.max(0.0001, Math.min(o[1], it[1])) > 1.25))) four.push(it);
        if (four.length === 4) out.push({ key: '', q: s.q, items: four.sort((a, b) => a[1] - b[1]).map(([name, v]) => [name, years || !s.unit ? String(v) : s.unit === 'číslo' ? `${v}.` : `${fmt(v)} ${s.unit}`]) });
      } else {
        const o = ready.pop() ?? orders[rnd(orders.length)]!;
        this.used.add(hash(o.q + o.items[0]![0]));
        out.push({ key: '', q: o.q, items: o.items as [string, string][] });
      }
    }
    return out;
  }

  takeGuesses(n: number): GuessTask[] {
    // Nejdřív náhodné téma, pak otázka, aby převahu neměla témata s nejvíc letopočty.
    // Letopočty se střídají s délkami, výškami a počty, aby se pořád nehádal rok.
    const split = (years: boolean) => { const by = new Map<number | string, BankData['guesses']>(); for (const g of this.data.guesses) if ((g[3] === 'rok') === years) by.set(g[0], [...(by.get(g[0]) ?? []), g]); return [...by.values()]; };
    const piles = [split(false), split(true)], orders: BankData['guesses'][][] = [[], []], start = rnd(2);
    return Array.from({ length: n }, (_, i) => {
      const side = piles[(i + start) % 2]!.length ? (i + start) % 2 : (i + start + 1) % 2;
      if (!orders[side]!.length) orders[side] = shuffle(piles[side]!);
      const list = orders[side]!.pop()!, fresh = list.filter((g) => !this.used.has(hash(g[1])));
      const [, q, value, unit] = (fresh.length ? fresh : list)[rnd((fresh.length ? fresh : list).length)]!;
      this.used.add(hash(q));
      if (unit === 'rok') {
        const wide = value > 1850 ? 90 : value > 1400 ? 300 : 600;
        const max = Math.min(2026, value + Math.round(wide * (0.15 + Math.random() * 0.7)));
        return { q, value, unit: '', min: max - wide, max, step: 1 };
      }
      const size = 10 ** Math.floor(Math.log10(value));
      const max = Math.ceil((value * (1.3 + Math.random() * 1.5)) / size) * size;
      return { q, value, unit, min: 0, max, step: Math.max(1, size / 100) };
    });
  }

  /** Klíče k uložení; pamatuje si zhruba posledních 8 000 otázek. */
  history(): string[] { return [...this.used].slice(-8000); }
}
