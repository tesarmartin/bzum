// Souboj bzučáků: pět hráčů, všichni odpovídají špatně. Po třetí chybě se ukáže řešení a jde se dál.
import { Game } from '../src/game/engine.ts';
import { LocalHub } from '../src/net/link.ts';
import type { ToPhone } from '../src/game/types.ts';

const fail = (m: string) => { console.error('CHYBA:', m); process.exit(1); };
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise<void>((r) => setImmediate(r)); };
const hub = new LocalHub();
const game = new Game(hub, { speak: async () => {}, cancel() {}, prefetch() {} }, { play() {}, buzz() {}, tick() {}, music() {} }, {});
const tried = new Map<number, number[]>();
for (let i = 0; i < 5; i++) {
  const l = hub.phone(`hrac-${i}`);
  let last = '';
  l.onMsg = (m: ToPhone) => {
    if (m.t !== 'view') return;
    const s = m.v.screen, key = `${s.k}${'id' in s ? s.id : ''}`;
    if (key === last) return;
    last = key;
    if (s.k === 'buzzer' && !s.locked) l.send({ t: 'press', id: s.id, ms: 100 });
    if (s.k === 'answer') {
      const bad = s.bad ?? [], right = game.peekCorrect();
      for (const i of bad) l.send({ t: 'answer', id: s.id, i, ms: 50 }); // vyřazenou možnost hra nesmí vzít
      const i = [0, 1, 2, 3].find((x) => x !== right && !bad.includes(x));
      if (i === undefined) return fail('hraje se dál, i když zbývá jen správná odpověď');
      tried.set(s.id, [...(tried.get(s.id) ?? []), i]);
      l.send({ t: 'answer', id: s.id, i, ms: 60 });
    }
  };
  l.send({ t: 'hello', name: `Hráč ${i}`, avatar: i, buzz: i });
}
await flush();
for (const p of game.state.players) p.score = 5000;
let done = false, solved = 0, was = '';
void game.buzzer().then(() => { done = true; });
for (let i = 0; i < 20000 && !done; i++) {
  game.tick(50); await flush();
  const s = game.state.scene;
  if (s.k !== 'buzzer') continue;
  const key = `${s.id}${s.phase}${s.out.length}`;
  if (key === was) continue;
  was = key;
  if (s.phase === 'nobody') { solved++; if (s.bad.length !== 3 || s.out.length !== 3 || s.correct === null || s.bad.includes(s.correct)) fail(`řešení po ${s.bad.length} chybách`); }
}
if (!done || solved !== game.counts.buzzer) fail(`kolo nedoběhlo (${solved} řešení)`);
if ([...tried.values()].some((x) => x.length !== 3 || new Set(x).size !== 3)) fail('špatný počet pokusů');
// Chyby stojí 400, 300 a 200 bodů.
const lost = game.state.players.reduce((s, p) => s + 5000 - p.score, 0);
if (lost !== 900 * solved) fail(`chyby stály ${lost} místo ${900 * solved}`);
// Bez přihlášení se možnosti ukážou tři vteřiny po dočtení a kolo jede dál.
{
  const h2 = new LocalHub(), g2 = new Game(h2, { speak: async () => {}, cancel() {}, prefetch() {} }, { play() {}, buzz() {}, tick() {}, music() {} }, {});
  let shut = 0, open = 0, end = false, leak = false;
  for (let i = 0; i < 2; i++) { const l = h2.phone(`tichy-${i}`); l.onMsg = (m: ToPhone) => { if (m.t === 'view' && m.v.stage?.scene.k === 'buzzer') { const c = m.v.stage.scene; if (c.phase === 'listen' && !c.open && c.opts.length) leak = true; } }; l.send({ t: 'hello', name: `Tichý ${i}`, avatar: i, buzz: i, remote: true }); }
  await flush();
  void g2.buzzer().then(() => { end = true; });
  for (let i = 0; i < 20000 && !end; i++) { g2.tick(50); await flush(); const s = g2.state.scene; if (s.k === 'buzzer' && s.no === 1 && s.phase === 'listen') { if (s.open) open += 50; else shut += 50; } }
  if (!end || leak || Math.abs(shut - 3000) > 300 || Math.abs(open - 9000) > 300) fail(`schované ${shut} ms, vidět ${open} ms, únik ${leak}`);
}
console.log('Souboj bzučáků: možnosti jsou tři vteřiny schované, chyby stojí 400, 300 a 200, po třech se ukáže řešení.');
process.exit(0);
