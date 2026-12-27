// Pořadí a délka kol. Výchozí počty změníš tady, pro konkrétní večer i přímo ve hře (Nastavit kola).
export type RoundId = 'fast' | 'truth' | 'buzzer' | 'bomb' | 'bet' | 'guess' | 'sabotage' | 'steal' | 'order' | 'race';
export type Counts = Record<RoundId, number>;

export interface Round {
  id: RoundId; name: string;
  /** Co se počítá: otázky, bomby… */
  unit: string;
  count: number; max: number;
  /** Hlasuje se před kolem o tématu? Ostatní kola míchají všechna témata. */
  vote: boolean;
  /** Odhad sekund: na jednu otázku a na úvod s vyhodnocením. */
  each: number; fixed: number;
}

export const ROUNDS: Round[] = [
  { id: 'fast', name: 'Rychlé prsty', unit: 'počet otázek', count: 5, max: 15, vote: true, each: 19, fixed: 45 },
  { id: 'truth', name: 'Pravda, nebo lež', unit: 'počet otázek', count: 6, max: 15, vote: false, each: 16, fixed: 30 },
  { id: 'buzzer', name: 'Souboj bzučáků', unit: 'počet otázek', count: 5, max: 15, vote: true, each: 17, fixed: 45 },
  { id: 'bomb', name: 'Horká brambora', unit: 'počet bomb', count: 2, max: 6, vote: true, each: 45, fixed: 50 },
  { id: 'bet', name: 'Vsaď si', unit: 'počet otázek', count: 3, max: 10, vote: false, each: 28, fixed: 30 },
  { id: 'guess', name: 'Tipni číslo', unit: 'počet otázek', count: 3, max: 10, vote: false, each: 28, fixed: 30 },
  { id: 'sabotage', name: 'Sabotáže', unit: 'počet otázek', count: 4, max: 10, vote: true, each: 36, fixed: 50 },
  { id: 'steal', name: 'Zlodějna', unit: 'počet otázek', count: 4, max: 10, vote: true, each: 26, fixed: 45 },
  { id: 'order', name: 'Seřaď to', unit: 'počet zadání', count: 2, max: 8, vote: false, each: 34, fixed: 30 },
  { id: 'race', name: 'Finálový sprint', unit: 'nejvyšší počet otázek', count: 12, max: 30, vote: false, each: 13, fixed: 70 },
];

export const DEFAULT_COUNTS = Object.fromEntries(ROUNDS.map((r) => [r.id, r.count])) as Counts;

export function cleanCounts(v: unknown): Counts {
  const src = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_COUNTS };
  for (const r of ROUNDS) { const n = src[r.id]; if (typeof n === 'number' && Number.isInteger(n) && n >= 0) out[r.id] = Math.min(n, r.max); }
  return ROUNDS.some((r) => out[r.id] > 0) ? out : { ...DEFAULT_COUNTS };
}

export type Step = 'vote' | RoundId | 'podium';
export function plan(c: Counts): Step[] {
  return [...ROUNDS.filter((r) => c[r.id] > 0).flatMap((r): Step[] => (r.vote ? ['vote', r.id] : [r.id])), 'podium'];
}
export const minutes = (c: Counts) => Math.max(1, Math.round(ROUNDS.reduce((s, r) => s + (c[r.id] ? r.fixed + c[r.id] * r.each : 0), 50) / 60));
