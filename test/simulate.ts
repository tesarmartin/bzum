// Odehraje celé hry s boty bez prohlížeče a kontroluje pravidla. Spuštění: npm test
import { readFileSync } from 'node:fs';
import { Game } from '../src/game/engine.ts';
import { DEFAULT_COUNTS as NORMAL, minutes, plan, ROUNDS, roundsIn, type Counts } from '../src/game/rounds.ts';
import type { BankData } from '../src/game/bank.ts';
import { LocalHub } from '../src/net/link.ts';
import { TRACK, type PhoneView, type ToPhone } from '../src/game/types.ts';

/** Pro kontrolu pravidel se hrají všechna kola najednou. */
const DEFAULT_COUNTS: Counts = { ...NORMAL, total: 16 };
const data = { ...JSON.parse(readFileSync('public/otazky.json', 'utf8')), kids: JSON.parse(readFileSync('public/deti.json', 'utf8')), looks: JSON.parse(readFileSync('public/ukazky.json', 'utf8')) } as BankData;
const silent = { play() {}, buzz() {}, tick() {}, music() {} };
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise<void>((r) => setImmediate(r)); };
const fail = (m: string) => { console.error('CHYBA:', m); process.exit(1); };

// Tvrzení: vyvážené pravdy a lži, celé věty, každá lež má správné znění.
{
  const { Bank } = await import('../src/game/bank.ts');
  for (const bank of [new Bank(data), new Bank()]) for (let i = 0; i < 300; i++) {
    bank.newGame();
    const c = bank.takeClaims(6), yes = c.filter((x) => x.yes).length;
    if (yes !== 3 || new Set(c.map((x) => x.text)).size !== 6) fail(`tvrzení nejsou vyvážená nebo se opakují: ${yes} pravd`);
    if (c.some((x) => !/[.!]$/.test(x.text) || !x.cat || x.yes !== (x.text === x.fix))) fail('tvrzení nesedí se správným zněním');
  }
}

// Styl otázek se v jednom kole střídá: „nejstarší/nejtěžší“ ani jiný styl nesmí převládnout a nic se neopakuje.
{
  const { Bank, styleOf } = await import('../src/game/bank.ts');
  let worst = 0, twice = 0;
  for (let i = 0; i < 400; i++) {
    const bank = new Bank(data), t = [null, 'svetovy-film', 'zvirata', 'svetove-dejiny', 'pivo-hospoda', 'cesky-sport'][i % 6]!;
    const q = [...bank.take(5, t), ...bank.take(5, t), ...bank.take(5, t)];
    if (new Set(q.map((x) => x.q + x.opts[x.correct])).size !== 15) fail(`otázka se ve hře opakovala: ${t}`);
    for (let k = 0; k < 15; k += 5) worst = Math.max(worst, q.slice(k, k + 5).filter((x) => styleOf(x.q) === 'srovnání').length);
    for (let k = 1; k < 15; k++) if (styleOf(q[k]!.q) === styleOf(q[k - 1]!.q)) twice++;
    const g = bank.takeGuesses(4);
    if (g.filter((x) => x.unit === '').length !== 2) fail('letopočty se u tipování nestřídají');
  }
  if (worst > 2) fail(`v jednom kole bylo ${worst} srovnávacích otázek`);
  console.log(`Srovnávacích otázek v pětici nejvýš ${worst}, stejný styl hned po sobě ${twice}× z 5600.`);
}

// Postřeh: možnosti naskakují po jedné, takže žádná otázka nesmí chtít jejich porovnání.
{
  const { Bank, compares } = await import('../src/game/bank.ts');
  if (!compares('Který z těchto filmů je nejnovější?') || !compares('Kdo z nich se narodil jako první?') || compares('Která řeka je v Česku nejdelší?') || compares('Které z těchto měst leží v Africe?')) fail('špatně poznané srovnávací otázky');
  const bank = new Bank(data);
  for (let i = 0; i < 1500; i++) { bank.newGame(); for (const q of bank.take(5, null, false, compares)) if (compares(q.q)) fail(`srovnávací otázka v postřehu: ${q.q}`); }
  // Souboj bzučáků: možnosti se ukážou až po zabzučení, otázka musí jít zodpovědět bez nich, a to v každém tématu.
  const full = new Bank(data), offered = new Set(Array.from({ length: 400 }, () => full.categories([], full.blind)).flat().map((c) => c.id));
  if (offered.size < data.topics.length - 4) fail(`do souboje bzučáků zbylo jen ${offered.size} témat`);
  console.log('Do souboje bzučáků se nehodí:', data.topics.filter((x) => !offered.has(x.id)).map((x) => x.name).join(', '));
  for (const t of data.topics.filter((x) => offered.has(x.id))) { const bank = new Bank(data); for (const q of bank.take(8, t.id, false, bank.blind)) if (bank.blind(q.q) || q.cat !== t.name) fail(`otázka závislá na možnostech v souboji bzučáků: ${q.q}`); }
}

// Napříč hrami se nic neopakuje, dokud je z čeho brát, a téma bez nových otázek se nenabídne.
{
  const { Bank } = await import('../src/game/bank.ts');
  let used: string[] = []; const heard = new Set<string>();
  const once = (k: string) => { if (heard.has(k)) fail(`opakování mezi hrami: ${k}`); heard.add(k); };
  for (let g = 0; g < 30; g++) {
    const bank = new Bank(data, used); bank.newGame();
    for (let i = 0; i < 4; i++) for (const q of bank.take(5, null)) once(q.q + q.opts[q.correct]);
    for (let i = 0; i < 3; i++) for (const q of bank.take(5, bank.categories([])[0]!.id)) once(q.q + q.opts[q.correct]);
    for (const x of bank.takeGuesses(4)) once(x.q);
    for (const c of bank.takeClaims(6)) once(c.text);
    used = bank.history();
  }
}

// Program hry: první a poslední kolo stojí, zbytek se losuje a postupně se vystřídá všechno.
{
  const seen = new Set<string>(); let last: ReturnType<typeof plan> = [];
  for (let i = 0; i < 60; i++) {
    const p = plan(NORMAL, last), r = p.filter((x) => x !== 'vote' && x !== 'podium');
    if (r[0] !== 'fast' || r.at(-1) !== 'race' || p.at(-1) !== 'podium' || r.length !== 10 || roundsIn(NORMAL) !== 10 || new Set(r).size !== 10) fail(`špatný program ${p}`);
    if (last.length && ROUNDS.some((x) => !r.includes(x.id) && !last.includes(x.id))) fail('kolo vynechané dvakrát po sobě');
    r.forEach((x) => seen.add(x)); last = p;
  }
  for (let i = 0; i < 4000; i++) {
    const c = { ...NORMAL, total: 1 + (i % 10) }, players = 2 + (i % 3), r = plan(c, [], false, players).filter((x) => x !== 'vote' && x !== 'podium');
    if ((r.includes('steal') || r.includes('pie') || r.includes('sabotage')) && players < 3) fail('zlodějna, dorty nebo sabotáže ve dvou');
    if (r.includes('bet') && r.indexOf('bet') < 4) fail(`sázky už v ${r.indexOf('bet') + 1}. kole`);
    if (r[0] !== 'fast' || r.at(-1) !== 'race' || new Set(r).size !== r.length || r.length !== Math.max(2, Math.min(c.total, players < 3 ? 13 : 16))) fail(`špatný program: ${r}`);
  }
  if (seen.size !== ROUNDS.length) fail('některé kolo se nikdy nevylosuje');
  if (plan({ ...NORMAL, total: 1 }).filter((x) => x !== 'vote' && x !== 'podium').join() !== 'fast,race') fail('nejkratší hra');
}

let benched = 0;
/** Kolikrát v Postřehu padly všechny tři špatné možnosti a rovnou se ukázala správná. */
let three = 0;
async function play(n: number, chaos: boolean, counts: Counts = DEFAULT_COUNTS, big = true) {
  let talk = 0;
  const hub = new LocalHub();
  const seen = new Set<string>(), said: string[] = [];
  const game = new Game(hub, { speak: async (t) => { said.push(t); talk += 700 + t.length * 65; }, cancel() {}, prefetch() {} }, silent, { data: big ? data : undefined, counts });
  let sure = 0;
  game.subscribe(() => {
    const c = game.getState().scene;
    if (c.k !== 'hunt' || c.mode !== 'snap' || new Set(c.tried.map((t) => t.i)).size < 3) return;
    if (c.phase === 'listen') fail('po třech špatných se pořád hádá');
    if (c.phase === 'nobody' && sure !== c.id) { sure = c.id; three++; }
  });
  const shown = new Set<string>();
  const views = new Map<string, PhoneView>();
  const links = Array.from({ length: n }, (_, i) => {
    const l = hub.phone(`p${i}`);
    l.onMsg = (m: ToPhone) => {
      if (m.t !== 'view') return;
      const sc = m.v.screen;
      if (sc.k === 'answer' && !shown.has(`${i}-${sc.id}`)) {
        shown.add(`${i}-${sc.id}`);
        if (sc.picked !== null && !chaos) fail('nová otázka začíná s odpovědí z minulé');
      }
      views.set(`p${i}`, m.v);
      if (JSON.stringify(m.v).includes('correct')) fail('mobil vidí správnou odpověď');
      if (sc.k === 'vote' && !sc.round) fail('při hlasování není vidět, jaké kolo přijde');
      const c = game.state.scene, mk = game.state.marks;
      if (c.k === 'question' && c.mode === 'pie' && mk && (mk.n[i + 1] ?? 0) >= mk.max) { benched++; if (sc.k === 'answer' || c.answered.includes(i + 1)) fail('vyřazený z dortové bitvy pořád odpovídá'); }
    };
    l.send({ t: 'hello', name: ['Petr', 'Jana', 'Rychlík', 'Petr'][i % 4]! + (i > 3 ? i : ''), avatar: 2, buzz: i % 8 });
    return l;
  });
  await flush();
  if (new Set(game.state.players.map((p) => p.name)).size !== n || new Set(game.state.players.map((p) => p.avatar)).size !== n) fail('jména a kostýmy se nesmí opakovat');
  links[0]!.send({ t: 'chief', cmd: 'start' });
  // Lidé mají nejvýš deset kol, zkouška projede všechna.
  if (counts === DEFAULT_COUNTS) { await flush(); game.show = plan(NORMAL, [], true, n); }
  if (counts.age) { await flush(); game.show = plan(counts, [], true, n); for (const x of ['bet', 'order', ...(counts.age === 9 ? ['steal', 'sabotage', 'snap', 'slow'] : [])]) if (game.show.includes(x as never)) fail(`${x} v dětské hře`); }
  const kid = counts.age ? data.kids![counts.age]! : null, kidq = kid && new Set([...kid.q.map((x) => x[2]), ...kid.claims.map((x) => x[3]), ...kid.guesses.map((x) => x[1]), ...data.looks!.filter((x) => x.ages.includes(counts.age)).map((x) => x.q)]), was = new Map<number, number>();
  const acted = new Map<string, string>();
  let bomb = 0, passes = 0, steps = 0, off = -1;
  while (game.step < game.show.length) {
    if (++steps > 200000) fail(`hra se zasekla ve scéně ${game.state.scene.k}`);
    await flush();
    seen.add(game.state.scene.k);
    const b = game.state.scene;
    if (kidq) {
      if ('q' in b && b.q && !kidq.has(b.q)) fail(`v dětské hře otázka pro dospělé: ${b.q}`);
      if (!game.show.includes('steal')) for (const p of game.state.players) { if (p.score < (was.get(p.seat) ?? 0)) fail('dětem se strhávají body'); was.set(p.seat, p.score); }
    }
    if (b.k === 'bomb' && !chaos) { // bomba musí jít po řadě, nikoho nepřeskočit a po výbuchu pokračovat dalším
      if (bomb && b.holder !== bomb && b.holder !== (bomb % n) + 1) fail(`bomba přeskočila z místa ${bomb} na ${b.holder}`);
      if (bomb && b.holder !== bomb) passes++;
      bomb = b.holder;
    }
    if (chaos && steps % 97 === 0) { // náhodné výpadky mobilů
      if (off >= 0) { hub.phone(`p${off}`).onMsg = links[off]!.onMsg; hub.onPresence(`p${off}`, true); off = -1; }
      else { off = Math.floor(Math.random() * n); hub.onPresence(`p${off}`, false); }
    }
    for (const [i, l] of links.entries()) {
      const v = views.get(`p${i}`)!, s = v.screen, key = JSON.stringify(s);
      if (i === off || acted.get(`p${i}`) === key || Math.random() < 0.9) continue;
      acted.set(`p${i}`, key);
      const r = (x: number) => Math.floor(Math.random() * x);
      if (s.k === 'vote') l.send(Math.random() < 0.05 ? { t: 'joker', cat: r(4) } : { t: 'vote', cat: r(4) });
      if (s.k === 'answer') { l.send({ t: 'answer', id: s.id, i: Math.random() < 0.6 ? game.peekCorrect() : r(s.opts.length), ms: 1 }); l.send({ t: 'answer', id: s.id, i: 9, ms: -5 }); }
      if (s.k === 'buzzer' && !s.locked) l.send({ t: 'press', id: s.id, ms: 5 });
      if (s.k === 'bet') { l.send({ t: 'bet', amount: 99999 }); l.send({ t: 'bet', amount: s.amounts[r(s.amounts.length)]! }); }
      if (s.k === 'guess' && !s.done) l.send({ t: 'guess', id: s.id, value: s.min + r(s.max - s.min) });
      if (s.k === 'aim' && s.targets.length < 2) fail('terč běhá po jediném soupeři');
      if (s.k === 'aim') l.send({ t: 'target', seat: s.targets[r(s.targets.length)]!.seat });
      if (s.k === 'target') l.send({ t: 'target', seat: s.targets[r(s.targets.length)]!.seat });
      if (s.k === 'sabotage') l.send(s.fx.length ? { t: 'sabotage', fx: s.fx[r(s.fx.length)]!, seat: s.targets[r(s.targets.length)]?.seat ?? 0 } : { t: 'sabotage', fx: null, seat: 0 });
      if (s.k === 'order' && !s.done) l.send({ t: 'order', id: s.id, order: [2, 0, 1, 3] });
    }
    game.tick(100);
  }
  for (const k of counts === DEFAULT_COUNTS ? ['vote', 'question', 'buzzer', 'bomb', 'bet', 'guess', ...(n > 2 && !chaos ? ['steal', 'pie', 'sabotage'] : []), 'order', 'dare', 'hunt', 'scores', 'podium'] : ['podium']) if (!seen.has(k)) fail(`chybí scéna ${k}`);
  if (n < 3 && (seen.has('steal') || seen.has('pie') || seen.has('sabotage'))) fail('zlodějna, dorty nebo sabotáže ve dvou');
  if (!chaos && counts === DEFAULT_COUNTS && !passes) fail('bomba se nepohnula');
  if (game.state.players.some((p) => p.score < 0 || p.pos < 0)) fail('záporné skóre');
  const w = game.ranking()[0]!;
  console.log(`${String(n).padStart(2)} hráčů${big ? '' : ' malá banka'}${chaos ? ' + výpadky' : ''}: asi ${Math.round((game.clock.now + talk) / 60000)} min (odhad ve hře ${minutes(counts)}), hlášek ${said.length}, vítěz ${w.name} ${w.pos}/${TRACK} m`);
  return said;
}

let sample: string[] = [];
for (const n of [2, 3, 4, 8, 12]) sample = await play(n, false);
for (let i = 0; i < 6; i++) await play(4, true);
await play(3, false, { ...Object.fromEntries(ROUNDS.map((r) => [r.id, r.id === 'truth' || r.id === 'order' ? 1 : 0])), total: 10 } as Counts);
await play(4, false, { ...Object.fromEntries(ROUNDS.map((r) => [r.id, r.max])), total: 16 } as Counts);
await play(4, false, DEFAULT_COUNTS, false);
for (const age of [13, 9] as const) if (data.kids![age]) for (const n of [2, 5]) {
  const c = { ...DEFAULT_COUNTS, age }, said = await play(n, false, c);
  await play(n, true, c); await play(n, false, { ...c, steal: 0 });
  if (said.some((x) => /kecám|Žádné kecy|okrademe|neumí ten vedle|plakala/.test(x))) fail('hláška pro dospělé v dětské hře');
  if (process.argv.includes(`--deti${age}`)) console.log(said.join('\n'));
}
if (process.argv.includes('--say')) console.log(sample.join('\n'));
for (let i = 0; i < 6; i++) await play(6, false, { ...Object.fromEntries(ROUNDS.map((r) => [r.id, r.id === 'snap' ? r.max : 0])), total: 3 } as Counts);
console.log(`Postřeh po třech chybách rovnou ukázal správnou: ${three}×`);
if (!benched) fail('dortová bitva nikoho nevyřadila');
console.log('Vše v pořádku.');
