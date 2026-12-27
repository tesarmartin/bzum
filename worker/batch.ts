// Seznam všeho, co moderátor může říct bez jmen hráčů. Pořadí: hlášky, vlastní otázky, malá témata, zbytek.
import { L, STATIC } from '../src/game/lines.ts';

export interface BankFile {
  topics: { id: string; name: string }[];
  q: [topic: number, group: number, q: string, ...rest: string[]][];
  guesses: [unknown, string, number, string][];
  claims: [unknown, number, number, string, string, number?][];
  orders?: { q: string }[];
  series: { q: string }[];
}

export function script(bank: BankFile): string[] {
  const out = new Set<string>();
  const put = (t: string) => { const x = t.trim(); if (x && x.length <= 300) out.add(x); };
  put('Zkouška mikrofonu. Raz, dva, tři.');
  for (const list of Object.values(STATIC)) for (const t of list) put(t);
  for (const { name } of bank.topics) for (const t of L.categoryAll(name)) put(t);
  for (const o of [...(bank.orders ?? []), ...bank.series]) put(o.q);
  const claim = (c: BankFile['claims'][number]) => { put(c[3]); if (!c[2]) put(c[4]); };
  bank.claims.filter((c) => c[5]).forEach(claim);
  bank.guesses.forEach((g) => put(g[1]));
  // Hra losuje téma, ne otázku, takže malá témata padají častěji a mají přednost.
  const by = bank.topics.map((_, t) => bank.q.filter((r) => r[0] === t)).sort((a, b) => a.length - b.length);
  for (const rows of by) for (const r of rows) put(r[2]);
  bank.claims.filter((c) => !c[5]).forEach(claim);
  return [...out];
}

/** Ceny Azure v dolarech za milion znaků; jen pro odhad na obrazovce. */
export const price = (voice: string) => (voice.includes('MAI-') ? 22 : 15);
