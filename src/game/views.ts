// Převod stavu hry na to, co smí vidět jeden konkrétní mobil.
import { BOIL } from './rounds.ts';
import type { Game } from './engine.ts';
import { points } from './lines.ts';
import { botLevel } from './bots.ts';
import type { PhoneScreen, PhoneView, Player, Scene, Stage, Target } from './types.ts';

/** Hlasování se počítá ke kolu za ním, stejně jako na televizi. */
function roundOf(g: Game): PhoneView['round'] {
  if (!g.running || g.state.scene.k === 'podium') return null;
  const real = (x: string) => x !== 'vote' && x !== 'podium', all = g.show.filter(real).length, on = g.show[g.step];
  if (!on || on === 'podium' || !all) return null;
  return [g.show.slice(0, g.step + 1).filter(real).length + (on === 'vote' ? 1 : 0), all];
}
export function phoneView(g: Game, p: Player | null): PhoneView {
  const s = g.state;
  const screen = p ? screenFor(g, p) : ({ k: 'join', full: s.players.length >= g.limit, max: g.limit } as const);
  const timed = ['vote', 'answer', 'target', 'aim', 'sabotage', 'order', 'buzzer', 'bet', 'guess'].includes(screen.k);
  return {
    screen,
    chat: { off: g.chatOff(), log: p && !g.chatOff() ? g.chatLog : [] },
    noTv: g.noTv,
    rate: p ? g.rateable(p) : null,
    flag: p && g.running ? g.flaggable() : null,
    stage: p && (p.remote || g.noTv) ? stageFor(g) : null,
    me: p && { seat: p.seat, name: p.name, avatar: p.avatar, buzz: p.buzz, score: p.score, pos: p.pos, joker: p.joker },
    taken: s.players.filter((x) => x !== p && x.pid !== p?.pid).map((x) => x.avatar),
    open: !!p && !g.age && g.chief()?.seat === p.seat ? g.open : null,
    stay: g.stay,
    round: roundOf(g),
    crew: !!p && g.chief()?.seat === p.seat && (s.paused || !g.running) ? g.people().filter((x) => x.seat !== p.seat).map(({ seat, name, avatar }) => ({ seat, name, avatar })) : null,
    ages: g.ages().map((a) => a.id),
    limit: !!p && !g.running && g.chief()?.seat === p.seat ? { max: g.limit, min: g.leastSeats() } : null,
    chief: !!p && g.chief()?.seat === p.seat,
    canStart: g.canStart(),
    counts: !!p && !g.running && g.chief()?.seat === p.seat ? g.counts : null,
    bots: !!p && !g.running && g.chief()?.seat === p.seat ? s.players.flatMap((x) => { const l = botLevel(x.pid); return l ? [{ seat: x.seat, name: x.name, avatar: x.avatar, level: l.name }] : []; }) : null,
    running: g.running,
    paused: s.paused,
    timer: timed ? s.timer : null,
  };
}

/** Pohled diváka: to samé, co vidí hráč na dálku, bez ovládání a bez soukromých zpráv. */
export const watchView = (g: Game): PhoneView => ({ ...phoneView(g, null), screen: { k: 'watch' }, stage: { ...stageFor(g), talk: g.state.talk.filter((t) => t.text === undefined) }, timer: g.state.timer });

/** Televize má v datech i to, co teprve ukáže. Na mobil to smí až ve stejnou chvíli. */
function stageFor(g: Game): Stage {
  const { scene: s, say, players } = g.state;
  let scene: Scene = s;
  if (s.k === 'question' && !s.reveal && (s.mode === 'sabotage' || (!s.open && !s.answered.length))) scene = { ...s, opts: [] };
  if (s.k === 'buzzer' && s.phase === 'listen' && !s.open) scene = { ...s, opts: [] };
  if (s.k === 'podium') {
    const all = Math.min(3, s.order.length);
    scene = { ...s, order: s.shown < all ? s.order.map((seat, i) => (i < all && all - 1 - i < s.shown ? seat : 0)) : s.order, awards: s.awards.slice(0, s.awardsShown) };
  }
  return { talk: g.state.talk, marks: g.state.marks, scene, say: say.text, mood: say.mood, talking: say.talking, her: g.her(), players: players.map(({ pid, seat, name, avatar, score, pos, connected }) => ({ bot: !!botLevel(pid), seat, name, avatar, score, pos, connected })) };
}

/** I hráč bez bodů smí vsadit málo, víc než má ale nikdo. */
export const betAmounts = (score: number) => [100, 200, 500, 1000].filter((a) => a <= Math.max(200, score));

function screenFor(g: Game, p: Player): PhoneScreen {
  const s = g.state.scene;
  const wait = (title: string, text = 'Sleduj televizi.'): PhoneScreen => ({ k: 'wait', title, text });
  const others = (): Target[] => g.online().filter((x) => x.seat !== p.seat).map(({ seat, name, avatar }) => ({ seat, name, avatar }));

  switch (s.k) {
    case 'lobby': return g.running ? wait('Začínáme!') : { k: 'lobby', count: g.online().length };
    case 'intro': return wait(s.title, s.rules.join('. ') + '.');
    case 'vote':
      if (s.win !== null) return wait(s.cats[s.win]!.name, s.joker === p.seat ? `Tvůj žolík rozhodl. Hraje se ${s.round}.` : `Téma je vybrané. Hraje se ${s.round}.`);
      return { k: 'vote', round: s.round, cats: s.cats, picked: s.votes[p.seat] ?? null, joker: p.joker };
    case 'question': {
      if (s.bench?.includes(p.seat)) return wait('Teď nehraješ', 'Máš plný obličej šlehačky. V dalším kole jsi zpátky.');
      if (s.reveal) {
        const o = s.reveal.out[p.seat];
        if (!o) return wait('Hned jdeš na řadu');
        const gain = s.mode === 'race' ? (o.delta ? `${o.delta > 0 ? '+' : '−'}${Math.abs(o.delta)} m` : 'Stojíš na místě') : o.delta > 0 ? `+${points(o.delta)}` : o.delta < 0 ? `−${points(-o.delta)}` : 'Bez bodů';
        const heat = g.state.marks?.n[p.seat] ?? 0;
        if (s.mode === 'boil') return { k: 'result', ok: o.ok, title: o.ok ? 'Správně!' : o.i === null ? 'Nestihl se čas' : 'Špatně', text: `Teplota ${heat} z ${g.state.marks?.max ?? BOIL}` };
        return { k: 'result', ok: o.ok, title: o.ok ? 'Správně!' : o.i === null ? 'Nestihl se čas' : 'Špatně', text: gain };
      }
      if (!s.open && !g.picks.has(p.seat)) return s.answered.length ? wait('Konec času') : wait('Poslouchej otázku', s.fx[p.seat]?.length ? 'Někdo ti právě zavařil mobil!' : 'Odpovědi se za chvíli rozsvítí.');
      return { k: 'answer', id: s.id, q: s.q, opts: s.opts, picked: g.picks.get(p.seat)?.i ?? null, fx: s.fx[p.seat] ?? [], bomb: false };
    }
    case 'bomb': {
      const mine = s.holder === p.seat;
      if (s.phase === 'boom') return { k: 'result', ok: !mine, title: mine ? 'Bum!' : 'Přežíváš!', text: mine ? 'Přicházíš až o 400 bodů' : `Bomba bouchla jinde: ${g.name(s.holder)}` };
      if (!mine) return g.nextSeat(s.holder) === p.seat ? wait('Jsi další na řadě!', `Bombu teď drží ${g.name(s.holder)}.`) : wait(`Bombu drží ${g.name(s.holder)}`, 'Jde po řadě, brzy dojde i k tobě.')
      if (s.phase === 'answer') return { k: 'answer', id: s.id, q: s.q, opts: s.opts, picked: g.picks.get(p.seat)?.i ?? null, fx: [], bomb: true };
      if (s.phase === 'right') return { k: 'result', ok: true, title: 'Správně!', text: 'Bomba jde dál!' };
      if (s.phase === 'wrong') return { k: 'result', ok: false, title: 'Špatně', text: 'Bomba ti zůstává!' };
      return wait('Držíš bombu!', 'Připrav se odpovídat.');
    }
    case 'buzzer': {
      const mine = s.holder === p.seat;
      if (s.phase === 'listen') return { k: 'buzzer', id: s.id, q: s.q, locked: s.out.includes(p.seat), worth: s.worth, open: s.open, ...(s.open && (p.remote || g.noTv) ? { opts: s.opts, bad: s.bad } : {}) };
      if (s.phase === 'nobody') return wait('Nikdo to nedal', 'Správná odpověď je na televizi.');
      if (!mine) return wait(s.phase === 'answer' ? `Bzučí ${g.name(s.holder!)}` : s.phase === 'right' ? `${g.name(s.holder!)} bere body` : `${g.name(s.holder!)} se plete`, s.phase === 'wrong' && !s.out.includes(p.seat) && s.bad.length < s.opts.length - 1 ? 'Prst na bzučák, hraje se dál!' : 'Sleduj televizi.');
      if (s.phase === 'answer') return { k: 'answer', id: s.id, q: s.q, opts: s.opts, picked: g.picks.get(p.seat)?.i ?? null, fx: [], bomb: false, bad: s.bad };
      return { k: 'result', ok: s.phase === 'right', title: s.phase === 'right' ? 'Správně!' : 'Špatně', text: s.phase === 'right' ? `+${s.worth} bodů` : `Až −${s.worth} bodů` };
    }
    case 'bet': return s.ready.includes(p.seat) ? wait('Vsazeno', 'Čeká se na ostatní.') : { k: 'bet', cat: s.cat, amounts: betAmounts(p.score) };
    case 'steal':
      if (s.victim === null) return p.seat === s.thief ? { k: 'target', title: 'Koho okradeš?', targets: others().map((t) => ({ ...t, score: g.state.players.find((x) => x.seat === t.seat)!.score })).sort((a, b) => b.score - a.score) } : wait('Pozor na body!', `${g.name(s.thief)} si vybírá oběť.`);
      if (p.seat === s.thief) return { k: 'result', ok: true, title: 'Lup se povedl!', text: `+${points(s.amount)}` };
      return p.seat === s.victim ? { k: 'result', ok: false, title: 'Zloději!', text: `−${points(s.amount)}` } : wait('Uf, tebe ne', `Obětí je ${g.name(s.victim)}.`);
    case 'pie':
      if (s.victim === null) {
        const targets = s.order.map((seat) => { const { name, avatar, score } = g.state.players.find((x) => x.seat === seat)!; return { seat, name, avatar, score }; });
        if (p.seat !== s.thrower) return wait('Pozor, dort!', s.stop === null ? `${g.name(s.thrower)} zastavuje terč.` : s.stop === p.seat ? 'Letí na tebe!' : 'Už letí!');
        return s.stop === null ? { k: 'aim', targets } : { k: 'result', ok: true, title: 'Letí!', text: '' };
      }
      if (p.seat === s.victim) return { k: 'result', ok: false, title: p.seat === s.thrower ? 'Vlastní dort!' : 'Dort!', text: s.out ? 'V bitvě končíš. V dalším kole jsi zpátky.' : 'Ještě to ustojíš.' };
      return p.seat === s.thrower ? { k: 'result', ok: true, title: 'Trefa!', text: `Dort má ${g.name(s.victim)}.` } : wait('Uf, tebe ne', s.victim === s.thrower ? `${g.name(s.victim)} má svůj vlastní dort.` : `Dort má ${g.name(s.victim)}.`);
    case 'dare': {
      const mine = s.target === p.seat, chose = s.chooser === p.seat;
      if (s.phase === 'pick') return !chose ? wait(`Vybírá ${g.name(s.chooser)}`, 'Možná to spadne na tebe.') : !g.state.timer ? wait('Poslouchej otázku', 'Pak vybereš, kdo odpoví.') : { k: 'target', title: 'Kdo to nebude vědět?', targets: [...others(), { seat: p.seat, name: 'Odpovím já', avatar: p.avatar }] };
      if (s.phase === 'answer') return mine ? { k: 'answer', id: s.id, q: s.q, opts: s.opts, picked: g.picks.get(p.seat)?.i ?? null, fx: [], bomb: false } : wait(`Odpovídá ${g.name(s.target!)}`);
      const ok = s.phase === 'right';
      if (mine) return { k: 'result', ok, title: ok ? 'Správně!' : 'Špatně', text: ok ? '+300 bodů' : 'Až −150 bodů' };
      return chose ? { k: 'result', ok: !ok, title: ok ? 'Nevyšlo to' : 'Vyšlo to!', text: ok ? `${g.name(s.target!)} to má správně.` : '+200 bodů' } : wait(ok ? `${g.name(s.target!)} bere body` : `${g.name(s.target!)} se plete`);
    }
    case 'hunt': {
      const mine = s.holder === p.seat;
      if (s.phase === 'ready') return wait('Poslouchej otázku', s.mode === 'snap' ? 'Pak hlídej, až naskočí správná odpověď.' : 'Odpovědi se pak odkryjí po písmenkách.');
      if (s.mode === 'slow' && s.out.includes(p.seat) && s.phase !== 'right' && s.phase !== 'nobody') return { k: 'result', ok: false, title: 'Špatně', text: 'Až −150 bodů' };
      if (s.mode === 'slow' && s.phase === 'listen') return { k: 'answer', slow: true, id: s.id, q: s.q, opts: s.opts, picked: g.picks.get(p.seat)?.i ?? null, fx: [], bomb: false };
      if (s.phase === 'listen') return { k: 'buzzer', id: s.id, q: s.q, locked: s.out.includes(p.seat), ...(s.show ? { show: s.show } : {}) };
      if (s.phase === 'nobody') return s.mode === 'snap' && s.out.includes(p.seat) ? { k: 'result', ok: false, title: 'Špatně', text: `Správně bylo: ${s.show}` } : wait('Nikdo to nedal', s.mode === 'snap' ? `Správně bylo: ${s.show}` : 'Správná odpověď je na televizi.');
      if (!mine) return wait(s.phase === 'answer' ? `Bzučí ${g.name(s.holder!)}` : s.phase === 'right' ? `${g.name(s.holder!)} bere body` : `${g.name(s.holder!)} se plete`, s.phase === 'wrong' && !s.out.includes(p.seat) && !(s.mode === 'snap' && (s.bad?.length ?? 0) >= 3) ? 'Prst na bzučák, hraje se dál!' : 'Sleduj televizi.');
      if (s.phase === 'answer') return { k: 'answer', id: s.id, q: s.q, opts: s.opts, picked: g.picks.get(p.seat)?.i ?? null, fx: [], bomb: false };
      return { k: 'result', ok: s.phase === 'right', title: s.phase === 'right' ? 'Správně!' : 'Špatně', text: s.phase === 'right' ? `+${s.worth} bodů` : 'Až −150 bodů' };
    }
    case 'guess': {
      if (s.reveal) {
        const o = s.reveal.out[p.seat];
        return !o ? wait('Hned jdeš na řadu') : { k: 'result', ok: o.delta > 0, title: o.value === null ? 'Bez tipu' : o.value === s.reveal.value ? 'Trefa!' : `${o.place}. nejbližší`, text: o.delta ? `+${points(o.delta)}` : 'Bez bodů' };
      }
      if (!s.open) return wait('Poslouchej otázku', s.q);
      return { k: 'guess', id: s.id, q: s.q, unit: s.unit, min: s.min, max: s.max, step: s.step, done: s.done.includes(p.seat) };
    }
    case 'sabotage':
      if (s.list) {
        const n = s.list.filter((x) => x.to === p.seat).length;
        return wait(n ? 'Máš problém!' : 'Tentokrát klid', n ? `Sabotáže na tvůj mobil: ${n}` : 'Nikdo ti nic neposlal.');
      }
      return s.ready.includes(p.seat) ? wait('Odesláno', 'Čeká se na ostatní.') : { k: 'sabotage', fx: p.fxLeft, targets: others() };
    case 'order': {
      if (s.reveal) {
        const o = s.reveal.out[p.seat];
        return o ? { k: 'result', ok: o.hits === 4, title: o.order ? `${o.hits} ze 4 sedí` : 'Nestihl se čas', text: o.delta ? `+${points(o.delta)}` : 'Bez bodů', sorted: { mine: o.order, right: s.reveal.items } } : wait('Hned jdeš na řadu');
      }
      if (!s.open) return wait('Poslouchej zadání', s.q);
      return { k: 'order', id: s.id, q: s.q, items: s.items, done: s.done.includes(p.seat) };
    }
    case 'scores': {
      const i = s.rows.findIndex((r) => r.seat === p.seat);
      return i < 0 ? wait('Průběžné pořadí') : wait(`${i + 1}. místo`, points(p.score));
    }
    case 'podium': {
      const all = Math.min(3, s.order.length);
      if (s.shown < all) return wait('Kdo vyhrál?');
      return { k: 'end', place: s.order.indexOf(p.seat) + 1, awards: s.awards.slice(0, s.awardsShown).filter((a) => a.seat === p.seat).map((a) => a.title) };
    }
  }
}
