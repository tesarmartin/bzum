// Banka otázek. Velkou banku stahuje televize z /otazky.json, malá ručně psaná je záloha přímo v kódu.
import { hash } from './hash.ts';
import hand from '../data/questions.json' with { type: 'json' };
import handGuesses from '../data/guesses.json' with { type: 'json' };
import handClaims from '../data/claims.json' with { type: 'json' };
import type { Category, Media } from './types.ts';

/** Otázka s obrázkem nebo zvukem z ukazky.json. */
export interface Look { q: string; a: string; w: string[]; f: string; k: 'o' | 'z'; fx?: 'stin'; cat: string; lv: Level; /** Obtížnost pro děti; `lv` platí pro dospělé. */ lvs?: Record<string, Level>; ages: number[] }

export interface Question { media?: Media; key: string; cat: string; q: string; opts: string[]; correct: number; level?: Level }
/** Tvrzení do kola Pravda, nebo lež. `fix` je věta, jak je to doopravdy. */
export interface Claim { key: string; cat: string; text: string; yes: boolean; fix: string }
export interface OrderTask { key: string; q: string; items: [string, string][] }
export interface GuessTask { q: string; value: number; unit: string; min: number; max: number; step: number }

/** Osmý údaj je obtížnost: 1 lehká, 2 střední, 3 těžká. Bez něj se otázka bere jako střední. */
type Row = [topic: number, group: number, q: string, right: string, w1: string, w2: string, w3: string, level?: Level];
export type Level = 1 | 2 | 3;
const levelOf = (r: Row): Level => r[7] ?? 2;
/** Kolik lehkých, středních a těžkých připadá na začátek a na konec hry. Přes celou hru vyjde 40 : 40 : 20. */
const MIX_START = [0.55, 0.35, 0.1], MIX_END = [0.25, 0.45, 0.3];
export interface BankData {
  topics: { id: string; name: string }[];
  q: Row[];
  guesses: [topic: number | string, q: string, value: number, unit: string][];
  claims: [topic: number | string, group: number, yes: number, text: string, fix: string, own?: number][];
  orders?: { t: string; q: string; items: [string, string][] }[];
  series: { t: number; q: string; unit: string; items: [string, number][] }[];
  /** Otázky pro dětskou hru podle věku. */
  /** V dětské bance mají možnosti pořád stejné pořadí, ať se dají přečíst nahrávkou. */
  kid?: boolean;
  looks?: Look[];
  kids?: Partial<Record<number, BankData>>;
}

export function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
/** Zamíchá podle klíče, takže stejná otázka vypadá vždycky stejně. */
const sameWay = (list: string[], key: string) => list.map((x) => [hash(key + x), x] as const).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((x) => x[1]);
/** Styl otázky, aby se v kole pořád neptalo stejně: „nejstarší/nejtěžší…“, „Ve kterém roce…“, „Kdo režíroval film…“ */
export const styleOf = (q: string): string =>
  /^(Kter|Kdo|Co)\S* z .*(\bnej|jako (první|poslední))/.test(q) ? 'srovnání' : /^(Ve kterém roce|Do kterého roku|V jakém období|Kdo .* v letech)/.test(q) ? 'letopočet' : q.split(' ').slice(0, 3).join(' ').replace(/^(Který|Která|Které|Kterou|Kdo) z (těchto|nich)/, 'Který z');
/** „Který z těchto filmů je nejnovější?“ jde rozhodnout, jen když jsou vidět všechny možnosti najednou. */
export const compares = (q: string): boolean => amongThese(q) && /(^|\s)(nej\p{L}|jako (první|poslední)|dřív|později)/iu.test(q);
/** „Které z těchto měst…“ se bez zobrazených možností nedá vědět, jen hádat. */
const amongThese = (q: string) => /(těchto|těmto|těmito|z nich|z toho)(?!\p{L})/iu.test(q);
export const needsOptions = (q: string): boolean => amongThese(q) || /^(Která postava patří|Které slovo je|Co se stalo v|Co se v českých)/.test(q);
const rnd = (n: number) => Math.floor(Math.random() * n);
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
  const get = <T,>(file: string) => fetch(`${import.meta.env.BASE_URL}${file}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))) as Promise<T>);
  // Když se dětské otázky nestáhnou, hra jen nenabídne dětskou verzi.
  loaded ??= Promise.all([get<BankData>('otazky.json'), get<BankData['kids']>('deti.json').catch(() => undefined), get<Look[]>('ukazky.json').catch(() => undefined)]).then(([data, kids, looks]) => ({ ...data, kids, looks }))
    .catch(() => { loaded = null; return SMALL; });
  return loaded;
}

export class Bank {
  used: Set<string>;
  private data: BankData;
  private byTopic: Row[][];
  /** Fakta, na která už v této hře padla otázka, aby se neptala dvakrát na totéž z jiné strany. */
  private groups = new Set<number>();
  /** Styly otázek z téhle hry, nejnovější na konci. */
  private styles: string[] = [];
  /** Jak daleko hra je, od 0 do 1. Ke konci přibývá těžších otázek. */
  progress = 0.5;
  /** Kolik otázek které obtížnosti hra ještě „dluží“; drží poměr i v krátké hře. */
  private owed = [0, 0, 0];
  /** Obtížnost faktu, aby se podle ní daly vybírat i pravdy a lži. */
  private factLevel: Map<number, Level> | null = null;
  /** Kolikrát už v téhle hře přišlo které téma na řadu. */
  private drawn = new Map<number, number>();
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
  /** Fakta, která už někdy padla, i kdyby z jiné strany (nejdřív rok filmu, příště jeho režisér). */
  private known: Set<number> | null = null;
  private heard(): Set<number> {
    if (!this.known) {
      this.known = new Set();
      if (this.used.size) {
        for (const r of this.data.q) if (this.used.has(hash(r[2] + r[3]))) this.known.add(r[1]);
        for (const c of this.data.claims ?? []) if (this.used.has(hash(c[3]))) this.known.add(c[1]);
      }
    }
    return this.known;
  }
  private mark(key: string, group?: number) {
    this.used.delete(key); this.used.add(key); // nejnovější patří na konec
    if (group !== undefined) { this.groups.add(group); this.heard().add(group); }
  }
  /** Připíše, kolik otázek které obtížnosti má za dalších `n` otázek padnout. */
  private due(n: number) { this.owed = this.owed.map((x, i) => x + n * (MIX_START[i]! + (MIX_END[i]! - MIX_START[i]!) * this.progress)); }
  /** Z hromádky nechá jen položky té obtížnosti, která chybí nejvíc; když tam žádná není, další v pořadí. */
  private atLevel<T>(list: T[], level: (x: T) => Level): T[] {
    for (const [, l] of this.owed.map((x, i) => [x, i + 1] as const).sort((a, b) => b[0] - a[0])) { const some = list.filter((x) => level(x) === l); if (some.length) return some; }
    return list;
  }
  private paid(l: Level) { this.owed[l - 1]! -= 1; }
  /** Vrátí nepoužité otázky do hry. */
  release(qs: Question[]) { for (const q of qs) { this.used.delete(q.key); if (q.level) this.owed[q.level - 1]! += 1; } this.due(-qs.length); }
  /** Když už padlo všechno, přijdou na řadu věci, které zazněly nejdávněji. */
  private oldest<T>(list: T[], key: (x: T) => string): T[] {
    const at = new Map([...this.used].map((k, i) => [k, i]));
    return [...list].sort((x, y) => (at.get(key(x)) ?? -1) - (at.get(key(y)) ?? -1)).slice(0, Math.max(1, Math.ceil(list.length / 4)));
  }
  newGame() { this.groups.clear(); this.styles = []; this.drawn.clear(); this.progress = 0; this.owed = [0, 0, 0].map(() => Math.random() * 0.5); }

  /** Čtyři témata k hlasování. `skip` je stejný jako u `take`: téma, kterému by nezbyly otázky, se nenabídne. */
  categories(exclude: string[], skip?: (q: string) => boolean): Category[] {
    const all = this.data.topics.filter((_, t) => !skip || new Set(this.byTopic[t]!.filter((r) => !skip(r[2])).map((r) => r[1])).size >= Math.min(8, this.byTopic[t]!.length));
    // Téma, ze kterého už skoro nic nového nezbývá, se nenabídne.
    const rich = all.filter((c) => { let n = 0; for (const r of this.byTopic[this.data.topics.indexOf(c)]!) if (!skip?.(r[2]) && !this.used.has(hash(r[2] + r[3])) && ++n >= 8) return true; return false; });
    const some = rich.length >= 4 ? rich : all, left = some.filter((c) => !exclude.includes(c.id));
    return shuffle(left.length >= 4 ? left : some).slice(0, 4).map(({ id, name }) => ({ id, name }));
  }

  /** Otázky z tématu, nebo namíchané tak, aby každé téma mělo stejnou šanci. `short` vynechá dlouhé možnosti, `skip` otázky, které se do kola nehodí. */
  take(n: number, topicId: string | null, short = false, skip?: (q: string) => boolean): Question[] {
    const fits = (r: Row) => !skip?.(r[2]) && (!short || (r[2].length < 80 && r.slice(3, 7).every((o) => String(o).length <= 28)));
    const t = this.data.topics.findIndex((x) => x.id === topicId);
    const unused = (r: Row) => !this.used.has(hash(r[2] + r[3]));
    // Losuje se jen z témat, kde zbývá něco, co ještě nepadlo.
    const deck = () => {
      const has = (f: (r: Row) => boolean) => this.byTopic.filter((x) => x.some((r) => !this.groups.has(r[1]) && fits(r) && f(r)));
      const a = has((r) => unused(r) && !this.heard().has(r[1])), b = a.length ? a : has(unused);
      // Témata, která už ve hře byla, jdou dospod hromádky (bere se od konce).
      return shuffle(b.length ? b : this.byTopic.filter((x) => x.length)).sort((x, y) => (this.drawn.get(y[0]![0]) ?? 0) - (this.drawn.get(x[0]![0]) ?? 0));
    };
    const pickFrom = (rows: Row[]): Row => {
      const ok = rows.filter(fits), fresh = ok.filter((r) => !this.groups.has(r[1]));
      const best = fresh.filter(unused), first = best.filter((r) => !this.heard().has(r[1]));
      this.due(1);
      const pool = this.atLevel(first.length ? first : best.length ? best : this.oldest(fresh.length ? fresh : ok.length ? ok : rows, (r) => hash(r[2] + r[3])), levelOf);
      // Ze stylů, které v posledních otázkách zazněly nejméně, se jeden vylosuje.
      const by = new Map<string, Row[]>();
      for (const r of pool) { const s = styleOf(r[2]); by.set(s, [...(by.get(s) ?? []), r]); }
      const last = this.styles, heard = (s: string) => last.filter((x) => x === s).length * (s === 'srovnání' ? 3 : 1) + (last.at(-1) === s ? 5 : 0);
      const least = Math.min(...[...by.keys()].map(heard)), style = shuffle([...by.keys()].filter((s) => heard(s) === least))[0]!;
      const rowsOf = by.get(style)!;
      this.styles.push(style);
      return rowsOf[rnd(rowsOf.length)]!;
    };
    let order = deck();
    return Array.from({ length: n }, () => {
      if (!order.length) order = deck();
      // Malé téma se může vyčerpat; pak se radši sáhne jinam, než aby se otázka opakovala.
      const own = t >= 0 ? this.byTopic[t]! : null;
      const alive = (rows: Row[]) => rows.some((x) => fits(x) && !this.groups.has(x[1]));
      while (!(own && alive(own)) && order.length > 1 && !alive(order.at(-1)!)) order.pop();
      const r = pickFrom(own && alive(own) ? own : order.pop()!);
      const key = hash(r[2] + r[3]);
      this.mark(key, r[1]); this.paid(levelOf(r)); this.drawn.set(r[0], (this.drawn.get(r[0]) ?? 0) + 1);
      const opts = this.data.kid ? sameWay(r.slice(3, 7).map(String), key) : shuffle(r.slice(3, 7).map(String));
      return { key, cat: this.data.topics[r[0]]!.name, q: r[2], opts, correct: opts.indexOf(r[3]), level: levelOf(r) };
    });
  }

  private fact(group: number): Level {
    if (!this.factLevel) { this.factLevel = new Map(); for (const r of this.data.q) this.factLevel.set(r[1], Math.min(this.factLevel.get(r[1]) ?? 3, levelOf(r)) as Level); }
    return this.factLevel.get(group) ?? 2;
  }

  /** Půlka z ručně psaných tvrzení, půlka z velké banky; pravd a lží je zhruba stejně a pořadí je náhodné. */
  takeClaims(n: number): Claim[] {
    const all = this.data.claims ?? SMALL.claims, by = new Map<string, BankData['claims']>();
    for (const c of all) { const k = `${c[5] ? 'own' : 'big'}:${c[0]}`; by.set(k, [...(by.get(k) ?? []), c]); }
    const own = [...by.keys()].filter((k) => k.startsWith('own')), big = [...by.keys()].filter((k) => k.startsWith('big'));
    // Z hromádky vezme první téma, které má na danou pravdu či lež ještě něco nového.
    const next = (keys: string[], turn: string[], yes: number) => {
      const has = (k: string) => by.get(k)!.some((c) => c[2] === yes && !this.groups.has(c[1]) && !this.used.has(hash(c[3])));
      let at = turn.findIndex(has);
      if (at < 0) { turn.splice(0, turn.length, ...shuffle(keys)); at = turn.findIndex(has); }
      return at < 0 ? null : by.get(turn.splice(at, 1)[0]!)!;
    };
    const a = shuffle(own), b = shuffle(big);
    const start = rnd(2), truth = shuffle(Array.from({ length: n }, (_, i) => (i + start) % 2));
    return truth.map((yes, i) => {
      const mine = i % 2 === start;
      // Když už padlo všechno, stačí, aby se tvrzení neopakovalo v téhle hře.
      const spare = () => { const keys = [...by.keys()], left = keys.filter((k) => by.get(k)!.some((c) => c[2] === yes && !this.groups.has(c[1]))), from = left.length ? left : keys; return by.get(from[rnd(from.length)]!)!; };
      const list = (mine ? next(own, a, yes) ?? next(big, b, yes) : next(big, b, yes) ?? next(own, a, yes)) ?? spare();
      const right = list.filter((c) => c[2] === yes), pool = right.length ? right : list;
      const fresh = pool.filter((c) => !this.groups.has(c[1])), best = fresh.filter((c) => !this.used.has(hash(c[3]))), first = best.filter((c) => !this.heard().has(c[1]));
      this.due(1);
      const from = this.atLevel(first.length ? first : best.length ? best : this.oldest(fresh.length ? fresh : pool, (c) => hash(c[3])), (c) => this.fact(c[1])), c = from[rnd(from.length)]!, key = hash(c[3]);
      this.mark(key, c[1]); this.paid(this.fact(c[1]));
      return { key, cat: typeof c[0] === 'string' ? c[0] : this.data.topics[c[0]]!.name, text: c[3], yes: c[2] === 1, fix: c[4] };
    });
  }

  /** Obrázky a ukázky: střídají se druhy, zvuk je zhruba každá třetí. */
  takeLooks(n: number, all: Look[], age = 0): Question[] {
    const lv = (x: Look): Level => x.lvs?.[age] ?? x.lv;
    const by = new Map<string, Look[]>(), key = (x: Look) => hash(x.f + x.a);
    for (const x of all) by.set(x.cat, [...(by.get(x.cat) ?? []), x]);
    const kinds = (k: 'o' | 'z') => shuffle([...by.values()].filter((l) => l[0]!.k === k)), piles = { o: kinds('o'), z: kinds('z') }, start = rnd(3), taken = new Set<string>();
    return Array.from({ length: n }, (_, i) => {
      const k = (i + start) % 3 === 2 ? 'z' : 'o', side = piles[k].length ? k : k === 'o' ? 'z' : 'o', list = piles[side].shift()!;
      piles[side].push(list);
      const free = list.filter((x) => !taken.has(x.f)), fresh = free.filter((x) => !this.used.has(key(x)));
      this.due(1);
      const from = this.atLevel(fresh.length ? fresh : this.oldest(free.length ? free : list, key), lv), x = from[rnd(from.length)]!;
      taken.add(x.f); this.mark(key(x)); this.paid(lv(x));
      const opts = shuffle([x.a, ...x.w]);
      return { key: key(x), cat: x.cat, q: x.q, opts, correct: opts.indexOf(x.a), level: lv(x), media: { kind: x.k, src: x.f, ...(x.fx ? { fx: x.fx } : {}) } };
    });
  }

  takeOrders(n: number): OrderTask[] {
    const orders = this.data.orders ?? hand.orders;
    const ready = shuffle(orders.filter((o) => !this.used.has(hash(o.q + o.items[0]![0]))));
    // Řady se střídají: nejdřív ta, která nebyla nejdéle.
    const sk = (s: { q: string }) => hash(`řada ${s.q}`), at = new Map([...this.used].map((k, i) => [k, i]));
    const series = shuffle(this.data.series).sort((x, y) => (at.get(sk(x)) ?? -1) - (at.get(sk(y)) ?? -1));
    const out: OrderTask[] = [];
    for (let i = 0; out.length < n && i < 200; i++) {
      const s = series.length ? series[i % series.length]! : null;
      if (s && (i % 2 !== 0 || !ready.length)) {
        const years = s.items.every((x) => x[1] > 400 && x[1] < 2100);
        const four: [string, number][] = [];
        for (const it of shuffle(s.items)) if (four.length < 4 && four.every((o) => o[0] !== it[0] && (years ? Math.abs(o[1] - it[1]) >= 4 : s.unit === 'číslo' ? Math.abs(o[1] - it[1]) >= 2 : Math.max(o[1], it[1]) / Math.max(0.0001, Math.min(o[1], it[1])) > 1.25))) four.push(it);
        if (four.length === 4) this.mark(sk(s)), out.push({ key: '', q: s.q, items: four.sort((a, b) => a[1] - b[1]).map(([name, v]) => [name, years || !s.unit ? String(v) : s.unit === 'číslo' ? `${v}.` : `${fmt(v)} ${s.unit}`]) });
      } else {
        const o = ready.pop() ?? this.oldest(orders, (x) => hash(x.q + x.items[0]![0]))[0]!;
        this.mark(hash(o.q + o.items[0]![0]));
        out.push({ key: '', q: o.q, items: o.items as [string, string][] });
      }
    }
    return out;
  }

  takeGuesses(n: number): GuessTask[] {
    // Nejdřív náhodné téma, pak otázka, aby převahu neměla témata s nejvíc letopočty.
    // Letopočty se střídají s délkami, výškami a počty, aby se pořád nehádal rok.
    const split = (years: boolean, left: boolean) => { const by = new Map<number | string, BankData['guesses']>(); for (const g of this.data.guesses) if ((g[3] === 'rok') === years && (!left || !this.used.has(hash(g[1])))) by.set(g[0], [...(by.get(g[0]) ?? []), g]); return [...by.values()]; };
    // Co ještě nepadlo, má přednost; až dojdou čísla, hádají se roky.
    const piles = [split(false, true), split(true, true)], orders: BankData['guesses'][][] = [[], []], start = rnd(2);
    if (!piles[0]!.length && !piles[1]!.length) { piles[0] = split(false, false); piles[1] = split(true, false); }
    return Array.from({ length: n }, (_, i) => {
      const side = piles[(i + start) % 2]!.length ? (i + start) % 2 : (i + start + 1) % 2;
      if (!orders[side]!.length) orders[side] = shuffle(piles[side]!);
      const list = orders[side]!.pop()!, fresh = list.filter((g) => !this.used.has(hash(g[1])));
      const from = fresh.length ? fresh : this.oldest(list, (g) => hash(g[1])), [, q, value, unit] = from[rnd(from.length)]!;
      this.mark(hash(q));
      if (unit === 'rok') {
        const wide = value > 1850 ? 90 : value > 1400 ? 300 : 600;
        const max = Math.min(2026, value + Math.round(wide * (0.15 + Math.random() * 0.7)));
        return { q, value, unit: '', min: max - wide, max, step: 1 };
      }
      const size = 10 ** Math.floor(Math.log10(value));
      const max = Math.ceil((value * (1.3 + Math.random() * 1.5)) / size) * size;
      // Do dvaceti tisíc jde posuvník po jedné, výš hruběji. Přesné číslo se dá vždycky napsat.
      return { q, value, unit, min: 0, max, step: max <= 20000 ? 1 : 10 ** Math.max(0, Math.floor(Math.log10(max)) - 3) };
    });
  }

  /** Klíče k uložení; pamatuje si zhruba posledních 8 000 otázek. */
  history(): string[] { return [...this.used].slice(-8000); }
}
