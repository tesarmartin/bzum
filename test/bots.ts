// Jeden člověk proti počítačovým soupeřům: celé hry ve zrychleném čase. Kontroluje, že hra doběhne a úrovně dávají smysl.
import { readFileSync, writeFileSync } from 'node:fs';
import { Game } from '../src/game/engine.ts';
import { LEVELS } from '../src/game/bots.ts';
import type { BankData } from '../src/game/bank.ts';
import type { GameStat, RatingStat } from '../src/game/stats.ts';
import type { PhoneView } from '../src/game/types.ts';
import { Bot, BotCrew } from '../src/net/bot.ts';
import { LocalHub } from '../src/net/link.ts';

const data = JSON.parse(readFileSync('public/otazky.json', 'utf8')) as BankData;
const fail = (m: string) => { console.error('CHYBA:', m); process.exit(1); };
const real = setImmediate;
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise<void>((r) => real(r)); };

// Virtuální hodiny místo skutečných časovačů.
let now = 0, no = 0;
const jobs = new Map<number, { at: number; f: () => void }>();
globalThis.setTimeout = ((f: () => void, ms = 0) => { jobs.set(++no, { at: now + ms, f }); return no; }) as never;
globalThis.clearTimeout = ((id: number) => { jobs.delete(id); }) as never;

const stats: GameStat[] = [];
const ratings: RatingStat[] = [];
let flagId = -1, flags = 0, repeats = 0, reported = 0;
let seenOpen = 0, seenReveal = 0;
/** Hráč na dálku nesmí dostat možnosti ani řešení dřív než televize. */
function check(v: PhoneView) {
  const s = v.stage?.scene;
  if (JSON.stringify(v).includes('0123456789')) fail('mobil dostal cizí tajný klíč');
  // Nahlásit jde jen otázka, která už je vyhodnocená.
  if (v.flag) {
    flags++;
    const live = s && ((s.k === 'question' && !s.reveal) || (s.k === 'buzzer' && ['listen', 'answer', 'wrong'].includes(s.phase)) || (s.k === 'bomb' && s.phase === 'answer') || ((s.k === 'hunt' || s.k === 'dare') && !['right', 'wrong', 'nobody'].includes(s.phase)) || ((s.k === 'guess' || s.k === 'order') && !s.reveal));
    // Nová otázka k nahlášení se smí objevit až s jejím řešením.
    if (v.flag.id !== flagId && live) repeats++;
    flagId = v.flag.id;
  }
  if (!s) return;
  if (s.k === 'question') {
    if (!s.reveal && v.screen.k === 'wait' && !s.open && !s.answered.length && s.opts.length) fail('možnosti před otevřením');
    if (s.mode === 'sabotage' && !s.reveal && s.opts.length) fail('sabotáž prozradila možnosti');
    if (s.reveal) { seenReveal++; if (!s.opts.length) fail('po odhalení chybí možnosti'); } else if (s.opts.length) seenOpen++;
  }
  if (s.k === 'buzzer' && s.phase === 'listen' && !s.out.length && (s.opts.length || s.correct !== null)) fail('bzučáky prozradily možnosti');
  if (s.k === 'buzzer') {
    if (s.bad.length >= s.opts.length - 1 && s.opts.length && (s.phase === 'listen' || s.phase === 'answer')) fail('po třech chybách se hraje dál');
    if (s.bad.includes(s.correct ?? -1) || new Set(s.bad).size !== s.bad.length) fail('vyřazená možnost nesedí');
    if (v.screen.k === 'answer' && v.screen.bad?.join() !== s.bad.join()) fail('mobil neví o vyřazených možnostech');
  }
  if ((s.k === 'buzzer' || s.k === 'bomb') && ['listen', 'answer'].includes(s.phase) && s.correct !== null) fail('řešení předem');
  if (s.k === 'hunt' && ['ready', 'listen'].includes(s.phase) && ((s.opts.length && s.mode === 'snap') || s.correct !== null)) fail('postřeh prozradil možnosti');
  if (s.k === 'hunt' && s.mode === 'slow' && s.phase === 'listen' && s.worth > 260 && s.opts.every((o) => !o.includes('_'))) fail('odkrývačka ukázala odpovědi celé');
  if (s.k === 'dare' && s.phase === 'pick' && s.opts.length) fail('možnosti před výběrem');
  if ((s.k === 'dare' || s.k === 'hunt') && s.phase === 'answer' && s.correct !== null) fail('řešení předem');
  if (s.k === 'podium' && s.shown === 0 && s.order.slice(0, 3).some((x) => x)) fail('vítěz předem');
}

const GAMES = Number(process.env.GAMES ?? 14);
const wins: Record<string, number> = {}, right: Record<string, [number, number]> = {};
for (let g = 0; g < GAMES; g++) {
  const hub = new LocalHub(), crew = new BotCrew(hub);
  let snap: any = null;
  const game = new Game(crew.host, { speak: async () => {}, cancel() {}, prefetch() {} }, { play() {}, buzz() {}, tick() {}, music() {} }, { data, onSnapshot: (s) => { snap = s ?? snap; }, onFlag: () => { reported++; }, onRate: (r) => ratings.push(r), onStat: (x) => stats.push(JSON.parse(JSON.stringify(x))) });
  crew.attach(game);
  game.onBot = (l, n, a) => crew.add(l, n, a);
  const me = hub.phone('clovek-0123456789'), human = new Bot(me, game.peekCorrect, 0.4, 1, 0.6, game.peekOrder, game.peekShown);
  let lastFlag = -1, view: PhoneView | null = null, voted = false;
  me.onMsg = (m) => { if (m.t === 'view') { view = m.v; if (m.v.screen.k === 'vote') voted = true; human.see(m.v); if (m.v.rate) { const id = m.v.rate.id; me.send({ t: 'rate', id: 'jina-hra', stars: 5, good: [], bad: [], note: '' }); me.send({ t: 'rate', id, stars: 9, good: [], bad: [], note: '' }); me.send({ t: 'rate', id, stars: 4, good: [0, 0, 99], bad: [2], best: 'fast', worst: 'nic' as never, note: ' Super ' }); me.send({ t: 'rate', id, stars: 1, good: [], bad: [], note: '' }); } if (m.v.flag && m.v.flag.id !== lastFlag) { lastFlag = m.v.flag.id; me.send({ t: 'flag', id: lastFlag, why: 1 }); me.send({ t: 'flag', id: lastFlag, why: 2 }); me.send({ t: 'flag', id: lastFlag + 1, why: 0 }); } check(m.v); } };
  me.send({ t: 'hello', name: 'Martin', avatar: 0, buzz: 1, remote: true });
  await flush();
  if (game.state.players[0]!.buzz !== 1) fail('ztratil se zvolený bzučák');
  if (game.canStart()) fail('samotný člověk nemá mít co spustit');
  for (const l of LEVELS) me.send({ t: 'bot', add: l.id });
  me.send({ t: 'bot', add: 'nesmysl' });
  await flush();
  if (game.state.players.length !== 5) fail(`čekám 5 hráčů, je jich ${game.state.players.length}`);
  if (g === 0) { // odebrání, plné studio a přednost člověka
    const v = view as PhoneView | null;
    if (v?.bots?.length !== 4 || !v.chief) fail('řídící mobil nevidí soupeře');
    me.send({ t: 'bot', remove: 1 }); await flush();
    if (!game.state.players.some((p) => p.name === 'Martin')) fail('jde odebrat člověka');
    for (let i = 0; i < 12; i++) game.addBot('genius');
    await flush();
    if (game.state.players.length !== 12 || new Set(game.state.players.map((p) => p.name)).size !== 12) fail('plné studio nesedí');
    const late = hub.phone('druhy-0123456789'); late.send({ t: 'hello', name: 'Jana', avatar: 1, buzz: 1 }); await flush();
    if (game.state.players.length !== 12 || !game.state.players.some((p) => p.name === 'Jana')) fail('člověk nedostal místo');
    game.kick(game.state.players.find((p) => p.name === 'Jana')!.seat);
    while (game.state.players.length > 1) game.kick(game.state.players.at(-1)!.seat);
    // Limit hráčů: boti ustoupí, další člověk se nevejde, lidi limit nevyhodí.
    for (let i = 0; i < 5; i++) game.addBot('genius');
    await flush(); me.send({ t: 'limit', max: 3 }); await flush();
    if (game.limit !== 3 || game.state.players.length !== 3) fail('limit nestáhl soupeře');
    game.addBot('genius'); if (game.state.players.length !== 3) fail('soupeř se dostal přes limit');
    for (const [i, n] of ['Eva', 'Jana', 'Petr'].entries()) { hub.phone(`limit-${i}-0123456789`).send({ t: 'hello', name: n, avatar: i + 2, buzz: 1 }); await flush(); }
    if (game.state.players.map((p) => p.name).sort().join() !== 'Eva,Jana,Martin' || game.room() !== 0) fail('limit pustil víc lidí');
    me.send({ t: 'limit', max: 2 }); await flush(); if (game.limit !== 3) fail('limit vyhodil člověka');
    while (game.state.players.length > 1) game.kick(game.state.players.at(-1)!.seat);
    me.send({ t: 'limit', max: 99 }); await flush(); if (game.limit !== 12) fail('limit nad dvanáct');
    // Zveřejněná hra: host ji neřídí, sám ji nezveřejní a po odebrání se nevrátí.
    me.send({ t: 'open', on: true }); await flush();
    if (!game.open) fail('hra nejde zveřejnit');
    const alien = hub.phone('cizi-01234567890'); alien.send({ t: 'hello', name: 'Cizí', avatar: 2, buzz: 1 }); await flush();
    const guest = game.state.players.find((p) => p.name === 'Cizí')!;
    if (!guest?.guest || game.room() !== 10) fail('host se nepřidal správně');
    alien.send({ t: 'open', on: false }); alien.send({ t: 'kick', seat: 1 }); alien.send({ t: 'chief', cmd: 'start' }); await flush();
    if (!game.open || game.running || game.chief()?.name !== 'Martin') fail('host ovládá cizí hru');
    game.bySeat(1).connected = false;
    if (game.chief()) fail('host převzal hru po odchodu zakladatele');
    game.bySeat(1).connected = true;
    me.send({ t: 'kick', seat: guest.seat }); await flush();
    alien.send({ t: 'hello', name: 'Zpět', avatar: 2, buzz: 1 }); await flush();
    if (game.state.players.length !== 1) fail('odebraný host se vrátil');
    me.send({ t: 'open', on: false }); await flush();
    if (game.open) fail('zveřejnění nejde zrušit');
    for (const l of LEVELS) game.addBot(l.id);
    await flush();
  }
  me.send({ t: 'chief', cmd: 'start' });
  const start = now;
  while (game.step < game.show.length) {
    if (now - start > 3 * 3600_000) fail(`hra se zasekla ve scéně ${game.state.scene.k}`);
    now += 100;
    for (const [id, j] of [...jobs]) if (j.at <= now) { jobs.delete(id); j.f(); }
    game.tick(100);
    await flush();
    if (game.state.scene.k === 'podium' && game.state.scene.awardsShown > 0) break;
  }
  if (!voted) fail('člověk nehlasoval');
  for (const p of game.state.players) {
    const l = p.pid.startsWith('#') ? p.pid.slice(1).split('-')[0]! : 'clovek', r = (right[l] ??= [0, 0]);
    r[0] += p.stats.correct; r[1] += p.stats.answered;
  }
  const best = [...game.state.players].sort((a, b) => b.pos - a.pos || b.score - a.score)[0]!, b = best.pid.startsWith('#') ? best.pid.slice(1).split('-')[0]! : 'clovek';
  wins[b] = (wins[b] ?? 0) + 1;
  if (g === 0) { // obnovení televize uprostřed hry vrátí i soupeře
    const hub2 = new LocalHub(), crew2 = new BotCrew(hub2);
    const again = new Game(crew2.host, { speak: async () => {}, cancel() {}, prefetch() {} }, { play() {}, buzz() {}, tick() {}, music() {} }, { data, snapshot: snap });
    crew2.attach(again); crew2.revive(snap.players.filter((p: any) => p.connected).map((p: any) => p.pid)); await flush();
    if (again.online().length !== 4) fail(`po obnovení je připojeno ${again.online().length} soupeřů místo 4`);
  }
  game.stop(); jobs.clear();
}
const rate = Object.fromEntries(Object.entries(right).map(([k, [c, a]]) => [k, Math.round((c / a) * 100)]));
console.log('Úspěšnost v procentech:', rate, 'výhry:', wins);
if (!(rate.zacatecnik! < rate.pohodar! && rate.pohodar! < rate.zkuseny! && rate.zkuseny! < rate.genius!)) fail('úrovně nejsou seřazené podle obtížnosti');
// Statistiky: jen lidé, úplné a s jednou dohranou dávkou na hru.
const ids = new Set(stats.map((x) => x.id));
if (ids.size !== GAMES) fail(`statistiky mají ${ids.size} her`);
for (const id of ids) {
  const list = stats.filter((x) => x.id === id);
  if (list.filter((x) => x.finished).length !== 1 || list.some((x, i) => x.no !== i + 1)) fail('dávky statistik nesedí');
  if (list.some((x) => x.people.length !== 1 || x.people[0]!.name !== 'Martin' || x.bots.length !== 4)) fail('ve statistikách je bot mezi lidmi');
  if (new Set(list.flatMap((x) => x.questions.map((q) => q.kind))).size < 5) fail('chybí kola');
  if (list.some((x) => x.questions.some((q) => q.answers.length !== 1 || !q.right || q.answers.some((a) => a.part < 0 || a.part > 1 || (a.pick !== null && a.ms === null))))) fail('chybná odpověď ve statistikách');
}
const asked = stats.flatMap((x) => x.questions).filter((q) => !['guess', 'order'].includes(q.kind)), hits = asked.filter((q) => q.answers[0]!.part === 1);
if (asked.length !== stats.filter((x) => x.finished).reduce((s, x) => s + x.people[0]!.answered, 0)) fail('počet odpovědí nesedí se hrou');
if (hits.length !== stats.filter((x) => x.finished).reduce((s, x) => s + x.people[0]!.correct, 0)) fail('počet správných nesedí se hrou');
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(stats));
if (ratings.length !== GAMES || ratings.some((r) => r.stars !== 4 || r.good.join() !== '0' || r.bad.join() !== '2' || r.best !== 'fast' || r.worst || r.note !== 'Super' || !ids.has(r.id))) fail(`zpětná vazba nesedí (${ratings.length})`);
console.log('nahlášeno:', reported, 'z', stats.flatMap((x) => x.questions).length);
if (!flags || repeats || !reported) fail(`nahlášení nesedí (${repeats} před vyhodnocením)`);
if (!seenOpen || !seenReveal) fail('hráč na dálku nic neviděl');
console.log('Soupeři i hra na dálku v pořádku.');
process.exit(0);
