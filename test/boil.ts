// Bod varu: hraje se bez omezení počtu otázek, dokud někdo nedojde na osmý stupeň. Když nikdo neodpovídá, kolo se nezasekne.
import { Game } from '../src/game/engine.ts';
import { LocalHub } from '../src/net/link.ts';
import { BOIL } from '../src/game/rounds.ts';
import { TRACK, type ToPhone } from '../src/game/types.ts';

const fail = (m: string) => { console.error('CHYBA:', m); process.exit(1); };
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise<void>((r) => setImmediate(r)); };
/** Každý hráč odpoví správně jen na každou `every`-tou otázku; nula znamená, že neodpovídá vůbec. */
async function play(every: number, round: 'boil' | 'race' = 'boil') {
  const hub = new LocalHub();
  const game = new Game(hub, { speak: async () => {}, cancel() {}, prefetch() {} }, { play() {}, buzz() {}, tick() {}, music() {} }, {});
  let back = 0, was: number[] = [];
  let asked = 0, top = 0, last = -1;
  for (let i = 0; i < 3; i++) {
    const l = hub.phone(`hrac-${i}`);
    let mine = -1;
    l.onMsg = (m: ToPhone) => {
      if (m.t !== 'view') return;
      const s = m.v.screen;
      if (s.k !== 'answer' || s.id === mine) return;
      mine = s.id;
      if (s.id !== last) { last = s.id; asked++; }
      const right = game.peekCorrect();
      if (every) l.send({ t: 'answer', id: s.id, i: asked % every ? (right + 1) % 4 : right, ms: 100 + i });
    };
    l.send({ t: 'hello', name: `Hráč ${i}`, avatar: i, buzz: i });
  }
  await flush();
  let done = false;
  void game[round]().then(() => { done = true; });
  for (let i = 0; i < 60000 && !done; i++) { game.tick(50); await flush(); const pos = game.state.players.map((p) => p.pos); if (asked > 15 && pos.some((x, k) => x < (was[k] ?? 0))) back++; was = pos; top = Math.max(top, ...Object.values(game.state.marks?.n ?? {})); }
  if (!done) fail('kolo neskončilo');
  return { asked, top, back, far: Math.max(...game.state.players.map((p) => p.pos)) };
}
const a = await play(1), b = await play(5), c = await play(0);
if (a.top !== BOIL || a.asked !== 4) fail(`samé správné: ${JSON.stringify(a)}`);
if (b.top !== BOIL || b.asked !== 20) fail(`každá pátá správně: ${JSON.stringify(b)}`);
if (c.asked !== 5) fail(`nikdo neodpovídá: ${JSON.stringify(c)}`);
const g = await play(4, 'race');
if (g.far < TRACK || g.back || g.asked <= 15) fail(`couvání: ${JSON.stringify(g)}`);
const d = await play(1, 'race'), e = await play(2, 'race'), f = await play(0, 'race');
if (d.far < TRACK || e.far < TRACK || e.asked <= 12 || f.asked !== 5) fail(`finále: ${JSON.stringify([d, e, f])}`);
console.log(`Finále se běží až do cíle, tady ${e.asked} otázek.`);
console.log(`Bod varu se hraje do ${BOIL}, klidně i dvacet otázek.`);
process.exit(0);
