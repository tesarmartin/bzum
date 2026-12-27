// Počítačoví soupeři. Úroveň i číslo jsou schované v `pid`: „#zkuseny-3“. Křížek mobil použít nemůže, server ho odmítne.
export type BotLevel = 'zacatecnik' | 'pohodar' | 'zkuseny' | 'genius';
export interface LevelInfo {
  id: BotLevel; name: string; hint: string;
  /** Pravděpodobnost, že odpověď ví. Když neví, hádá. */
  skill: number;
  /** Násobek doby na rozmyšlenou. */
  delay: number;
  /** Jak často se vůbec odváží zabzučet. */
  brave: number;
}
export const LEVELS: LevelInfo[] = [
  { id: 'zacatecnik', name: 'Začátečník', hint: 'spíš hádá a je pomalý', skill: 0.15, delay: 1.45, brave: 0.4 },
  { id: 'pohodar', name: 'Pohodář', hint: 'ví zhruba polovinu', skill: 0.4, delay: 1.1, brave: 0.6 },
  { id: 'zkuseny', name: 'Zkušený', hint: 'většinou se trefí', skill: 0.66, delay: 0.85, brave: 0.78 },
  { id: 'genius', name: 'Génius', hint: 'skoro nechybuje a je rychlý', skill: 0.9, delay: 0.6, brave: 0.92 },
];
/** Jména, která moderátor umí skloňovat. */
export const BOT_NAMES = ['Franta', 'Božena', 'Tonda', 'Ludmila', 'Bohouš', 'Blanka', 'Jarda', 'Olga', 'Standa', 'Linda', 'Libor', 'Helena'];

export const isBot = (pid: string) => pid.startsWith('#');
export const botLevel = (pid: string): LevelInfo | null => (isBot(pid) ? (LEVELS.find((l) => pid.startsWith(`#${l.id}-`)) ?? LEVELS[1]!) : null);
