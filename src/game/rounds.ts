// Pořadí a délka kol. Výchozí počty změníš tady, pro konkrétní večer i přímo ve hře (Nastavit kola).
export type RoundId = 'fast' | 'truth' | 'buzzer' | 'bomb' | 'bet' | 'guess' | 'sabotage' | 'steal' | 'order' | 'race' | 'pie' | 'boil' | 'dare' | 'snap' | 'slow' | 'look';
/** Počty otázek v kolech a `total` = kolik kol má jedna hra. */
export type Counts = Record<RoundId | 'total', number> & { /** Pro koho se hraje. */ age: Age };

export interface Round {
  id: RoundId; name: string;
  /** Co se počítá: otázky, bomby… */
  unit: string;
  count: number; max: number;
  /** Počet otázek se nenastavuje, kolo jde jen zapnout a vypnout. */
  endless?: boolean;
  /** Hlasuje se před kolem o tématu? Ostatní kola míchají všechna témata. */
  vote: boolean;
  /** Odhad sekund: na jednu otázku a na úvod s vyhodnocením. */
  each: number; fixed: number;
}

/** Stupeň, na kterém se v Bodu varu vaří. */
export const BOIL = 8;
/** Kolik otázek se ve finále za chybu couvá. */
export const RACE_BACK = 15;

export const ROUNDS: Round[] = [
  { id: 'fast', name: 'Rychlé prsty', unit: 'počet otázek', count: 5, max: 15, vote: false, each: 19, fixed: 30 },
  { id: 'truth', name: 'Pravda, nebo lež', unit: 'počet otázek', count: 6, max: 15, vote: false, each: 16, fixed: 30 },
  { id: 'buzzer', name: 'Souboj bzučáků', unit: 'počet otázek', count: 5, max: 15, vote: true, each: 17, fixed: 45 },
  { id: 'bomb', name: 'Horká brambora', unit: 'počet bomb', count: 2, max: 6, vote: true, each: 45, fixed: 50 },
  { id: 'bet', name: 'Vsaď si', unit: 'počet otázek', count: 3, max: 10, vote: false, each: 28, fixed: 30 },
  { id: 'guess', name: 'Tipni číslo', unit: 'počet otázek', count: 3, max: 10, vote: false, each: 28, fixed: 30 },
  { id: 'sabotage', name: 'Sabotáže', unit: 'počet otázek', count: 4, max: 10, vote: true, each: 36, fixed: 50 },
  { id: 'steal', name: 'Zlodějna', unit: 'počet otázek', count: 4, max: 10, vote: true, each: 26, fixed: 45 },
  { id: 'order', name: 'Seřaď to', unit: 'počet zadání', count: 2, max: 8, vote: false, each: 34, fixed: 30 },
  { id: 'pie', name: 'Dortová bitva', unit: 'nejvyšší počet otázek', count: 6, max: 12, vote: true, each: 25, fixed: 45 },
  { id: 'boil', name: 'Bod varu', unit: 'hraje se, dokud se někdo neuvaří', count: 1, max: 1, endless: true, vote: true, each: 190, fixed: 45 },
  { id: 'dare', name: 'Hoď to na druhého', unit: 'nejnižší počet otázek', count: 6, max: 12, vote: false, each: 24, fixed: 30 },
  { id: 'snap', name: 'Postřeh', unit: 'počet otázek', count: 4, max: 10, vote: false, each: 21, fixed: 30 },
  { id: 'slow', name: 'Odkrývačka', unit: 'počet otázek', count: 4, max: 10, vote: false, each: 25, fixed: 30 },
  { id: 'look', name: 'Poznáš to?', unit: 'počet obrázků a ukázek', count: 5, max: 12, vote: false, each: 23, fixed: 30 },
  { id: 'race', name: 'Finálový sprint', unit: 'hraje se, dokud někdo není v cíli', count: 1, max: 1, endless: true, vote: false, each: 150, fixed: 70 },
];

/** Pro koho se hraje: 0 všichni, 13 děti 10 až 13 let, 9 děti 6 až 9 let. */
export type Age = 0 | 13 | 9;
export const AGES: { id: Age; name: string; short: string }[] = [{ id: 0, name: 'Pro všechny', short: 'Všichni' }, { id: 13, name: 'Děti 10 až 13 let', short: '10–13 let' }, { id: 9, name: 'Děti 6 až 9 let', short: '6–9 let' }];
/** Kola, která se v dětské hře nehrají. */
const SKIP: Record<Age, RoundId[]> = { 0: [], 13: ['bet', 'order'], 9: ['bet', 'order', 'steal', 'sabotage', 'snap', 'slow'] };
export const fitsAge = (id: RoundId, age: Age) => !(SKIP[age] ?? []).includes(id);
/** O kolik víc času mají děti. */
export const SLOWER: Record<Age, number> = { 0: 1, 13: 1.25, 9: 1.7 };

/** Tohle kolo hru vždy otevírá a tohle ji vždy končí. Ostatní se losují. */
export const FIRST: RoundId = 'fast', LAST: RoundId = 'race';
export const TOTAL = { min: 1, max: 10, normal: 10 };
export const DEFAULT_COUNTS = { ...Object.fromEntries(ROUNDS.map((r) => [r.id, r.count])), total: TOTAL.normal, age: 0 } as Counts;

export function cleanCounts(v: unknown): Counts {
  const src = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_COUNTS };
  const int = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
  for (const r of ROUNDS) { const n = src[r.id]; if (int(n)) out[r.id] = Math.min(n, r.max); }
  if (int(src.total)) out.total = Math.max(TOTAL.min, Math.min(TOTAL.max, src.total));
  out.age = src.age === 13 || src.age === 9 ? src.age : 0;
  return active(out).length ? out : { ...DEFAULT_COUNTS, age: out.age };
}

export type Step = 'vote' | RoundId | 'podium';
const active = (c: Counts) => ROUNDS.filter((r) => c[r.id] > 0 && fitsAge(r.id, c.age));
const middle = (c: Counts) => active(c).filter((r) => r.id !== FIRST && r.id !== LAST);
/** Kolik prostředních kol se do hry vejde. */
const room = (c: Counts) => Math.max(0, Math.min(middle(c).length, c.total - active(c).filter((r) => r.id === FIRST || r.id === LAST).length));
export const roundsIn = (c: Counts) => active(c).length - middle(c).length + room(c);

const mix = <X>(a: X[]) => a.map((x) => [Math.random(), x] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
/** Tahle kola mají smysl, jen když je z koho vybírat: hrají se od tří hráčů. */
export const CROWD_FROM = 3;
export const needsCrowd = (id: Step | undefined) => id === 'steal' || id === 'pie' || id === 'sabotage';
/** Souboj bzučáků: čím míň možností zbývá, tím méně se dá získat i ztratit. Čtyři 400, tři 300, dvě 200. */
export const buzzWorth = (left: number) => Math.max(2, Math.min(4, left)) * 100;
/** Sázet se dá, až když je co: Vsaď si přijde nejdřív jako páté kolo. */
export const BET_FROM = 5;
/** Program jedné hry: první a poslední kolo jsou dané, mezi nimi náhodný výběr. Kola, která minule nevyšla, mají přednost. */
export function plan(c: Counts, last: Step[] = [], all = false, players = Infinity): Step[] {
  const pick = (id: RoundId) => active(c).filter((r) => r.id === id);
  // Kolik prostředních kol musí být před sázkami.
  const before = BET_FROM - 1 - pick(FIRST).length, size = (n: number) => (all ? n : Math.min(n, room(c)));
  let pool = mix(middle(c)).filter((r) => !needsCrowd(r.id) || players >= CROWD_FROM);
  if (size(pool.length) <= before) pool = pool.filter((r) => r.id !== 'bet');
  // Když má někdo zapnuté jen tohle jedno kolo, tak ať se aspoň hraje.
  if (!pool.length && active(c).length === middle(c).length) pool = middle(c);
  const fresh = pool.filter((r) => !last.includes(r.id)), seen = pool.filter((r) => last.includes(r.id));
  const chosen = mix([...fresh, ...seen].slice(0, size(pool.length)));
  const at = chosen.findIndex((r) => r.id === 'bet');
  if (at >= 0 && at < before && chosen.length > before) { const [bet] = chosen.splice(at, 1); chosen.splice(before + Math.floor(Math.random() * (chosen.length - before + 1)), 0, bet!); }
  return [...[...pick(FIRST), ...chosen, ...pick(LAST)].flatMap((r): Step[] => (r.vote ? ['vote', r.id] : [r.id])), 'podium'];
}
const cost = (c: Counts, r: Round) => r.fixed + c[r.id] * r.each * (1 + ((SLOWER[c.age] ?? 1) - 1) / 2);
export const minutes = (c: Counts) => {
  const mid = middle(c), sum = (l: Round[]) => l.reduce((s, r) => s + cost(c, r), 0);
  return Math.max(1, Math.round((50 + sum(active(c)) - sum(mid) + (mid.length ? (sum(mid) / mid.length) * room(c) : 0)) / 60));
};
