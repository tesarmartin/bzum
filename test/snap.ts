// Postřeh: když nikdo nebzučí, proběhnou všechny možnosti dvakrát a teprve potom se ukáže řešení.
// Tipni číslo: na každou odpověď do dvaceti tisíc jde posuvník nastavit přesně.
import { Game } from '../src/game/engine.ts';
import { Bank } from '../src/game/bank.ts';
import { LocalHub } from '../src/net/link.ts';

const fail = (m: string) => { console.error('CHYBA:', m); process.exit(1); };
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise<void>((r) => setImmediate(r)); };
const hub = new LocalHub();
const game = new Game(hub, { speak: async () => {}, cancel() {}, prefetch() {} }, { play() {}, buzz() {}, tick() {}, music() {} }, {});
for (let i = 0; i < 3; i++) hub.phone(`hrac-${i}`).send({ t: 'hello', name: `Hráč ${i}`, avatar: i, buzz: i });
await flush();
let done = false, solved = 0, was: unknown = null, seen: string[] = [];
void game.snap().then(() => { done = true; });
for (let i = 0; i < 20000 && !done; i++) {
  game.tick(50); await flush();
  const s = game.state.scene;
  if (s.k !== 'hunt' || s === was) continue;
  was = s;
  if (s.phase === 'listen' && s.show && s.show !== seen[seen.length - 1]) seen.push(s.show);
  if (s.phase === 'nobody' && seen.length) {
    if (seen.length !== 8 || new Set(seen.slice(0, 4)).size !== 4 || new Set(seen.slice(4)).size !== 4) fail(`možnosti proběhly takhle: ${seen.join(', ')}`);
    solved++; seen = [];
  }
}
if (!done || solved !== game.counts.snap) fail(`kolo nedoběhlo (${solved})`);
let n = 0;
for (let k = 0; k < 60; k++) for (const g of new Bank().takeGuesses(5)) { n++; if (g.value <= 7000 && g.step !== 1) fail(`${g.q}: krok ${g.step}`); if (g.max < g.value) fail(`${g.q}: mimo rozsah`); }
console.log(`Postřeh běží dvakrát, tipy jdou zadat přesně (${n} otázek).`);
process.exit(0);
