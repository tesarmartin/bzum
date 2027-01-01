// Herní jádro. Běží na TV (hostiteli) a jako jediné zná správné odpovědi.
// Celá show je obyčejný scénář s `await`: řekni, počkej na odpovědi, vyhodnoť.
import { aimed, hop } from './aim.ts';
import { ASPECTS, type Rating, type RatingStat } from './stats.ts';
import type { AnswerStat, AskKind, FlagStat, GameStat, QuestionStat, VoteStat } from './stats.ts';
import { botLevel, BOT_NAMES, isBot, LEVELS } from './bots.ts';
import { Clock, Cancelled } from './clock.ts';
import { Bank, compares, shuffle, type BankData, type Question } from './bank.ts';
import { BOIL, RACE_BACK, buzzWorth, AGES, SLOWER, type Age, cleanCounts, CROWD_FROM, needsCrowd, plan, type Counts, type Step, ROUNDS, type RoundId } from './rounds.ts';
import { ahead, KIDS, L, STATIC, pick, points } from './lines.ts';
import { betAmounts, phoneView, watchView } from './views.ts';
import { polite, rude } from './rude.ts';
import { AVATARS, BUZZERS, CHAT_MAX, FX, HEAD_START, FLAGS, MAX_PLAYERS, REACTIONS, TRACK } from './types.ts';
import type { ChatLine, Media, Tried, FromPhone, Fx, GameState, Mode, Mood, Outcome, Pick, Player, Scene, ToPhone } from './types.ts';

export interface HostLink {
  onMsg: (pid: string, msg: FromPhone) => void;
  onPresence: (pid: string, on: boolean) => void;
  send(pid: string, msg: ToPhone): void;
  close(): void;
}
export interface Speaker { speak(text: string): Promise<void>; cancel(): void; prefetch(texts: string[]): void; /** Je nahrávka po ruce, takže by věta zazněla hned? */ ready?(text: string): boolean }

/** Věty se jménem jednoho hráče. Chystají se předem, jinak by se na ně čekalo i několik vteřin. */
const NAMED = {
  fastest: L.fastest, fastestKid: L.fastestKid, buzzes: L.buzzes, thief: L.thief, closest: L.closest, bombStart: L.bombStart, boom: L.boom, boomKid: L.boomKid, pieThrow: L.pieThrow, pieOut: L.pieOut, pieWin: L.pieWin,
  boilWin: L.boilWin, dareTurn: L.dareTurn, dareTo: L.dareTo, dareSelf: L.dareSelf, raceLead: L.raceLead, finish: L.finish, mostHit: L.mostHit, newLeader: L.newLeader, stillLeader: L.stillLeader, last: L.last, lastKid: L.lastKid, category: L.category,
  thiefKid: (n: string) => `Nejrychlejší je ${n}! Komu vezme body?`, dareKid: (n: string) => `Vybírá ${n}. Kdo odpoví?`,
  streak3: (n: string) => L.streak(n, 3), streak5: (n: string) => L.streak(n, 5), streak8: (n: string) => L.streak(n, 8),
};
type Named = keyof typeof NAMED;
/** Zazní za kolo víckrát, takže se po použití hned chystá další. */
const AGAIN: Named[] = ['fastest', 'fastestKid', 'buzzes', 'thief', 'thiefKid', 'pieThrow', 'raceLead', 'closest'];
export interface Sounds {
  play(name: string): void; buzz(kind: number): void; tick(heat: number): void;
  music(kind: 'lobby' | 'think' | 'race' | 'napeti' | 'legrace' | 'kasino' | null): void;
  /** Pustí ukázku k otázce, `null` ji zastaví. */
  clip?(src: string | null): void;
  /** Stáhne obrázky a ukázky dopředu. */
  fetch?(media: Media[]): void;
}

/** Označení hry. `crypto.randomUUID` chybí ve starších televizích i na stránce otevřené přes http://. */
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
export interface Snapshot { show?: Step[]; gid?: string; started?: number; sent?: number; skips?: number; step: number; limit?: number; open?: boolean; stay?: boolean; banned?: string[]; counts?: Counts; cat: string | null; catsUsed: string[]; players: Player[]; used: string[]; at: number }
export interface GameOptions { /** Zpětná vazba hráče po hře. */ onRate?: (r: RatingStat) => void; /** Hráč nahlásil chybu v otázce. */ onFlag?: (f: FlagStat) => void; /** Po každém kole dostane, co se odehrálo (soukromé statistiky). */ onStat?: (g: GameStat) => void; /** Nikdo nemá televizi, dění dostává každý hráč. */ noTv?: boolean; data?: BankData; counts?: Counts; onCounts?: (c: Counts) => void; /** Nejvíc hráčů ve hře. */ limit?: number; onLimit?: (n: number) => void; snapshot?: Snapshot | null; usedQuestions?: string[]; onSnapshot?: (s: Snapshot | null) => void; onHistory?: (keys: string[]) => void }
export type { Step } from './rounds.ts';

const TIMES = { vote: 15000, fast: 15000, bomb: 12000, sabotagePick: 12000, sabotage: 25000, order: 35000, race: 11000, truth: 9000, buzz: 9000, buzzHide: 3000, buzzAnswer: 8000, bet: 11000, betAnswer: 15000, pie: 13000, pieThrow: 8000, boil: 13000, darePick: 9000, dareAnswer: 11000, drum: 1400, drumBig: 3000, /** Stejně dlouho letí dort v ui/Pie.tsx. */ pieFly: 900, snap: 2600, slowEnd: 5000, look: 16000, steal: 15000, stealPick: 8000, guess: 25000 };
const isInt = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < max;

const cleanLimit = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) ? Math.min(MAX_PLAYERS, Math.max(2, n)) : MAX_PLAYERS);

export class Game {
  clock = new Clock();
  /** Dětská hra má jiné otázky, víc času, milejšího moderátora a za chyby se nic nestrhává. */
  get age() { return this.counts.age; }
  private get S() { return this.age ? KIDS : STATIC; }
  private T = TIMES;
  private books = new Map<Age, Bank>();
  /** Nastaví otázky a časy podle toho, pro koho se hraje. */
  private suit() {
    const { drum, drumBig, pieFly, buzzHide, slowEnd, ...rest } = TIMES, k = SLOWER[this.age];
    this.T = k === 1 ? TIMES : { ...Object.fromEntries(Object.entries(rest).map(([n, ms]) => [n, Math.round((ms * k) / 500) * 500])), drum, drumBig, pieFly, buzzHide, slowEnd } as typeof TIMES;
    const data = this.age ? this.opt.data?.kids?.[this.age] : this.opt.data;
    if (!this.books.has(this.age)) this.books.set(this.age, this.age && data ? new Bank(data, [...this.bank.used]) : this.first);
    const old = this.bank; this.bank = this.books.get(this.age)!;
    if (old !== this.bank) for (const key of old.used) this.bank.used.add(key);
  }
  private first: Bank;
  /** Má hra dětské otázky? Bez nich se dětská volba nenabízí. */
  ages = () => AGES.filter((a) => !a.id || this.opt.data?.kids?.[a.id]);
  state: GameState = { scene: { k: 'lobby' }, players: [], say: { text: '', mood: 'ok', talking: false }, timer: null, paused: false, marks: null, talk: [] };
  bank: Bank;
  /** Počty otázek v jednotlivých kolech a z nich sestavený program večera. */
  counts: Counts;
  show: Step[];
  step = -1;
  cat: string | null = null;
  private catsUsed: string[] = [];
  private listeners = new Set<() => void>();
  private sent = new Map<string, string>();
  private dirty = false;
  private skipSpeech = false;
  private sayNo = 0;
  private qid = Math.floor(Math.random() * 1e6);
  /** Odpovědi, které mobily poslaly na právě otevřenou otázku. */
  picks = new Map<number, Pick>();
  private openedAt = 0;
  private correct = -1;
  private handlers: { [K in FromPhone['t']]?: (p: Player, m: Extract<FromPhone, { t: K }>) => void } = {};
  private fuse: { start: number; end: number; next: number } | null = null;
  private leader: number | null = null;
  /** Mobil dořekl větu za televizi. */
  onSaid: (id: number) => void = () => {};
  private link: HostLink;
  private speaker: Speaker;
  private sfx: Sounds;
  private opt: GameOptions;
  get noTv() { return !!this.opt.noTv; }

  constructor(link: HostLink, speaker: Speaker, sfx: Sounds, opt: GameOptions = {}) {
    this.link = link; this.speaker = speaker; this.sfx = sfx; this.opt = opt;
    this.bank = new Bank(opt.data, opt.snapshot?.used ?? opt.usedQuestions ?? []);
    this.first = this.bank;
    this.counts = cleanCounts(opt.snapshot?.counts ?? opt.counts);
    if (!this.ages().some((a) => a.id === this.counts.age)) this.counts.age = 0;
    this.suit();
    this.show = opt.snapshot?.show ?? plan(this.counts);
    link.onMsg = (pid, m) => this.receive(pid, m);
    link.onPresence = (pid, on) => this.presence(pid, on);
    this.limit = cleanLimit(opt.snapshot?.limit ?? opt.limit);
    this.open = !!opt.snapshot?.open; this.stay = !!opt.snapshot?.stay; this.banned = new Set(opt.snapshot?.banned);
    if (opt.snapshot) this.state.players = opt.snapshot.players.map((p) => ({ ...p, connected: false }));
  }

  // ---------- stav a překreslování ----------
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  getState = () => this.state;

  /** Vše, co je potřeba k návratu do hry po novém načtení stránky. V lobby je krok -1. */
  private photo(): Snapshot { return { show: this.show, gid: this.gid, started: this.started, sent: this.batch, skips: this.skips, step: this.step, limit: this.limit, open: this.open, stay: this.stay, banned: [...this.banned], counts: this.counts, cat: this.cat, catsUsed: this.catsUsed, players: this.state.players, used: [...this.bank.used], at: Date.now() }; }
  private shot = '';
  /** I v lobby se pamatuje, kdo už je přihlášený. */
  private keepLobby() {
    if (this.running || this.state.scene.k !== 'lobby' || !this.state.players.length) return;
    const now = JSON.stringify([this.counts, this.limit, this.open, this.stay, [...this.banned], this.state.players.map((p) => [p.pid, p.seat, p.name, p.avatar, p.buzz, p.remote])]);
    if (now === this.shot) return;
    this.shot = now; this.opt.onSnapshot?.(this.photo());
  }
  emit() {
    this.state = { ...this.state, players: this.state.players.map((p) => ({ ...p })) };
    this.keepLobby();
    this.listeners.forEach((f) => f());
    if (!this.dirty) { this.dirty = true; queueMicrotask(() => { this.dirty = false; this.syncPhones(); }); }
  }
  private set(scene: Scene) { this.state.scene = scene; this.emit(); }
  private patch(p: object) { this.state.scene = { ...this.state.scene, ...p } as Scene; this.emit(); }

  /** Diváci ze statistik. Číslo jim dává server a začíná vlnovkou. */
  watchers = new Set<string>();
  private syncPhones() {
    if (this.watchers.size) {
      const v = watchView(this), json = JSON.stringify(v);
      for (const pid of this.watchers) if (this.sent.get(pid) !== json) { this.sent.set(pid, json); this.link.send(pid, { t: 'view', v, now: Date.now() }); }
    }
    for (const p of this.state.players) {
      if (!p.connected) continue;
      const v = phoneView(this, p);
      const json = JSON.stringify(v);
      if (this.sent.get(p.pid) === json) continue;
      this.sent.set(p.pid, json);
      this.link.send(p.pid, { t: 'view', v, now: Date.now() });
    }
  }

  private played: Step[] = [];
  private beat = 0;
  tick(dt: number) {
    this.clock.tick(dt);
    // Poslední čtyři vteřiny na odpověď tikají hodiny.
    const t = this.state.timer;
    if (t && !this.clock.paused && this.state.scene.k !== 'bomb') {
      const left = Math.ceil((t.end - Date.now()) / 1000);
      if (left !== this.beat) { this.beat = left; if (left >= 1 && left <= 4 && t.dur > 6000) this.sfx.play('clock'); }
    }
    const b = this.fuse;
    if (b && !this.clock.paused && this.clock.now >= b.next) {
      const heat = Math.min(1, (this.clock.now - b.start) / (b.end - b.start));
      b.next = this.clock.now + 900 - 720 * heat;
      this.sfx.tick(heat);
      if (this.state.scene.k === 'bomb') this.patch({ heat });
    }
  }

  // ---------- hráči ----------
  bySeat = (seat: number) => this.state.players.find((p) => p.seat === seat)!;
  name = (seat: number) => this.bySeat(seat).name;
  isOnline = (seat: number) => !!this.bySeat(seat)?.connected;
  online = () => this.state.players.filter((p) => p.connected);
  people = () => this.online().filter((p) => !isBot(p.pid));
  /** Hosté ze zveřejněné hry ji neřídí, ani když všichni ostatní odejdou. */
  chief = () => this.people().find((p) => !p.guest) ?? null;
  /** Hra je vidět na úvodní stránce a může se přidat kdokoli. */
  open = false;
  /** Zůstane tam i po zahájení a přidat se dá do rozehrané hry. */
  stay = false;
  private banned = new Set<string>();
  setOpen(on: boolean, stay = false) { if (on && (!this.chief() || this.age)) return; this.open = on; this.stay = on && stay; this.emit(); }
  /** Pořadatel končí: ostatní se to dozvědí hned a nečekají na návrat televize. */
  finish() {
    for (const p of this.people()) this.link.send(p.pid, { t: 'view', v: { ...phoneView(this, null), paused: false, stage: null, screen: { k: 'over' } }, now: Date.now() });
  }
  /** Kolik hráčů se do hry nejvýš vejde, včetně soupeřů od počítače. */
  limit = MAX_PLAYERS;
  /** Níž to nejde, lidi už ve studiu se kvůli limitu nevyhazují. */
  leastSeats = () => Math.max(2, this.state.players.filter((p) => !isBot(p.pid)).length);
  setLimit(n: unknown) {
    if (this.running) return;
    this.limit = Math.max(this.leastSeats(), cleanLimit(n));
    this.opt.onLimit?.(this.limit);
    while (this.state.players.length > this.limit) this.kick(this.state.players.filter((p) => isBot(p.pid)).at(-1)!.seat);
    this.emit();
  }
  /** Volná místa pro lidi. V lobby jim místo uvolní i počítačoví soupeři. */
  room = () => this.limit - this.state.players.length + (this.running ? 0 : this.state.players.filter((p) => isBot(p.pid)).length);
  /** Mluví za moderátora žena? Řekne to ten, kdo vede hlas. */
  her: () => boolean = () => false;
  get running() { return this.step >= 0; }
  canStart = () => this.online().length >= 2 && this.people().length >= 1;
  /** Přidání soupeře zařizuje televize, hra jen vybere jméno a kostým. */
  onBot: (level: string, name: string, avatar: number) => void = () => {};
  addBot(level: string) {
    if (this.running || this.state.players.length >= this.limit || !LEVELS.some((l) => l.id === level)) return;
    const names = BOT_NAMES.filter((n) => !this.state.players.some((p) => p.name.toLowerCase() === n.toLowerCase())), looks = AVATARS.map((_, i) => i).filter((i) => !this.state.players.some((p) => p.avatar === i));
    this.onBot(level, shuffle(names)[0] ?? 'Robot', shuffle(looks)[0] ?? 0);
  }

  private presence(pid: string, on: boolean) {
    if (pid.startsWith('~')) { this.sent.delete(pid); if (on) this.watchers.add(pid); else this.watchers.delete(pid); this.emit(); return; }
    if (this.banned.has(pid)) { if (on) this.bye(pid); return; }
    const p = this.state.players.find((x) => x.pid === pid);
    this.sent.delete(pid);
    if (p) { p.connected = on; this.emit(); this.clock.poke(); }
    else if (on) this.link.send(pid, { t: 'view', v: phoneView(this, null), now: Date.now() });
  }

  kick(seat: number) {
    const p = this.bySeat(seat);
    if (this.running) p.connected = false;
    else this.state.players = this.state.players.filter((x) => x !== p);
    // Kdo přišel do zveřejněné hry, ten se po odebrání už nevrátí. Mezi známými to může být překlep, ti se vrátit smí.
    if (p.guest) this.banned.add(p.pid);
    this.bye(p.pid);
    this.emit(); this.clock.poke();
  }
  private bye(pid: string) { this.link.send(pid, { t: 'view', v: { ...phoneView(this, null), paused: false, screen: { k: 'wait', title: 'Místo je volné', text: 'Tvůrce hry tě ze hry odebral.' } }, now: Date.now() }); }

  private hello(pid: string, m: Extract<FromPhone, { t: 'hello' }>) {
    if (this.banned.has(pid)) return this.bye(pid);
    let p = this.state.players.find((x) => x.pid === pid);
    if (p && !p.connected) p.connected = true;
    // Vulgární jméno zastaví už formulář. Kdo ho obejde, je ve hře jako Hráč.
    const typed = typeof m.name === 'string' ? m.name.replace(/\s+/g, ' ').trim().slice(0, 12) : '', name = rude(typed) ? 'Hráč' : typed;
    let hi = '';
    if (!p) {
      if (!name) return this.presence(pid, true);
      // Člověk má přednost: při plném studiu mu soupeř z lobby uvolní místo.
      const spare = !this.running && !isBot(pid) ? this.state.players.filter((x) => isBot(x.pid)).at(-1) : undefined;
      if (this.state.players.length >= this.limit && spare) this.kick(spare.seat);
      if (this.state.players.length >= this.limit) return this.link.send(pid, { t: 'view', v: phoneView(this, null), now: Date.now() });
      const seats = new Set(this.state.players.map((x) => x.seat));
      let seat = 1;
      while (seats.has(seat)) seat++;
      const scores = this.state.players.map((x) => x.score);
      p = {
        seat, pid, name, avatar: 0, buzz: 0, score: this.running && scores.length ? Math.min(...scores) : 0, pos: 0,
        joker: true, connected: true, canSpeak: false, fxLeft: ['led', 'barva', 'zrcadlo', 'tma'],
        stats: { answered: 0, correct: 0, ms: 0, hasty: 0, hit: 0, sent: 0, booms: 0 },
      };
      if (this.open && !isBot(pid)) p.guest = true;
      this.state.players.push(p);
      this.state.players.sort((a, b) => a.seat - b.seat);
      this.avatarFor(p, m.avatar);
      this.sfx.play('join');
      hi = L.join(this.uniqueName(p, name));
    } else if (!this.running && name) { this.uniqueName(p, name); this.avatarFor(p, m.avatar); }
    if (isInt(m.buzz, BUZZERS.length)) p.buzz = m.buzz;
    if (typeof m.canSpeak === 'boolean') p.canSpeak = m.canSpeak;
    if (typeof m.remote === 'boolean') p.remote = m.remote;
    this.sent.delete(pid);
    this.emit();
    // Až nakonec: pozdrav překreslí stav a pozdější změny hráče by se ztratily.
    if (hi && !this.running) void this.greet(hi);
  }
  private uniqueName(p: Player, name: string) {
    const taken = (n: string) => this.state.players.some((x) => x !== p && x.name.toLowerCase() === n.toLowerCase());
    let n = name, i = 2;
    while (taken(n)) n = `${name.slice(0, 10)} ${i++}`;
    return (p.name = n);
  }
  private avatarFor(p: Player, want: unknown) {
    const taken = new Set(this.state.players.filter((x) => x !== p).map((x) => x.avatar));
    let a = isInt(want, AVATARS.length) ? want : 0;
    while (taken.has(a)) a = (a + 1) % AVATARS.length;
    p.avatar = a;
  }

  // ---------- reakce a chat ----------
  chatLog: ChatLine[] = [];
  private talked = new Map<string, number>();
  private talkId = 0;
  /** Proč se zrovna nedá psát. Reakce fungují vždycky, v dětské hře chat není. */
  chatOff(): 'deti' | null { return this.age ? 'deti' : null; }
  private talk(p: Player, m: { r?: unknown; text?: unknown }) {
    const now = Date.now(), raw = typeof m.text === 'string' ? m.text.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, CHAT_MAX) : '';
    // Mezi cizími lidmi se sprostá slova a odkazy zakryjí.
    const text = raw && (this.open || this.state.players.some((x) => x.guest)) ? polite(raw) : raw;
    if (now - (this.talked.get(p.pid) ?? 0) < (text ? 1500 : 1000) || (text ? !!this.chatOff() : !isInt(m.r, REACTIONS.length))) return;
    this.talked.set(p.pid, now);
    const id = ++this.talkId;
    if (text) this.chatLog = [...this.chatLog, { id, seat: p.seat, name: p.name, text }].slice(-12);
    this.state.talk = [...this.state.talk.filter((x) => x.seat !== p.seat), { id, seat: p.seat, ...(text ? { text } : { r: m.r as number }) }];
    this.emit();
    setTimeout(() => { if (this.state.talk.some((x) => x.id === id)) { this.state.talk = this.state.talk.filter((x) => x.id !== id); this.emit(); } }, text ? 6500 : 3200);
  }

  // ---------- zprávy z mobilů ----------
  private receive(pid: string, m: FromPhone) {
    if (!m || typeof m !== 'object' || pid.startsWith('~')) return;
    if (m.t === 'hello') return this.hello(pid, m);
    const p = this.state.players.find((x) => x.pid === pid && x.connected);
    if (!p) return;
    if (m.t === 'said') return this.onSaid(m.id);
    if (m.t === 'buzz') { if (this.state.scene.k === 'lobby') this.sfx.buzz(p.buzz); return; }
    if (m.t === 'chief') {
      if (this.chief() !== p) return;
      if (m.cmd === 'start' && !this.running) this.start();
      if (m.cmd === 'skip') this.skip();
      if (m.cmd === 'pause' && this.running) this.pause(!this.state.paused);
      if (m.cmd === 'again' && this.state.scene.k === 'podium') this.toLobby();
      return;
    }
    if (m.t === 'react' || m.t === 'chat') return this.talk(p, m);
    if (m.t === 'rate') return this.rate(p, m);
    if (m.t === 'flag') return this.flag(p, m.id, m.why);
    if (m.t === 'bot') {
      if (this.chief() !== p || this.running) return;
      if (typeof m.add === 'string') this.addBot(m.add);
      else if (this.state.players.some((x) => x.seat === m.remove && isBot(x.pid))) this.kick(m.remove!);
      return;
    }
    if (m.t === 'open') { if (this.chief() === p) this.setOpen(m.on === true, m.stay === true); return; }
    if (m.t === 'limit') { if (this.chief() === p) this.setLimit(m.max); return; }
    if (m.t === 'kick') { if (this.chief() === p && m.seat !== p.seat && this.people().some((x) => x.seat === m.seat)) this.kick(m.seat); return; }
    if (m.t === 'counts') { if (this.chief() === p) this.setCounts(m.counts); return; }
    if (this.state.paused) return;
    (this.handlers[m.t] as ((p: Player, m: FromPhone) => void) | undefined)?.(p, m);
    this.clock.poke();
  }
  private vibe(seat: number | null, p: number[]) {
    for (const x of this.online()) if (seat === null || x.seat === seat) this.link.send(x.pid, { t: 'vibe', p });
  }

  // ---------- ovládání show ----------
  setCounts(c: unknown) {
    if (this.running) return;
    this.counts = cleanCounts(c);
    if (!this.ages().some((a) => a.id === this.age)) this.counts.age = 0;
    this.suit();
    if (this.age) this.open = this.stay = false; // dětskou hru cizí lidé nevidí
    this.show = plan(this.counts);
    this.opt.onCounts?.(this.counts);
    this.emit();
  }
  start(from = 0) {
    this.bank.newGame();
    // Pokaždé nový los prostředních kol; co minule nevyšlo, má přednost.
    this.show = plan(this.counts, this.played, false, this.online().length);
    this.played = this.show;
    this.seen = [];
    this.gid = newId(); this.started = Date.now(); this.batch = this.skips = 0; this.streak.clear();
    void this.run(from);
  }
  resume() {
    const s = this.opt.snapshot;
    if (!s) return;
    this.cat = s.cat; this.catsUsed = s.catsUsed;
    this.gid = s.gid ?? ''; this.started = s.started ?? 0; this.batch = s.sent ?? 0; this.skips = s.skips ?? 0;
    if (s.step < 0) return this.toLobby();
    void this.run(s.step);
  }
  /** Skok na libovolnou část (demo a zkoušení). */
  jump(step: Step) { if (!this.show.includes(step)) this.show = plan(this.counts, [], true); void this.run(Math.max(0, this.show.indexOf(step))); }
  skip() { if (this.running) this.skips++; this.skipSpeech = true; this.speaker.cancel(); this.clock.poke(); }

  pause(on: boolean) {
    this.clock.paused = this.state.paused = on;
    if (on) { this.speaker.cancel(); this.sfx.music(null); this.sfx.clip?.(null); }
    else {
      if (this.state.timer) this.state.timer = { ...this.state.timer, end: Date.now() + this.timerLeft };
      this.clock.poke();
    }
    if (on && this.state.timer) this.timerLeft = this.state.timer.end - Date.now();
    this.emit();
  }
  private timerLeft = 0;

  toLobby() {
    this.stop();
    this.step = -1;
    this.state.players = this.state.players.filter((p) => p.connected);
    for (const p of this.state.players) Object.assign(p, { score: 0, pos: 0, joker: true, fxLeft: ['led', 'barva', 'zrcadlo', 'tma'], stats: { answered: 0, correct: 0, ms: 0, hasty: 0, hit: 0, sent: 0, booms: 0 } });
    this.catsUsed = []; this.cat = null; this.leader = null;
    this.shot = '';
    this.sfx.music('lobby');
    this.set({ k: 'lobby' });
  }
  async openLobby() { this.sfx.music('lobby'); this.speaker.prefetch(ahead(this.S.start, 1)); await this.greet(pick(this.S.welcome)); }
  private async greet(text: string, mood: Mood = 'radost') { try { await this.say(text, mood); } catch (e) { if (!(e instanceof Cancelled)) throw e; } }

  stop() {
    this.clock.cancelAll();
    this.speaker.cancel();
    this.sfx.music(null); this.sfx.clip?.(null);
    this.fuse = null; this.handlers = {}; this.picks.clear();
    this.clock.paused = this.state.paused = false;
    this.state.timer = null;
    this.state.marks = null;
    this.state.say = { text: '', mood: 'ok', talking: false };
  }

  // ---------- statistiky (jen lidé) ----------
  private gid = ''; private started = 0; private batch = 0; private skips = 0;
  private asked: QuestionStat[] = [];
  private voted: VoteStat[] = [];
  private log(kind: AskKind, cat: string, q: string, right: string, answers: (AnswerStat & { p: Player })[]) {
    const people = answers.filter((a) => !isBot(a.p.pid)).map(({ part, ms, pick }) => ({ part, ms, pick }));
    if (people.length) this.asked.push({ kind, cat, q, right, answers: people });
  }
  // ---------- zpětná vazba ----------
  private ended: { id: string; rounds: { id: RoundId; name: string }[]; people: number; by: Set<string> } | null = null;
  /** Hru jde ohodnotit od vyhlášení až do konce další hry, i po návratu do lobby. */
  rateable(p: Player) {
    const e = this.ended, s = this.state.scene;
    return this.opt.onRate && e && !isBot(p.pid) && !e.by.has(p.pid) && (s.k === 'lobby' || (s.k === 'podium' && s.shown >= Math.min(3, s.order.length))) ? { id: e.id, rounds: e.rounds } : null;
  }
  private rate(p: Player, m: Rating) {
    const e = this.ended;
    if (!e || m.id !== e.id || !this.rateable(p) || !Number.isInteger(m.stars) || m.stars < 1 || m.stars > 5) return;
    e.by.add(p.pid);
    const list = (v: unknown) => (Array.isArray(v) ? [...new Set(v)].filter((x): x is number => isInt(x, ASPECTS.length)) : []), round = (v: unknown) => e.rounds.find((r) => r.id === v)?.id;
    this.opt.onRate?.({ id: e.id, pid: p.pid, stars: m.stars, good: list(m.good), bad: list(m.bad), best: round(m.best), worst: round(m.worst), note: typeof m.note === 'string' ? m.note.trim().slice(0, 500) : '', noTv: this.noTv, people: e.people });
    this.emit();
  }

  // ---------- nahlášení chybné otázky ----------
  private seenNo = Math.floor(Math.random() * 1e6);
  private seen: (Omit<FlagStat, 'why' | 'name'> & { id: number; by: Set<number> })[] = [];
  /** Volá se až ve chvíli, kdy se správná odpověď ukazuje všem. */
  private shown(kind: AskKind, cat: string, q: string, right: string, opts: string[]) { this.seen = [{ id: ++this.seenNo, kind, cat, q, right, opts, by: new Set<number>() }, ...this.seen].slice(0, 12); }
  flaggable() { const s = this.seen[0]; return this.opt.onFlag && s ? { id: s.id, q: s.q, right: s.right } : null; }
  private flag(p: Player, id: unknown, why: unknown) {
    const s = this.seen.find((x) => x.id === id);
    if (!s || s.by.has(p.seat) || !isInt(why, FLAGS.length)) return;
    s.by.add(p.seat);
    this.opt.onFlag?.({ kind: s.kind, cat: s.cat, q: s.q, right: s.right, opts: s.opts, why: FLAGS[why]!, name: p.name });
  }

  private report(finished: boolean) {
    const people = this.state.players.filter((p) => !isBot(p.pid)), rank = this.ranking(), chief = this.chief();
    if (!this.opt.onStat || !this.gid || !people.length) return;
    this.opt.onStat({
      id: this.gid, no: ++this.batch, started: this.started, ms: Date.now() - this.started, noTv: this.noTv, counts: this.counts,
      // Hlasování patří ke kolu, které po něm přijde.
      step: this.show[this.step] === 'vote' ? this.show[this.step + 1]! : this.show[this.step]!, finished, skips: this.skips,
      bots: this.state.players.flatMap((p) => botLevel(p.pid)?.id ?? []),
      people: people.map((p) => ({ pid: p.pid, name: p.name, score: p.score, place: rank.indexOf(p) + 1, answered: p.stats.answered, correct: p.stats.correct, ms: p.stats.ms, chief: p === chief, far: !!p.remote || this.noTv })),
      questions: this.asked, votes: this.voted,
    });
    this.asked = []; this.voted = [];
  }

  private planned = new Map<string, string>();
  private plan(k: Named, n: string) {
    const id = `${k}|${n}`, t = this.planned.get(id) ?? NAMED[k](n);
    this.planned.set(id, t);
    return t;
  }
  /** Nechá předem namluvit větu pro každé ze jmen. Nepoužité zůstanou na příště. */
  private prepare(k: Named, who: Player[]) { if (who.length) this.speaker.prefetch(who.map((p) => this.plan(k, p.name))); }
  private line(k: Named, n: string) {
    const t = this.plan(k, n);
    this.planned.delete(`${k}|${n}`);
    if (AGAIN.includes(k)) this.speaker.prefetch([t, this.plan(k, n)]);
    return t;
  }
  /** Větu řekne, jen když je hned (nebo za chviličku) po ruce. Jinak místo ní řekne obecnou, která už připravená je. */
  private async sayOr(text: string, spare: () => string, mood: Mood) {
    const ok = () => this.speaker.ready?.(text) ?? true;
    if (!ok()) { this.speaker.prefetch([text]); for (let i = 0; i < 8 && !ok(); i++) await this.clock.sleep(100); }
    await this.say(ok() ? text : spare(), mood);
  }
  private get quick(): Named { return this.age ? 'fastestKid' : 'fastest'; }
  private ranked = false;
  /** Po každé změně bodů se připraví, co moderátor řekne o prvním a posledním. */
  private standings() {
    if (this.ranked) return;
    this.ranked = true;
    setTimeout(() => {
      this.ranked = false;
      const now = [...this.state.players].sort((a, b) => b.score - a.score || a.seat - b.seat), first = now[0], tail = now.at(-1);
      if (!this.running || !first || !tail || this.show[this.step] === 'race') return;
      this.prepare(first.seat === this.leader ? 'stillLeader' : 'newLeader', [first]);
      if (now.length > 2 && tail.score < first.score) this.prepare(this.age ? 'lastKid' : 'last', [tail]);
    }, 0);
  }

  /** Hlášky se stahují postupně: pro kolo, které začíná, a pro to po něm. Kdo hru hned vypne, nestáhne zbytek nadarmo. */
  private warm() {
    const S = this.S, common = [...ahead(S.allRight, 2), ...ahead(S.noneRight, 4), ...ahead(S.someRight, 8), ...ahead(S.oneRight, 2)];
    const lines: Record<Step, string[]> = {
      vote: ahead(S.vote, 1), fast: [...ahead(S.fast, 1), ...common], truth: ahead(S.truth, 1), buzzer: ahead(S.buzzer, 1), bomb: ahead(S.bomb, 1), bet: ahead(S.bet, 1), guess: ahead(S.guess, 1), steal: ahead(S.steal, 1), sabotage: [...ahead(S.sabotage, 1), ...ahead(S.sabotagePick, 5), ...ahead(S.noSabotage, 1)], order: ahead(S.order, 1),
      look: ahead(S.look, 1), race: [...ahead(S.race, 1), ...ahead(S.noBack, 1)], pie: ahead(S.pie, 1), boil: ahead(S.boil, 1), dare: [...ahead(S.dare, 1), ...ahead(S.dareFail, 3)], snap: ahead(S.snap, 1), slow: ahead(S.slow, 1), podium: [...ahead(S.podium, 1), ...ahead(S.awards, 1), ...ahead(S.bye, 1)],
    };
    // Hlasování patří ke kolu za ním, proto se počítají jen kola.
    const next = this.show.slice(this.step), at = next.findIndex((x) => x !== 'vote'), after = next.findIndex((x, i) => i > at && x !== 'vote');
    this.speaker.prefetch([...next.slice(0, (after < 0 ? at : after) + 1).flatMap((x) => lines[x]), ...common, ...(this.step ? ahead(S.quip, 1) : [])]);
    // Věty se jmény pro kolo, které teď přijde (i když se před ním ještě hlasuje).
    const q = this.quick, names: Partial<Record<Step, Named[]>> = {
      fast: [q], bet: [q], look: [q], boil: [q], sabotage: [q], steal: [q, this.age ? 'thiefKid' : 'thief'], pie: [q, 'pieThrow'], order: ['fastest'], guess: ['closest'], buzzer: ['buzzes', 'fastest'], snap: ['fastest'], slow: ['fastest'],
      bomb: [this.age ? 'boomKid' : 'boom'], dare: [this.age ? 'dareKid' : 'dareTurn', 'dareTo'],
    };
    this.standings();
    for (const k of names[next[at]!] ?? []) this.prepare(k, this.online());
  }

  private async run(from: number) {
    this.stop();
    const first = !this.running;
    this.step = from;
    this.asked = []; this.voted = []; // nedohrané kolo se hraje znovu
    this.emit();
    try {
      if (first && from === 0) { this.warm(); this.sfx.play('cheer'); await this.say(pick(this.S.start), 'radost'); }
      for (; this.step < this.show.length; this.step++) {
        // Zbyli jen dva? Zlodějna, Dortová bitva i Sabotáže se vynechají, i s hlasováním před nimi.
        const crowd = needsCrowd(this.show[this.step]) || (this.show[this.step] === 'vote' && needsCrowd(this.show[this.step + 1]));
        if (crowd && this.step !== from && this.online().length < CROWD_FROM) continue;
        if (this.show[this.step] === 'podium') this.report(true);
        else if (this.show[this.step - 1] !== 'vote') this.report(false);
        this.opt.onSnapshot?.(this.photo());
        this.warm();
        this.bank.progress = this.show.length > 1 ? this.step / (this.show.length - 1) : 0.5;
        await this[this.show[this.step]!]();
        this.opt.onHistory?.(this.bank.history());
      }
      // Po závěru se dá pokračovat jen další hrou se stejnými hráči.
      this.opt.onSnapshot?.({ ...this.photo(), step: -1 });
    } catch (e) { if (!(e instanceof Cancelled)) throw e; }
  }

  // ---------- stavební kameny ----------
  private async say(text: string, mood: Mood = 'ok') {
    const no = ++this.sayNo;
    let done = false;
    this.skipSpeech = false;
    this.state.say = { text, mood, talking: true };
    this.emit();
    void this.speaker.speak(text).then(() => { done = true; this.clock.poke(); });
    await this.clock.until(() => done || this.skipSpeech || no !== this.sayNo, 25000);
    if (no !== this.sayNo) return; // mezitím začala jiná hláška
    if (!done) this.speaker.cancel();
    this.state.say = { ...this.state.say, talking: false };
    this.emit();
  }
  /** Nejmenším dětem moderátor přečte i možnosti, ať můžou hrát, i když ještě nečtou. */
  private aloud = (q: Question) => `${q.opts.slice(0, -1).join(', ')}, nebo ${q.opts.at(-1)}?`;
  private readOpts(q: Question) { if (this.age === 9) this.saySoon(this.aloud(q)); }
  private hush() { if (this.age === 9 && this.state.say.talking) { this.skipSpeech = true; this.speaker.cancel(); this.clock.poke(); } }
  /** Věty, které bude moderátor u otázek číst. */
  private texts = (qs: Question[]) => qs.flatMap((q) => (this.age === 9 ? [q.q, this.aloud(q)] : [q.q]));
  /** Řekne větu a nečeká na její konec. */
  private saySoon(text: string, mood: Mood = 'ok') { void this.greet(text, mood); }

  private setTimer(ms: number | null) { this.state.timer = ms === null ? null : { end: Date.now() + ms, dur: ms }; }
  private everyone = (has: (seat: number) => boolean) => this.online().length > 0 && this.online().every((p) => has(p.seat));

  /** Každý druh kola má hudbu ve své náladě. */
  private get tune(): Parameters<Sounds['music']>[0] {
    const k = this.show[this.step];
    if (k === 'race') return 'race';
    if (k === 'bomb' || k === 'boil' || k === 'snap' || k === 'buzzer') return 'napeti';
    if (k === 'pie' || k === 'sabotage' || k === 'dare') return 'legrace';
    return k === 'bet' || k === 'steal' || k === 'guess' ? 'kasino' : 'think';
  }
  private async intro(title: string, rules: string[], line: string) {
    this.sfx.play('kolo');
    this.sfx.play('clap');
    this.vibe(null, [60]);
    this.set({ k: 'intro', title, rules });
    await this.clock.sleep(700);
    await this.say(line, 'radost');
    await this.clock.sleep(600);
  }

  /** Trest za chybu. V dětské hře se nestrhává nic. */
  private lose(p: Player, n: number) { return this.age ? 0 : this.add(p, -n); }
  /** Body dolů patří jen do pravidel pro dospělé. */
  private rule = (grown: string, kids: string) => (this.age ? kids : grown);
  private add(p: Player, delta: number) {
    const before = p.score;
    p.score = Math.max(0, p.score + delta);
    this.standings();
    return p.score - before;
  }

  /** Otevře odpovídání a sbírá první odpověď každého hráče. Čas reakce měří mobil, aby nerozhodovala odezva sítě. */
  private collect(id: number, max: number, allowed: (seat: number) => boolean, onPick: (p: Player) => void, /** Vyřazené možnosti. */ bad: number[] = []) {
    this.picks.clear();
    this.openedAt = this.clock.now;
    this.handlers = {
      answer: (p, m) => {
        if (m.id !== id || this.picks.has(p.seat) || !allowed(p.seat) || !isInt(m.i, max) || bad.includes(m.i)) return;
        const host = this.clock.now - this.openedAt;
        const own = typeof m.ms === 'number' && m.ms >= 0 ? m.ms : host;
        this.picks.set(p.seat, { i: m.i, ms: Math.round(Math.min(host, Math.max(own, host - 1500))) });
        onPick(p);
      },
    };
  }
  /** Jen pro boty v demu. */
  peekCorrect = () => this.correct;
  /** Správné pořadí položek, jen pro počítačové soupeře. */
  private rank: number[] | null = null;
  peekOrder = () => (this.rank ? [...this.rank] : null);

  private note(p: Player, ok: boolean, ms: number, limit: number) {
    p.stats.answered++; p.stats.ms += ms;
    if (ok) p.stats.correct++;
    else if (ms < limit * 0.3) p.stats.hasty++;
  }

  // ---------- hlasování ----------
  async vote() {
    const cats = this.bank.categories(this.catsUsed, this.show[this.step + 1] === 'buzzer' ? this.bank.blind : undefined);
    const votes: Record<number, number> = {};
    this.set({ k: 'vote', round: ROUNDS.find((r) => r.id === this.show[this.step + 1])?.name ?? '', cats, votes, joker: null, win: null });
    this.sfx.music(this.tune);
    let joker: { seat: number; cat: number } | null = null;
    this.handlers = {
      // O tématu rozhodují lidé, hlasy soupeřů se nepočítají.
      vote: (p, m) => { if (!isBot(p.pid) && isInt(m.cat, 4)) { votes[p.seat] = m.cat; this.patch({ votes: { ...votes } }); this.sfx.play('pop'); } },
      joker: (p, m) => {
        if (joker || isBot(p.pid) || !p.joker || !isInt(m.cat, 4)) return;
        joker = { seat: p.seat, cat: m.cat };
        p.joker = false;
      },
    };
    this.setTimer(this.T.vote);
    this.saySoon(pick(this.S.vote));
    this.speaker.prefetch(cats.map((c) => this.plan('category', c.name)));
    await this.clock.until(() => !!joker || (this.people().length > 0 && this.people().every((p) => p.seat in votes)), this.T.vote);
    this.handlers = {}; this.setTimer(null); this.sfx.music(null);
    let win: number;
    const j = joker as { seat: number; cat: number } | null;
    if (j) win = j.cat;
    else {
      const count = cats.map((_, i) => Object.values(votes).filter((v) => v === i).length);
      const top = Math.max(...count);
      win = shuffle(cats.map((_, i) => i).filter((i) => count[i] === top))[0]!;
    }
    this.cat = cats[win]!.id;
    this.voted.push({ offered: cats.map((c) => c.name), won: cats[win]!.name, joker: !!j });
    this.catsUsed = [...this.catsUsed, this.cat];
    this.sfx.play(j ? 'fanfare' : 'reveal');
    this.patch({ win, joker: j?.seat ?? null });
    const theme = this.line('category', cats[win]!.name);
    await this.sayOr(j ? L.joker(this.name(j.seat), cats[win]!.name) : theme, () => theme, j ? 'sok' : 'radost');
    await this.clock.sleep(700);
  }

  // ---------- společná otázka pro všechny ----------
  private async ask(q: Question, mode: Mode, no: number, of: number, limit: number, fx: Record<number, Fx[]>, score: (p: Player, ok: boolean, answered: boolean, ms: number) => number, /** Kdo v tomhle kole skončil a už neodpovídá. */ bench: number[] = []) {
    const id = ++this.qid;
    this.picks.clear();
    this.correct = q.correct;
    const scene = { k: 'question' as const, mode, id, no, of, cat: q.cat, q: q.q, note: null, opts: q.opts, open: false, answered: [] as number[], fx, bench, reveal: null, ...(q.media ? { media: q.media } : {}) };
    this.set(scene);
    this.sfx.play('whoosh');
    await this.clock.sleep(250);
    await this.say(q.q, 'napeti');
    const answered: number[] = [];
    this.collect(id, q.opts.length, (seat) => !bench.includes(seat), (p) => { answered.push(p.seat); this.sfx.buzz(p.buzz); this.patch({ answered: [...answered] }); });
    this.setTimer(limit);
    if (q.media?.kind === 'z') this.sfx.clip?.(q.media.src); else this.sfx.music(this.tune);
    this.vibe(null, [40]);
    this.patch({ open: true });
    if (mode !== 'truth' && q.media?.kind !== 'z') this.readOpts(q);
    await this.clock.until(() => this.everyone((s) => this.picks.has(s) || bench.includes(s)), limit);
    const late = !this.everyone((s) => this.picks.has(s) || bench.includes(s));
    this.handlers = {}; this.setTimer(null); this.sfx.music(null); this.sfx.clip?.(null); this.hush();
    this.patch({ open: false });
    if (late) this.sfx.play('gong');
    await this.clock.sleep(700);

    const out: Record<number, Outcome> = {};
    const playing = this.state.players.filter((p) => !bench.includes(p.seat));
    for (const p of playing) {
      const a = this.picks.get(p.seat);
      const ok = a?.i === q.correct;
      if (a) this.note(p, ok, a.ms, limit);
      else if (p.connected) this.note(p, false, limit, limit);
      out[p.seat] = { i: a?.i ?? null, ok, ms: a?.ms ?? null, delta: score(p, ok, !!a, a?.ms ?? limit) };
    }
    this.log(mode, q.cat, q.q, q.opts[q.correct]!, playing.filter((p) => p.connected || this.picks.has(p.seat)).map((p) => { const a = this.picks.get(p.seat); return { p, part: a?.i === q.correct ? 1 : 0, ms: a?.ms ?? null, pick: a ? q.opts[a.i]! : null }; }));
    const right = this.online().filter((p) => out[p.seat]?.ok);
    this.sfx.play(right.length ? 'right' : 'wrong');
    this.crowd(right.length, mode === 'truth' && q.correct === 1);
    for (const p of playing) this.streak.set(p.seat, out[p.seat]!.ok ? (this.streak.get(p.seat) ?? 0) + 1 : 0);
    for (const k of [3, 5, 8] as const) this.prepare(`streak${k}`, right.filter((p) => this.streak.get(p.seat) === k - 1));
    this.shown(mode, q.cat, q.q, q.opts[q.correct]!, q.opts);
    this.patch({ reveal: { correct: q.correct, out } });
    for (const p of this.online()) if (out[p.seat]) this.vibe(p.seat, out[p.seat]!.ok ? [40, 60, 40] : [250]);
    return { out, right };
  }

  private streak = new Map<number, number>();
  /** Jak zareaguje publikum na odpovědi. */
  private crowd(right: number, joke = false) {
    const all = this.online().length;
    if (!right) this.sfx.play(Math.random() < 0.55 ? 'aww' : Math.random() < 0.5 ? 'crickets' : 'trombone');
    else if (joke && Math.random() < 0.5) this.sfx.play('laugh');
    else this.sfx.play(right === all && all > 1 ? 'cheer' : 'clap');
  }

  /** Bomba putuje po řadě: další připojený hráč podle čísla místa, za posledním zase první. */
  nextSeat(seat: number): number {
    const on = this.online();
    return (on.find((p) => p.seat > seat) ?? on[0] ?? this.bySeat(seat)).seat;
  }

  private async react(right: Player[], out: Record<number, Outcome>) {
    const fastest = [...right].sort((a, b) => out[a.seat]!.ms! - out[b.seat]!.ms!)[0];
    // Série od tří správných za sebou, ale ne pokaždé stejný hráč dokola.
    const hot = right.filter((p) => { const k = this.streak.get(p.seat) ?? 0; return k === 3 || k === 5 || k === 8; })[0];
    if (!right.length) await this.say(pick(this.S.noneRight), 'sok');
    else if (hot) await this.sayOr(this.line(`streak${this.streak.get(hot.seat) as 3 | 5 | 8}`, hot.name), () => pick(this.S.someRight), 'radost');
    else if (right.length === 1 && this.online().length > 2 && Math.random() < 0.5) await this.say(pick(this.S.oneRight), 'radost');
    else if (right.length === this.online().length && right.length > 2) await this.say(pick(this.S.allRight), 'radost');
    else if (Math.random() < 0.6) await this.sayOr(this.line(this.quick, fastest!.name), () => pick(this.S.someRight), 'radost');
    else await this.say(pick(this.S.someRight), 'radost');
    await this.clock.sleep(1500);
  }

  // ---------- 1. kolo: Rychlé prsty ----------
  async fast() {
    const n = this.counts.fast;
    // Průřez tématy bez hlasování: každá otázka je odjinud.
    const qs = this.bank.take(n, null);
    this.speaker.prefetch(this.texts(qs));
    const before = this.scores();
    await this.intro('Rychlé prsty', ['Každá otázka je z jiného tématu', 'Odpovídají všichni najednou', 'Správně: 250 až 500 bodů podle rychlosti'], pick(this.S.fast));
    for (const [i, q] of qs.entries()) {
      const { right, out } = await this.ask(q, 'fast', i + 1, n, this.T.fast, {}, (p, ok, _a, ms) => (ok ? this.add(p, 250 + Math.round((25 * (this.T.fast - ms)) / this.T.fast) * 10) : 0));
      await this.react(right, out);
    }
    await this.showScores('Po rychlých prstech', before);
  }

  // ---------- 2. kolo: Pravda, nebo lež ----------
  async truth() {
    const n = this.counts.truth;
    const qs = this.bank.takeClaims(n);
    this.speaker.prefetch([...qs.map((x) => x.text), ...qs.filter((x) => !x.yes).map((x) => x.fix), ...ahead(this.S.truthYes, qs.length), ...ahead(this.S.truthNo, qs.length)]);
    const before = this.scores();
    await this.intro('Pravda, nebo lež', ['Uslyšíš jedno tvrzení', 'Správně: 150 až 300 bodů', this.rule('Špatně: minus 100 bodů', 'Za chybu se nic nestrhává')], pick(this.S.truth));
    for (const [i, x] of qs.entries()) {
      await this.ask({ key: x.key, cat: x.cat, q: x.text, opts: ['Pravda', 'Lež'], correct: x.yes ? 0 : 1 }, 'truth', i + 1, n, this.T.truth, {}, (p, ok, answered, ms) => (ok ? this.add(p, 150 + Math.round((15 * (this.T.truth - ms)) / this.T.truth) * 10) : answered ? this.lose(p, 100) : 0));
      if (!x.yes) this.patch({ note: x.fix });
      // Zvlášť, aby se obě věty daly uložit a pouštět znovu.
      await this.say(pick(x.yes ? this.S.truthYes : this.S.truthNo), x.yes ? 'radost' : 'sok');
      if (!x.yes) await this.say(x.fix);
      await this.clock.sleep(900);
    }
    await this.showScores('Po pravdách a lžích', before);
  }

  // ---------- 3. kolo: Souboj bzučáků ----------
  async buzzer() {
    const n = this.counts.buzzer;
    // Bzučí se dřív, než jsou možnosti vidět.
    const qs = this.bank.take(n, this.cat, false, this.bank.blind);
    this.speaker.prefetch([...this.texts(qs), ...ahead(this.S.nobody, 3)]);
    const before = this.scores();
    await this.intro('Souboj bzučáků', ['Kdo zabzučí první, odpovídá', 'Možnosti jsou první 3 vteřiny schované', this.rule('Napoprvé: plus, nebo minus 400 bodů', 'Napoprvé: 400 bodů, za chybu se nic nestrhává'), 'Po chybě ubude možnost: hraje se o 300, pak o 200'], pick(this.S.buzzer));
    for (const [i, q] of qs.entries()) {
      const id = ++this.qid;
      const out: number[] = [], bad: number[] = [], tried: Tried[] = [];
      this.correct = q.correct;
      this.picks.clear();
      const scene = { k: 'buzzer' as const, tried, worth: buzzWorth(q.opts.length), id, no: i + 1, of: n, cat: q.cat, q: q.q, opts: q.opts, phase: 'listen' as const, open: false, holder: null, out, bad, picked: null, correct: null };
      this.set(scene);
      this.saySoon(q.q, 'napeti');
      let winner: Player | null = null;
      // Na bzučák se smí už během čtení. Po dočtení zůstanou možnosti tři vteřiny schované, pak se ukážou a běží ještě devět sekund.
      let open = false;
      for (;;) {
        const t0 = this.clock.now;
        const pressed = new Map<number, number>();
        this.handlers = {
          press: (p, m) => {
            if (m.id !== id || out.includes(p.seat) || pressed.has(p.seat)) return;
            const host = this.clock.now - t0, own = typeof m.ms === 'number' && m.ms >= 0 ? m.ms : host;
            pressed.set(p.seat, Math.min(host, Math.max(own, host - 1000)));
          },
        };
        const free = () => this.online().some((p) => !out.includes(p.seat));
        await this.clock.until(() => pressed.size > 0 || !this.state.say.talking || !free(), 25000);
        if (!pressed.size && free()) {
          this.setTimer(this.T.buzz + (open ? 0 : this.T.buzzHide));
          this.emit();
          if (!open) {
            await this.clock.until(() => pressed.size > 0 || !free(), this.T.buzzHide);
            if (!pressed.size && free()) { open = true; this.sfx.play('pop'); this.patch({ open }); this.readOpts(q); }
          }
          await this.clock.until(() => pressed.size > 0 || !free(), this.T.buzz);
        }
        if (!pressed.size) { this.handlers = {}; this.setTimer(null); break; }
        await this.clock.sleep(350); // dojdou i stisky z pomalejšího připojení
        this.handlers = {};
        const seat = [...pressed].sort((a, b) => a[1] - b[1])[0]![0], h = this.bySeat(seat), worth = buzzWorth(q.opts.length - bad.length);
        open = true;
        this.speaker.cancel();
        this.sfx.buzz(h.buzz);
        this.vibe(seat, [80]);
        this.collect(id, 4, (x) => x === seat, () => this.sfx.play('pop'), bad);
        this.setTimer(this.T.buzzAnswer);
        this.patch({ phase: 'answer', open, holder: seat, picked: null });
        this.saySoon(this.line('buzzes', h.name));
        await this.clock.until(() => this.picks.has(seat) || !this.isOnline(seat), this.T.buzzAnswer);
        this.handlers = {}; this.setTimer(null);
        const a = this.picks.get(seat), ok = a?.i === q.correct;
        this.note(h, ok, a?.ms ?? this.T.buzzAnswer, this.T.buzzAnswer);
        this.log('buzzer', q.cat, q.q, q.opts[q.correct]!, [{ p: h, part: ok ? 1 : 0, ms: a?.ms ?? null, pick: a ? q.opts[a.i]! : null }]);
        if (ok) this.add(this.bySeat(seat), worth); else this.lose(this.bySeat(seat), worth);
        this.sfx.play(ok ? 'right' : 'wrong');
        this.sfx.play(ok ? 'clap' : 'aww');
        this.vibe(seat, ok ? [40, 60, 40] : [250]);
        if (ok) { winner = h; this.patch({ phase: 'right', picked: a!.i, correct: q.correct }); break; }
        out.push(seat);
        if (a) { bad.push(a.i); tried.push({ seat, i: a.i }); }
        this.patch({ phase: 'wrong', picked: a?.i ?? null, out: [...out], bad: [...bad], tried: [...tried] });
        await this.clock.sleep(2200);
        // Když zbývá jediná možnost, už se nehádá: ukáže se řešení a jde se dál.
        if (!free() || bad.length >= q.opts.length - 1) break;
        this.picks.clear();
        this.patch({ phase: 'listen', holder: null, picked: null, worth: buzzWorth(q.opts.length - bad.length) });
      }
      this.shown('buzzer', q.cat, q.q, q.opts[q.correct]!, q.opts);
      if (winner) await this.sayOr(this.line('fastest', winner.name), () => pick(this.S.someRight), 'radost');
      else { this.sfx.play('gong'); if (!out.length) this.sfx.play('crickets'); this.patch({ phase: 'nobody', holder: null, picked: null, correct: q.correct }); await this.say(pick(this.S.nobody), 'sok'); }
      await this.clock.sleep(1300);
    }
    await this.showScores('Po souboji bzučáků', before);
  }

  // ---------- 5. kolo: Vsaď si ----------
  async bet() {
    const n = this.counts.bet;
    const qs = this.bank.take(n, null);
    this.speaker.prefetch([...this.texts(qs), ...ahead(this.S.betGo, qs.length)]);
    const before = this.scores();
    await this.intro('Vsaď si', ['Vidíš jen téma', 'Vsaď, kolik si troufneš', 'Správně sázku získáš, špatně ji ztratíš'], pick(this.S.bet));
    for (const [i, q] of qs.entries()) {
      const bets = new Map<number, number>();
      this.handlers = {
        bet: (p, m) => {
          if (bets.has(p.seat) || !betAmounts(p.score).includes(m.amount)) return;
          bets.set(p.seat, m.amount);
          this.sfx.play('sazka');
          this.patch({ ready: [...bets.keys()] });
        },
      };
      this.setTimer(this.T.bet);
      this.sfx.music(this.tune);
      this.set({ k: 'bet', no: i + 1, of: n, cat: q.cat, ready: [] });
      // Dvě věty zvlášť: „Téma zní“ je nahrané předem a dá se použít znovu.
      const no = this.qid + i, ask = () => this.state.scene.k === 'bet' && this.qid + i === no;
      void this.greet(L.categoryAll(q.cat)[0]!, 'napeti').then(() => { if (ask() && !this.state.say.talking && !this.state.paused && this.state.timer) this.saySoon(pick(this.S.betGo)); });
      await this.clock.until(() => this.everyone((x) => bets.has(x)), this.T.bet);
      this.handlers = {}; this.setTimer(null); this.sfx.music(null);
      const { right, out } = await this.ask(q, 'bet', i + 1, n, this.T.betAnswer, {}, (p, ok) => { const b = bets.get(p.seat) ?? (p.connected ? 100 : 0); return this.add(p, ok ? b : -b); });
      await this.react(right, out);
    }
    await this.showScores('Po sázkách', before);
  }

  // ---------- 6. kolo: Tipni číslo ----------
  async guess() {
    const n = this.counts.guess;
    const tasks = this.bank.takeGuesses(n);
    this.speaker.prefetch(tasks.map((t) => t.q));
    const before = this.scores();
    await this.intro('Tipni číslo', ['Nejbližší tip: 500 bodů', 'Druhý 300, třetí 150', 'Přesná trefa: 300 navíc'], pick(this.S.guess));
    for (const [i, t] of tasks.entries()) {
      const id = ++this.qid;
      this.correct = t.value;
      const got = new Map<number, number>(), took = new Map<number, number>();
      let t0 = 0;
      this.set({ k: 'guess', id, no: i + 1, of: n, q: t.q, unit: t.unit, min: t.min, max: t.max, step: t.step, open: false, done: [], reveal: null });
      await this.say(t.q, 'napeti');
      this.handlers = {
        guess: (p, m) => {
          if (m.id !== id || got.has(p.seat) || typeof m.value !== 'number' || !Number.isFinite(m.value)) return;
          got.set(p.seat, Math.min(t.max, Math.max(t.min, Math.round(m.value))));
          took.set(p.seat, this.clock.now - t0);
          this.sfx.buzz(p.buzz);
          this.patch({ done: [...got.keys()] });
        },
      };
      t0 = this.clock.now;
      this.setTimer(this.T.guess);
      this.sfx.music(this.tune);
      this.patch({ open: true });
      await this.clock.until(() => this.everyone((x) => got.has(x)), this.T.guess);
      this.handlers = {}; this.setTimer(null); this.sfx.music(null);
      const miss = (seat: number) => Math.abs(got.get(seat)! - t.value);
      const distances = [...new Set([...got.keys()].map(miss))].sort((a, b) => a - b);
      const out: Record<number, { value: number | null; delta: number; place: number }> = {};
      for (const p of this.state.players) {
        const g = got.get(p.seat);
        if (g === undefined) { out[p.seat] = { value: null, delta: 0, place: 0 }; continue; }
        const place = distances.indexOf(miss(p.seat)) + 1;
        out[p.seat] = { value: g, place, delta: this.add(p, ([500, 300, 150][place - 1] ?? 0) + (g === t.value ? 300 : 0)) };
      }
      this.log('guess', '', t.q, `${t.value} ${t.unit}`.trim(), this.state.players.filter((p) => p.connected || got.has(p.seat)).map((p) => ({ p, part: got.has(p.seat) ? 1 - Math.min(1, miss(p.seat) / (t.max - t.min)) : 0, ms: took.get(p.seat) ?? null, pick: got.has(p.seat) ? String(got.get(p.seat)) : null })));
      const best = [...got.keys()].filter((x) => miss(x) === distances[0]).map((x) => this.name(x)), who = best.join(' a ');
      const verdict = !best.length ? pick(this.S.nobody) : distances[0] === 0 ? L.bullseye(best[0]!) : this.line('closest', who);
      this.speaker.prefetch([verdict]);
      this.sfx.play('drum');
      await this.clock.sleep(this.T.drum);
      this.sfx.play('reveal');
      this.sfx.play(distances[0] === 0 ? 'cheer' : got.size ? 'clap' : 'crickets');
      this.shown('guess', '', t.q, `${t.value} ${t.unit}`.trim(), []);
      this.patch({ open: false, reveal: { value: t.value, out } });
      await this.sayOr(verdict, () => pick(this.S.someRight), 'radost');
      await this.clock.sleep(1800);
    }
    await this.showScores('Po tipování', before);
  }

  // ---------- 8. kolo: Zlodějna ----------
  async steal() {
    const n = this.counts.steal;
    const qs = this.bank.take(n, this.cat);
    this.speaker.prefetch(this.texts(qs));
    const before = this.scores();
    await this.intro('Zlodějna', ['Správně: 200 bodů', 'Nejrychlejší navíc okrade soupeře', 'Kořist: až 300 bodů'], pick(this.S.steal));
    for (const [i, q] of qs.entries()) {
      const { right, out } = await this.ask(q, 'steal', i + 1, n, this.T.steal, {}, (p, ok) => (ok ? this.add(p, 200) : 0));
      const thief = [...right].sort((a, b) => out[a.seat]!.ms! - out[b.seat]!.ms!)[0];
      const prey = this.online().filter((p) => p.seat !== thief?.seat);
      if (!thief || !prey.length) { await this.react(right, out); continue; }
      await this.clock.sleep(1600);
      let victim: number | null = null;
      this.handlers = { target: (p, m) => { if (p.seat === thief.seat && prey.some((x) => x.seat === m.seat)) victim = m.seat; } };
      this.setTimer(this.T.stealPick);
      this.set({ k: 'steal', thief: thief.seat, victim: null, amount: 0 });
      this.saySoon(this.line(this.age ? 'thiefKid' : 'thief', thief.name), 'napeti');
      this.speaker.prefetch([...prey].sort((a, b) => b.score - a.score).slice(0, 5).map((p) => L.stolen(thief.name, p.name, points(Math.min(300, p.score)))));
      await this.clock.until(() => victim !== null || !this.isOnline(thief.seat), this.T.stealPick);
      this.handlers = {}; this.setTimer(null);
      // Kdo nevybere včas, tomu padne za oběť nejbohatší soupeř.
      const v = this.bySeat(victim ?? [...prey].sort((a, b) => b.score - a.score)[0]!.seat);
      const amount = -this.add(v, -300);
      this.add(this.bySeat(thief.seat), amount);
      this.sfx.play('cash'); this.sfx.play('ooh');
      this.vibe(v.seat, [200, 60, 200]);
      this.patch({ victim: v.seat, amount });
      await this.say(L.stolen(thief.name, v.name, points(amount)), 'sok');
      await this.clock.sleep(1200);
    }
    await this.showScores('Po zlodějně', before);
  }

  // ---------- 4. kolo: Horká brambora ----------
  async bombRound(no: number, of: number, first: Player, supply: () => Question) {
    let holder = first;
    const base = () => ({ k: 'bomb' as const, id: 0, no, of, cat: '', q: '', opts: [] as string[], holder: holder.seat, phase: 'ready' as const, heat: 0, picked: null, correct: null });
    this.set(base());
    this.vibe(holder.seat, [100, 50, 100]);
    await this.say(this.line('bombStart', holder.name), 'napeti');
    this.prepare(this.age ? 'boomKid' : 'boom', this.online());
    const now = this.clock.now;
    const end = now + (24000 + Math.random() * 20000) * SLOWER[this.age];
    this.fuse = { start: now, end, next: now };
    const exploded = () => this.clock.now >= end;

    while (!exploded()) {
      const q = supply();
      const id = ++this.qid;
      this.correct = q.correct;
      const h = holder;
      this.collect(id, 4, (s) => s === h.seat, () => this.sfx.buzz(h.buzz));
      const heat = this.state.scene.k === 'bomb' ? this.state.scene.heat : 0;
      this.setTimer(this.T.bomb);
      this.set({ ...base(), id, cat: q.cat, q: q.q, opts: q.opts, phase: 'answer', heat });
      if (this.age === 9) { const no = this.qid; void this.greet(q.q, 'napeti').then(() => { if (this.qid === no && !this.picks.has(h.seat) && this.state.scene.k === 'bomb' && !this.state.say.talking) this.readOpts(q); }); }
      else this.saySoon(q.q, 'napeti');
      await this.clock.until(() => this.picks.has(h.seat) || exploded() || !this.isOnline(h.seat), this.T.bomb);
      this.setTimer(null); this.handlers = {};
      if (exploded()) break;
      const a = this.picks.get(h.seat);
      const ok = a?.i === q.correct;
      this.note(this.bySeat(h.seat), ok, a?.ms ?? this.T.bomb, this.T.bomb);
      this.log('bomb', q.cat, q.q, q.opts[q.correct]!, [{ p: h, part: ok ? 1 : 0, ms: a?.ms ?? null, pick: a ? q.opts[a.i]! : null }]);
      this.sfx.play(ok ? 'right' : 'wrong');
      this.vibe(h.seat, ok ? [40] : [200]);
      if (ok) this.add(this.bySeat(h.seat), 100);
      this.shown('bomb', q.cat, q.q, q.opts[q.correct]!, q.opts);
      this.patch({ phase: ok ? 'right' : 'wrong', picked: a?.i ?? null, correct: q.correct });
      await this.clock.until(exploded, ok ? 1000 : 2600);
      if (exploded()) break;
      const gone = !this.isOnline(h.seat);
      const next = this.nextSeat(h.seat);
      if ((!ok && !gone) || next === h.seat) continue;
      const target = next;
      holder = this.bySeat(target);
      this.sfx.play('whoosh');
      this.vibe(target, [80, 40, 80]);
      this.patch({ holder: target, phase: 'ready' });
      await this.clock.until(exploded, 700);
    }

    this.fuse = null; this.handlers = {}; this.setTimer(null);
    const victim = this.bySeat(holder.seat);
    victim.stats.booms++;
    this.lose(victim, 400);
    if (this.age) for (const p of this.online()) if (p.seat !== victim.seat) this.add(p, 200);
    this.sfx.play('boom');
    if (no < of) this.prepare('bombStart', [this.bySeat(this.nextSeat(victim.seat))]);
    this.vibe(null, [80]);
    this.vibe(victim.seat, [600, 80, 300]);
    this.patch({ phase: 'boom', heat: 1 });
    await this.clock.sleep(500);
    this.sfx.play(Math.random() < 0.6 ? 'gasp' : 'laugh');
    await this.clock.sleep(700);
    await this.say(this.line(this.age ? 'boomKid' : 'boom', victim.name), 'sok');
    await this.clock.sleep(900);
    return victim;
  }
  async bomb() {
    const before = this.scores();
    const rounds = this.counts.bomb;
    const pool = this.bank.take(6, this.cat);
    this.speaker.prefetch(this.texts(pool));
    const supply = () => {
      if (pool.length < 3) { const more = this.bank.take(1, this.cat); this.speaker.prefetch(this.texts(more)); pool.push(...more); }
      return pool.shift()!;
    };
    let start = shuffle(this.online())[0] ?? this.state.players[0]!;
    this.prepare('bombStart', [start]);
    await this.intro('Horká brambora', ['Bomba jde po řadě od hráče k hráči', 'Správně: 100 bodů a předáváš ji dál', 'Špatně: zůstává ti a tiká', this.rule('Výbuch: minus 400 bodů', 'Výbuch: všichni ostatní dostanou 200 bodů')], pick(this.S.bomb));
    for (let r = 1; r <= rounds; r++) {
      const victim = await this.bombRound(r, rounds, start, supply);
      start = this.bySeat(this.nextSeat(victim.seat));
    }
    await this.showScores('Po výbuších', before);
  }

  // ---------- 7. kolo: Sabotáže ----------
  async sabotage() {
    const n = this.counts.sabotage;
    const before = this.scores();
    const qs = this.bank.take(n, this.cat);
    this.speaker.prefetch(this.texts(qs));
    for (const p of this.state.players) p.fxLeft = ['led', 'barva', 'zrcadlo', 'tma'];
    await this.intro('Sabotáže', ['Před otázkou zavař soupeři mobil', 'Každou sabotáž máš jen jednou', 'Správně: 300 až 600 bodů'], pick(this.S.sabotage));
    for (const [i, q] of qs.entries()) {
      if (i > 0 && i % 4 === 0) for (const p of this.state.players) p.fxLeft = ['led', 'barva', 'zrcadlo', 'tma'];
      const chosen = new Map<number, { fx: Fx; to: number } | null>(), said = new Map<number, string>();
      this.handlers = {
        sabotage: (p, m) => {
          if (chosen.has(p.seat)) return;
          if (m.fx === null) chosen.set(p.seat, null);
          else if (m.fx in FX && p.fxLeft.includes(m.fx) && m.seat !== p.seat && this.online().some((o) => o.seat === m.seat)) {
            chosen.set(p.seat, { fx: m.fx, to: m.seat });
            // Ohlásí se jen jedna sabotáž, tak se chystá pár prvních.
            if (said.size < 3) { said.set(p.seat, L.sabotage(p.name, this.name(m.seat), m.fx)); this.speaker.prefetch([said.get(p.seat)!]); }
            if ([...chosen.values()].filter((c) => c?.to === m.seat).length === 3) this.prepare('mostHit', [this.bySeat(m.seat)]);
          }
          else return;
          this.sfx.play('pop');
          this.patch({ ready: [...chosen.keys()] });
        },
      };
      this.setTimer(this.T.sabotagePick);
      this.sfx.music(this.tune);
      this.set({ k: 'sabotage', ready: [], list: null });
      this.saySoon(pick(this.S.sabotagePick));
      await this.clock.until(() => this.everyone((s) => chosen.has(s)), this.T.sabotagePick);
      this.handlers = {}; this.setTimer(null); this.sfx.music(null);

      const fx: Record<number, Fx[]> = {};
      const list: { from: number; to: number; fx: Fx }[] = [];
      for (const [from, c] of chosen) {
        if (!c) continue;
        const p = this.bySeat(from), v = this.bySeat(c.to);
        p.fxLeft = p.fxLeft.filter((f) => f !== c.fx);
        p.stats.sent++; v.stats.hit++;
        list.push({ from, to: c.to, fx: c.fx });
        fx[c.to] = [...new Set([...(fx[c.to] ?? []), c.fx])];
      }
      this.patch({ list });
      if (!list.length) await this.say(pick(this.S.noSabotage));
      else {
        const s = shuffle(list.filter((x) => said.has(x.from)))[0]!;
        this.sfx.play(s.fx);
        this.sfx.play(Math.random() < 0.5 ? 'laugh' : 'ooh');
        await this.say(said.get(s.from)!, 'sok');
        const worst = Object.entries(fx).sort((a, b) => b[1].length - a[1].length)[0]!;
        if (worst[1].length > 2) await this.say(this.line('mostHit', this.name(+worst[0])), 'sok');
      }
      await this.clock.sleep(500);
      const { right, out } = await this.ask(q, 'sabotage', i + 1, n, this.T.sabotage, fx, (p, ok, _a, ms) => (ok ? this.add(p, 300 + Math.round((30 * (this.T.sabotage - ms)) / this.T.sabotage) * 10) : 0));
      await this.react(right, out);
    }
    await this.showScores('Po sabotážích', before);
  }

  // ---------- 9. kolo: Seřaď to ----------
  async order() {
    const n = this.counts.order;
    const before = this.scores();
    const tasks = this.bank.takeOrders(n);
    this.speaker.prefetch([...tasks.map((t) => t.q), ...this.S.orderGo]);
    await this.intro('Seřaď to', ['Klepej na položky ve správném pořadí', 'Za každou na svém místě 100 bodů', 'Všechny čtyři: 200 navíc a bonus za rychlost'], pick(this.S.order));
    for (const [i, t] of tasks.entries()) {
      const id = ++this.qid;
      const right = t.items.map((x) => x[0]);
      let items = shuffle(right);
      while (items.every((x, k) => x === right[k])) items = shuffle(right);
      this.rank = right.map((x) => items.indexOf(x));
      const got = new Map<number, { order: number[]; ms: number }>();
      this.set({ k: 'order', id, no: i + 1, of: n, q: t.q, items, open: false, done: [], reveal: null });
      await this.say(t.q, 'napeti');
      const t0 = this.clock.now;
      this.handlers = {
        order: (p, m) => {
          if (m.id !== id || got.has(p.seat) || !Array.isArray(m.order) || m.order.length !== 4 || new Set(m.order).size !== 4 || !m.order.every((x) => isInt(x, 4))) return;
          got.set(p.seat, { order: m.order, ms: this.clock.now - t0 });
          this.sfx.buzz(p.buzz);
          this.patch({ done: [...got.keys()] });
        },
      };
      this.setTimer(this.T.order);
      this.sfx.music(this.tune);
      this.patch({ open: true });
      await this.clock.until(() => this.everyone((s) => got.has(s)), this.T.order);
      this.handlers = {}; this.setTimer(null); this.sfx.music(null);
      const out: Record<number, { hits: number; delta: number; order: string[] | null }> = {};
      for (const p of this.state.players) {
        const g = got.get(p.seat);
        const hits = g ? g.order.filter((x, k) => items[x] === right[k]).length : 0;
        const bonus = hits === 4 ? 200 + Math.round((20 * (this.T.order - g!.ms)) / this.T.order) * 10 : 0;
        out[p.seat] = { hits, delta: this.add(p, hits * 100 + bonus), order: g ? g.order.map((x) => items[x]!) : null };
      }
      this.log('order', '', t.q, right.join(', '), this.state.players.filter((p) => p.connected || got.has(p.seat)).map((p) => ({ p, part: out[p.seat]!.hits / 4, ms: got.get(p.seat)?.ms ?? null, pick: got.has(p.seat) ? '' : null })));
      await this.clock.sleep(500);
      this.sfx.play('reveal');
      this.shown('order', '', t.q, t.items.map((x) => x.filter(Boolean).join(' – ')).join(', '), []);
      this.patch({ open: false, reveal: { items: t.items, out } });
      const perfect = this.online().filter((p) => out[p.seat]!.hits === 4);
      this.crowd(perfect.length);
      await this.say(perfect.length ? (perfect.length === this.online().length ? pick(this.S.allRight) : this.line('fastest', [...perfect].sort((a, b) => got.get(a.seat)!.ms - got.get(b.seat)!.ms)[0]!.name)) : pick(this.S.noneRight), perfect.length ? 'radost' : 'sok');
      await this.clock.sleep(5500); // čas projít si na mobilu, co kam patřilo
    }
    await this.showScores('Po řazení', before);
  }

  // ---------- Dortová bitva: nejrychlejší hází, kdo dostane moc zásahů, do konce kola neodpovídá a prémii nemá ----------
  async pie() {
    const n = this.counts.pie, lives = this.online().length < 3 ? 3 : 2;
    const qs = this.bank.take(n, this.cat);
    this.speaker.prefetch([...this.texts(qs), ...ahead(this.S.pieEnd, 1)]);
    const before = this.scores(), hits: Record<number, number> = {};
    const alive = () => this.online().filter((p) => (hits[p.seat] ?? 0) < lives);
    this.state.marks = { kind: 'pie', max: lives, n: {} };
    await this.intro('Dortová bitva', ['Správně: 100 bodů', 'Nejrychlejší zastaví běžící terč a hodí dort', 'Terč běhá i přes toho, kdo hází', `Po ${lives === 2 ? 'dvou' : 'třech'} zásazích už neodpovídáš`, 'Kdo vydrží, bere prémii 300 bodů'], pick(this.S.pie));
    for (const [i, q] of qs.entries()) {
      const { right, out } = await this.ask(q, 'pie', i + 1, n, this.T.pie, {}, (p, ok) => (ok ? this.add(p, 100) : 0), this.state.players.filter((p) => (hits[p.seat] ?? 0) >= lives).map((p) => p.seat));
      const thrower = right.filter((p) => alive().some((a) => a.seat === p.seat)).sort((a, b) => out[a.seat]!.ms! - out[b.seat]!.ms!)[0];
      const prey = alive().filter((p) => p.seat !== thrower?.seat);
      if (!thrower || !prey.length) { await this.react(right, out); if (alive().length < 2) break; continue; }
      await this.clock.sleep(1500);
      // Terč běhá i přes házejícího: kdo klepne ve špatnou chvíli, má dort sám.
      const seat = await this.aim(thrower, [...prey, thrower]), own = seat === thrower.seat;
      this.sfx.play('reveal');
      this.patch({ stop: seat });
      const v = this.bySeat(seat);
      hits[v.seat] = (hits[v.seat] ?? 0) + 1;
      const gone = hits[v.seat]! >= lives, splat = own ? L.pieSelf(v.name) : gone ? this.line('pieOut', v.name) : L.pieHit(thrower.name, v.name);
      this.speaker.prefetch([splat]);
      this.prepare('pieOut', this.online().filter((p) => hits[p.seat] === lives - 1));
      if (alive().length < 3) this.prepare('pieWin', alive());
      await this.clock.sleep(600);
      this.sfx.play('whoosh');
      this.patch({ victim: v.seat, out: gone });
      await this.clock.sleep(this.T.pieFly);
      this.sfx.play('splat'); this.sfx.play('laugh');
      this.vibe(v.seat, [300]);
      this.state.marks = { kind: 'pie', max: lives, n: { ...hits } };
      this.patch({ landed: true });
      await this.say(splat, 'sok');
      await this.clock.sleep(900);
      if (alive().length < 2) break;
    }
    const left = alive();
    for (const p of left) this.add(this.bySeat(p.seat), 300);
    if (left.length) this.sfx.play('cheer');
    await this.say(left.length === 1 ? this.line('pieWin', left[0]!.name) : pick(this.S.pieEnd), 'radost');
    this.state.marks = null;
    await this.showScores('Po dortové bitvě', before);
  }
  /** Terč běhá po hráčích, dokud ho hráč nezastaví. Platí místo, které svítilo u něj na displeji. */
  private async aim(who: Player, prey: Player[]): Promise<number> {
    // Pořadí jako u pultíků, jen pokaždé začíná jinde.
    const seats = prey.map((p) => p.seat).sort((a, b) => a - b), from = Math.floor(Math.random() * seats.length);
    const order = [...seats.slice(from), ...seats.slice(0, from)];
    let seat: number | null = null;
    const t0 = this.clock.now;
    this.handlers = { target: (p, m) => { if (p.seat === who.seat && seat === null && order.includes(m.seat)) seat = m.seat; } };
    this.setTimer(this.T.pieThrow);
    this.set({ k: 'pie', thrower: who.seat, order, stop: null, victim: null, landed: false, out: false });
    this.vibe(who.seat, [80, 40, 80]);
    this.saySoon(this.line('pieThrow', who.name), 'napeti');
    const free = () => seat !== null || !this.isOnline(who.seat);
    for (let k = 0; !free() && this.clock.now - t0 < this.T.pieThrow; ) {
      await this.clock.until(() => free() || hop(this.clock.now - t0) !== k, 600);
      const n = hop(this.clock.now - t0);
      if (n !== k && !free()) { k = n; this.sfx.tick(0); }
    }
    this.handlers = {}; this.setTimer(null);
    return seat ?? aimed(order, Math.min(this.clock.now - t0, this.T.pieThrow - 1));
  }

  // ---------- Bod varu: správné odpovědi zvedají teplotu ----------
  async boil() {
    const top = BOIL;
    // Hraje se bez omezení, dokud se někdo neuvaří. Otázky se berou po kouscích, ať je hlas stihne připravit.
    const qs: Question[] = [], more = () => { const next = this.bank.take(4, this.cat); qs.push(...next); this.speaker.prefetch(this.texts(next)); };
    more(); more();
    const before = this.scores(), heat: Record<number, number> = {};
    this.state.marks = { kind: 'heat', max: top, n: {} };
    await this.intro('Bod varu', ['Správně: o stupeň výš', 'Nejrychlejší správná odpověď: o dva', `Kdo první dojde na ${top}, bere 500 bodů`, 'Ostatní mají 50 za každý stupeň'], pick(this.S.boil));
    let winner: Player | null = null, asked = 0;
    // Když pětkrát po sobě nikdo ani neodpoví, nikdo už nehraje a kolo skončí samo.
    for (let i = 0, quiet = 0; quiet < 5; i++) {
      if (qs.length - i < 4) more();
      asked = i + 1;
      const { right, out } = await this.ask(qs[i]!, 'boil', i + 1, 0, this.T.boil, {}, () => 0);
      quiet = Object.values(out).some((o) => o.i !== null) ? 0 : quiet + 1;
      right.sort((a, b) => out[a.seat]!.ms! - out[b.seat]!.ms!);
      const bonus = this.online().length > 1 ? 2 : 1;
      for (const [k, p] of right.entries()) heat[p.seat] = Math.min(top, (heat[p.seat] ?? 0) + (k ? 1 : bonus));
      this.state.marks = { kind: 'heat', max: top, n: { ...heat } };
      this.prepare('boilWin', this.online().filter((p) => (heat[p.seat] ?? 0) >= top - 2));
      this.emit();
      if (right.length) this.sfx.play('bubble');
      // Když se dva dovaří najednou, rozhoduje rychlost.
      winner = right.find((p) => heat[p.seat] === top) ?? null;
      if (winner) { await this.clock.sleep(1300); break; }
      await this.react(right, out);
    }
    this.bank.release(qs.slice(asked)); // na co se nedostalo, zůstane na příště
    if (!winner) winner = [...this.online()].filter((p) => heat[p.seat]).sort((a, b) => heat[b.seat]! - heat[a.seat]!)[0] ?? null;
    for (const p of this.state.players) this.add(p, p.seat === winner?.seat ? 500 : (heat[p.seat] ?? 0) * 50);
    if (winner) { this.sfx.play('kettle'); this.sfx.play('cheer'); await this.say(this.line('boilWin', winner.name), 'radost'); }
    else await this.say(pick(this.S.noneRight), 'sok');
    this.state.marks = null;
    await this.showScores('Po bodu varu', before);
  }

  // ---------- Hoď to na druhého: jeden vybírá, kdo musí odpovědět ----------
  async dare() {
    const turns = Math.max(this.counts.dare, this.online().length);
    const qs = this.bank.take(turns, null);
    this.speaker.prefetch(this.texts(qs));
    const before = this.scores();
    await this.intro('Hoď to na druhého', ['Vyber, kdo na otázku odpoví', 'Odpoví správně: 300 bodů pro něj', this.rule('Splete se: minus 150 a ty máš 200', 'Splete se: 200 bodů máš ty'), 'Můžeš si ji nechat pro sebe'], pick(this.S.dare));
    let chooser = shuffle(this.online())[0] ?? this.state.players[0]!;
    for (const [i, q] of qs.entries()) {
      if (i) chooser = this.bySeat(this.nextSeat(chooser.seat));
      const id = ++this.qid;
      this.correct = q.correct;
      this.picks.clear();
      this.set({ k: 'dare', id, no: i + 1, of: turns, cat: q.cat, q: q.q, opts: [], chooser: chooser.seat, target: null, phase: 'pick', picked: null, correct: null });
      this.sfx.play('whoosh');
      this.prepare(this.age ? 'dareKid' : 'dareTurn', [chooser]);
      if (this.age !== 9) { this.prepare('dareTo', this.online().filter((p) => p.seat !== chooser.seat)); this.prepare('dareSelf', [chooser]); }
      await this.say(q.q, 'napeti');
      let seat: number | null = null;
      this.handlers = { target: (p, m) => { if (p.seat === chooser.seat && this.isOnline(m.seat)) seat = m.seat; } };
      this.setTimer(this.T.darePick);
      this.emit();
      this.saySoon(this.line(this.age ? 'dareKid' : 'dareTurn', chooser.name), 'napeti');
      await this.clock.until(() => seat !== null || !this.isOnline(chooser.seat), this.T.darePick);
      this.handlers = {}; this.setTimer(null);
      const t = this.bySeat(seat ?? shuffle(this.online().filter((p) => p.seat !== chooser.seat))[0]?.seat ?? chooser.seat), self = t.seat === chooser.seat;
      this.sfx.play(self ? 'reveal' : 'ooh');
      this.vibe(t.seat, [200, 60, 200]);
      this.collect(id, q.opts.length, (s) => s === t.seat, () => this.sfx.buzz(t.buzz));
      this.setTimer(this.T.dareAnswer);
      this.patch({ target: t.seat, phase: 'answer', opts: q.opts });
      if (this.age === 9) this.readOpts(q); else this.saySoon(this.line(self ? 'dareSelf' : 'dareTo', t.name));
      await this.clock.until(() => this.picks.has(t.seat) || !this.isOnline(t.seat), this.T.dareAnswer);
      this.handlers = {}; this.setTimer(null);
      const a = this.picks.get(t.seat), ok = a?.i === q.correct;
      this.note(this.bySeat(t.seat), ok, a?.ms ?? this.T.dareAnswer, this.T.dareAnswer);
      this.log('dare', q.cat, q.q, q.opts[q.correct]!, [{ p: t, part: ok ? 1 : 0, ms: a?.ms ?? null, pick: a ? q.opts[a.i]! : null }]);
      if (ok) this.add(this.bySeat(t.seat), 300); else this.lose(this.bySeat(t.seat), 150);
      if (!ok && !self) this.add(this.bySeat(chooser.seat), 200);
      this.sfx.play(ok ? 'right' : 'wrong'); this.sfx.play(ok ? 'clap' : self ? 'aww' : 'laugh');
      this.vibe(t.seat, ok ? [40, 60, 40] : [250]);
      this.shown('dare', q.cat, q.q, q.opts[q.correct]!, q.opts);
      this.patch({ phase: ok ? 'right' : 'wrong', picked: a?.i ?? null, correct: q.correct });
      await this.say(ok ? pick(this.S.someRight) : pick(this.S.dareFail), ok ? 'radost' : 'sok');
      await this.clock.sleep(1300);
    }
    await this.showScores('Po předávání otázek', before);
  }

  // ---------- Postřeh: možnosti naskakují po jedné, bzučí se na správnou ----------
  private flash = false;
  /** Svítí zrovna správná možnost? Jen pro počítačové soupeře. */
  peekShown = () => this.flash;
  async snap() {
    const n = this.counts.snap;
    // Možnosti naskakují po jedné, takže se nesmějí porovnávat mezi sebou.
    const qs = this.bank.take(n, null, false, compares);
    this.speaker.prefetch([...this.texts(qs), ...ahead(this.S.nobody, 3)]);
    const before = this.scores();
    await this.intro('Postřeh', ['Možnosti naskakují po jedné', 'Bzuč, když svítí ta správná', 'První bere 300 bodů', this.rule('Ukvapený bzuk: minus 150', 'Kdo se splete, čeká na další otázku')], pick(this.S.snap));
    for (const [i, q] of qs.entries()) {
      const id = ++this.qid, out: number[] = [], bad: number[] = [], tried: Tried[] = [], right = q.opts[q.correct]!;
      this.correct = q.correct;
      const base = { k: 'hunt' as const, tried, mode: 'snap' as const, id, no: i + 1, of: n, cat: q.cat, q: q.q, show: null, opts: [] as string[], worth: 300, phase: 'ready' as const, holder: null, out, picked: null, correct: null };
      this.set(base);
      this.sfx.play('whoosh');
      await this.say(q.q, 'napeti');
      await this.clock.sleep(500);
      const free = () => this.online().some((p) => !out.includes(p.seat)), row = shuffle(q.opts);
      // Když se nikdo nechytí, všechny možnosti proběhnou ještě jednou v jiném pořadí. Stejná nesmí naskočit dvakrát za sebou.
      const again = shuffle(q.opts);
      if (again[0] === row[row.length - 1]) again.push(again.shift()!);
      row.push(...again);
      let winner: Player | null = null, prev: string | null = null;
      for (let k = 0; k < row.length && free() && !winner; k++) {
        // Po třech chybách zbývá jen ta správná, takže už není co hádat.
        if (new Set(bad).size >= q.opts.length - 1) break;
        const now = row[k]!, t0 = this.clock.now;
        if (bad.includes(q.opts.indexOf(now))) continue; // na tuhle už někdo doplatil
        let hit: { p: Player; at: number } | null = null;
        this.handlers = { press: (p, m) => { if (m.id === id && !out.includes(p.seat) && !hit) hit = { p, at: this.clock.now - t0 }; } };
        this.flash = now === right;
        this.sfx.play('pop');
        this.patch({ phase: 'listen', holder: null, picked: null, show: now });
        await this.clock.until(() => !!hit || !free(), this.T.snap);
        this.handlers = {}; this.flash = false;
        const h = hit as { p: Player; at: number } | null;
        if (h) {
          // Rychlejší než čtvrt vteřiny nikdo není: takový stisk platil ještě předchozí možnosti.
          const late = h.at < 250 && prev !== null, chosen = late ? prev! : now, ok = chosen === right, p = this.bySeat(h.p.seat);
          this.sfx.buzz(p.buzz);
          this.vibe(p.seat, ok ? [40, 60, 40] : [250]);
          this.note(p, ok, h.at, this.T.snap);
          this.log('snap', q.cat, q.q, right, [{ p, part: ok ? 1 : 0, ms: h.at, pick: chosen }]);
          if (ok) this.add(p, 300); else this.lose(p, 150);
          await this.clock.sleep(250);
          this.sfx.play(ok ? 'right' : 'wrong'); this.sfx.play(ok ? 'clap' : 'aww');
          if (ok) { winner = p; this.shown('snap', q.cat, q.q, right, q.opts); this.patch({ phase: 'right', holder: p.seat, show: right, opts: q.opts, picked: q.correct, correct: q.correct }); break; }
          out.push(p.seat); bad.push(q.opts.indexOf(chosen)); tried.push({ seat: p.seat, i: q.opts.indexOf(chosen) });
          this.patch({ phase: 'wrong', holder: p.seat, show: chosen, out: [...out], bad: [...new Set(bad)], tried: [...tried] });
          await this.clock.sleep(2000);
          if (late) { k--; prev = null; } else prev = null;
          continue;
        }
        if (now === right && free() && !row.slice(k + 1).some((o) => !bad.includes(q.opts.indexOf(o)))) { // chvilka pro stisky, které jsou ještě na cestě
          let p2: Player | null = null;
          this.handlers = { press: (p, m) => { if (m.id === id && !out.includes(p.seat)) p2 ??= p; } };
          await this.clock.until(() => !!p2, 250);
          this.handlers = {};
          const late = p2 as Player | null;
          if (late) { const p = this.bySeat(late.seat); winner = p; this.add(p, 300); this.note(p, true, this.T.snap, this.T.snap); this.log('snap', q.cat, q.q, right, [{ p, part: 1, ms: this.T.snap, pick: right }]); this.sfx.buzz(p.buzz); this.sfx.play('right'); this.sfx.play('clap'); this.shown('snap', q.cat, q.q, right, q.opts); this.patch({ phase: 'right', holder: p.seat, show: right, opts: q.opts, picked: q.correct, correct: q.correct }); }
          break;
        }
        prev = now;
      }
      if (winner) await this.sayOr(this.line('fastest', winner.name), () => pick(this.S.someRight), 'radost');
      else { this.sfx.play('gong'); this.shown('snap', q.cat, q.q, right, q.opts); this.patch({ phase: 'nobody', holder: null, show: right, opts: q.opts, correct: q.correct }); await this.say(pick(out.length ? this.S.noneRight : this.S.nobody), 'sok'); }
      await this.clock.sleep(1300);
    }
    await this.showScores('Po postřehu', before);
  }

  // ---------- Odkrývačka: otázka je celá, odpovědi se objevují po písmenkách ----------
  async slow() {
    const n = this.counts.slow, steps = 26;
    // Jednoslabičné odpovědi by se odkryly naráz, přednost mají delší.
    const long = (q: Question) => Math.min(...q.opts.map((o) => o.length));
    const more = this.bank.take(n * 3, null, true).sort((a, b) => +(long(a) < 5) - +(long(b) < 5)), qs = more.slice(0, n);
    this.bank.release(more.slice(n));
    this.speaker.prefetch([...this.texts(qs), ...ahead(this.S.nobody, 3)]);
    const before = this.scores();
    await this.intro('Odkrývačka', ['Odpovědi se odkrývají po písmenkách', 'Klepni na správnou, jakmile ji poznáš', 'První správná: 500 až 200 bodů, čím dřív, tím víc', this.rule('Špatně: minus 150 a konec pokusů', 'Každý má jen jeden pokus')], pick(this.S.slow));
    for (const [i, q] of qs.entries()) {
      const id = ++this.qid, out: number[] = [], tried: Tried[] = [], right = q.opts[q.correct]!;
      const letters = q.opts.map((o) => { const c = [...o]; return shuffle(c.map((_, k) => k).filter((k) => /[\p{L}\p{N}]/u.test(c[k]!))); });
      let step = 0;
      // Všechny odpovědi se odkrývají stejným tempem, ať délka nic neprozradí.
      const text = () => q.opts.map((o, x) => { const hide = new Set(letters[x]!.slice(Math.floor((letters[x]!.length * step) / steps))); return [...o].map((c, k) => (hide.has(k) ? '_' : c)).join(''); });
      const worth = () => 500 - Math.round((30 * step) / steps) * 10;
      this.correct = q.correct;
      this.picks.clear();
      this.sfx.play('whoosh');
      this.set({ k: 'hunt', tried: [], mode: 'slow', id, no: i + 1, of: n, cat: q.cat, q: q.q, show: null, opts: [], worth: 500, phase: 'ready', holder: null, out, picked: null, correct: null });
      await this.say(q.q, 'napeti');
      const done = new Set<number>(), free = () => this.online().some((p) => !this.picks.has(p.seat));
      const fresh = () => [...this.picks.keys()].filter((s) => !done.has(s));
      this.collect(id, 4, () => true, (p) => this.sfx.buzz(p.buzz));
      this.sfx.music(this.tune);
      this.vibe(null, [40]);
      this.patch({ phase: 'listen', opts: text() });
      let winner: Player | null = null, value = 0;
      while (!winner) {
        if (step < steps) await this.clock.until(() => fresh().length > 0 || !free(), 520);
        else if (free()) { if (!this.state.timer) { this.setTimer(this.T.slowEnd); this.emit(); } const left = this.state.timer!.end - Date.now(); if (left <= 0) break; await this.clock.until(() => fresh().length > 0 || !free(), Math.min(520, left)); }
        const now = fresh();
        if (now.length) {
          value = worth();
          if (now.some((s) => this.picks.get(s)!.i === q.correct)) await this.clock.sleep(250); // dojdou i odpovědi z pomalejšího připojení
          const all = fresh().sort((a, b) => this.picks.get(a)!.ms - this.picks.get(b)!.ms);
          for (const seat of all) {
            done.add(seat);
            const a = this.picks.get(seat)!, ok = a.i === q.correct, p = this.bySeat(seat);
            this.note(p, ok, a.ms, 15000);
            this.log('slow', q.cat, q.q, right, [{ p, part: ok ? 1 : 0, ms: a.ms, pick: q.opts[a.i]! }]);
            if (ok) { winner ??= p; continue; }
            out.push(seat); tried.push({ seat, i: a.i });
            this.lose(p, 150);
            this.vibe(seat, [250]);
          }
          if (!winner) { this.sfx.play('wrong'); this.sfx.play('aww'); this.patch({ out: [...out] }); }
        }
        if (winner || !free()) break;
        if (step < steps) { step++; this.patch({ opts: text(), worth: worth() }); }
      }
      this.handlers = {}; this.setTimer(null); this.sfx.music(null);
      this.shown('slow', q.cat, q.q, right, q.opts);
      if (winner) {
        this.add(this.bySeat(winner.seat), value);
        this.vibe(winner.seat, [40, 60, 40]);
        this.sfx.play('right'); this.sfx.play('clap');
        this.patch({ phase: 'right', tried, holder: winner.seat, opts: q.opts, worth: value, picked: q.correct, correct: q.correct });
        await this.sayOr(this.line('fastest', winner.name), () => pick(this.S.someRight), 'radost');
      } else { this.sfx.play('gong'); this.patch({ phase: 'nobody', tried, opts: q.opts, correct: q.correct }); await this.say(pick(out.length ? this.S.noneRight : this.S.nobody), 'sok'); }
      await this.clock.sleep(1300);
    }
    await this.showScores('Po odkrývačce', before);
  }

  // ---------- Poznáš to?: otázky s obrázkem nebo zvukem ----------
  async look() {
    const n = this.counts.look, all = (this.opt.data?.looks ?? []).filter((x) => x.ages.includes(this.age));
    if (!all.length) return;
    const qs = this.bank.takeLooks(n, all, this.age);
    this.sfx.fetch?.(qs.map((q) => q.media!));
    this.speaker.prefetch(this.texts(qs));
    const before = this.scores();
    await this.intro('Poznáš to?', ['Koukej na obrázek, nebo poslouchej ukázku', 'Odpovídají všichni najednou', 'Správně: 250 až 500 bodů podle rychlosti'], pick(this.S.look));
    for (const [i, q] of qs.entries()) {
      const { right, out } = await this.ask(q, 'look', i + 1, n, this.T.look, {}, (p, ok, _a, ms) => (ok ? this.add(p, 250 + Math.round((25 * (this.T.look - ms)) / this.T.look) * 10) : 0));
      await this.react(right, out);
    }
    await this.showScores('Po poznávačce', before);
  }

  // ---------- 10. kolo: Finálový sprint ----------
  async race() {
    // Hraje se bez omezení, dokud někdo neproběhne cílem.
    const qs: Question[] = [], more = () => { const next = this.bank.take(4, null, true); qs.push(...next); this.speaker.prefetch(this.texts(next)); };
    more(); more();
    const top = Math.max(1, ...this.state.players.map((p) => p.score));
    for (const p of this.state.players) p.pos = Math.round((p.score / top) * HEAD_START);
    await this.intro('Finálový sprint', [`Náskok podle bodů: 0 až ${HEAD_START} metrů`, 'Správně: 20 až 30 metrů vpřed', this.rule(`Špatně: 10 metrů zpátky, po ${RACE_BACK}. otázce už ne`, 'Nikdy se necouvá'), `Cíl je na ${TRACK}. metru`], pick(this.S.race));
    let lead = -1, i = 0;
    this.prepare('raceLead', this.ranking().slice(0, 4));
    // Když pětkrát po sobě nikdo ani neodpoví, nikdo už nehraje a závod skončí sám.
    for (let quiet = 0; quiet < 5; i++) {
      if (qs.length - i < 4) more();
      // Po patnácté otázce se už necouvá, aby závod netrval věčně.
      if (i === RACE_BACK && !this.age) { this.sfx.play('reveal'); await this.say(pick(this.S.noBack), 'radost'); }
      const { right, out } = await this.ask(qs[i]!, 'race', i + 1, 0, this.T.race, {}, (p, ok, answered, ms) => {
        const from = p.pos;
        p.pos = ok ? from + 20 + Math.round((10 * (this.T.race - ms)) / this.T.race) : answered && i < RACE_BACK && !this.age ? Math.max(0, from - 10) : from;
        return p.pos - from;
      });
      quiet = Object.values(out).some((o) => o.i !== null) ? 0 : quiet + 1;
      if (right.length) this.sfx.play('run');
      this.prepare('raceLead', this.ranking().slice(0, 3));
      this.prepare('finish', this.online().filter((p) => p.pos >= TRACK - 30));
      await this.clock.sleep(1600);
      const first = this.ranking()[0]!;
      if (first.pos >= TRACK) { this.bank.release(qs.slice(i + 1)); this.sfx.play('cheer'); await this.say(this.line('finish', first.name), 'radost'); await this.clock.sleep(600); return; }
      if (first.seat !== lead) { lead = first.seat; await this.say(this.line('raceLead', first.name)); }
      else await this.clock.sleep(900);
    }
    this.bank.release(qs.slice(i));
    this.sfx.play('gong');
    await this.say(L.raceEnd(this.ranking()[0]!.name), 'radost');
  }
  ranking = () => [...this.state.players].sort((a, b) => b.pos - a.pos || b.score - a.score || a.seat - b.seat);

  // ---------- Vyhlášení ----------
  async podium() {
    this.state.marks = null;
    this.ended = { id: this.gid, rounds: this.show.flatMap((x) => { const r = ROUNDS.find((y) => y.id === x); return r ? [{ id: r.id, name: r.name }] : []; }), people: this.people().length, by: new Set() };
    const order = this.ranking();
    const awards = this.awards();
    // Věty se jmény se namluví už během bubnů, jinak by hlas dobíhal za obrazem.
    this.speaker.prefetch([...order.slice(0, 3).map((p, i) => L.place(i + 1, p.name)).reverse(), ...awards.map((a) => L.award(a.title, this.name(a.seat)))]);
    this.set({ k: 'podium', order: order.map((p) => p.seat), shown: 0, awards, awardsShown: 0 });
    this.sfx.play('whoosh');
    await this.say(pick(this.S.podium), 'napeti');
    for (let place = Math.min(3, order.length); place >= 1; place--) {
      this.sfx.play(place === 1 ? 'drumBig' : 'drum');
      await this.clock.sleep(place === 1 ? this.T.drumBig : this.T.drum);
      this.patch({ shown: Math.min(3, order.length) - place + 1 });
      this.sfx.play(place === 1 ? 'fanfare' : 'reveal');
      if (place !== 1) this.sfx.play('clap');
      if (place === 1) { this.sfx.play('cheer'); this.vibe(order[0]!.seat, [100, 50, 100, 50, 400]); }
      await this.say(L.place(place, order[place - 1]!.name), 'radost');
      await this.clock.sleep(1200);
    }
    await this.say(pick(this.S.awards));
    for (const [i, a] of awards.entries()) {
      this.patch({ awardsShown: i + 1 });
      this.sfx.play('reveal'); this.sfx.play(i % 2 ? 'clap' : 'laugh');
      await this.say(L.award(a.title, this.name(a.seat)), 'radost');
      await this.clock.sleep(1200);
    }
    this.sfx.play('applause');
    await this.say(pick(this.S.bye), 'radost');
    this.sfx.music('lobby');
  }
  private awards() {
    const ps = this.state.players;
    const best = (f: (p: Player) => number, min: number) => {
      const p = [...ps].sort((a, b) => f(b) - f(a))[0];
      return p && f(p) >= min ? p : null;
    };
    const avg = (p: Player) => (p.stats.answered >= 3 ? p.stats.ms / p.stats.answered : 0);
    const rate = (p: Player) => (p.stats.answered >= 3 ? p.stats.correct / p.stats.answered : 0);
    const list: [string, Player | null, (p: Player) => string][] = [
      [this.age ? 'Velký přemýšlivec' : 'Šnek večera', best(avg, 1), (p) => `průměrně ${(avg(p) / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} s na odpověď`],
      ['Magnet na patálie', best((p) => p.stats.hit, 1), (p) => `schytaných sabotáží: ${p.stats.hit}`],
      [this.age ? 'Rychlý jako blesk' : 'Střelec od boku', best((p) => p.stats.hasty, 1), (p) => (this.age ? 'odpovědi střílí od boku' : `bleskových omylů: ${p.stats.hasty}`)],
      ['Pyrotechnik', best((p) => p.stats.booms, 1), (p) => `výbuchů v ruce: ${p.stats.booms}`],
      ['Chodící encyklopedie', best(rate, 0.01), (p) => `${Math.round(rate(p) * 100)} % správně`],
    ];
    return list.flatMap(([title, p, why]) => (p ? [{ title, seat: p.seat, why: why(p) }] : []));
  }

  // ---------- průběžné pořadí ----------
  private scores = () => new Map(this.state.players.map((p) => [p.seat, p.score]));
  private async showScores(title: string, before: Map<number, number>) {
    const rank = (f: (p: Player) => number) => [...this.state.players].sort((a, b) => f(b) - f(a) || a.seat - b.seat);
    const old = rank((p) => before.get(p.seat) ?? 0).map((p) => p.seat);
    const now = rank((p) => p.score);
    this.sfx.play('applause');
    this.set({ k: 'scores', title, rows: now.map((p, i) => ({ seat: p.seat, score: p.score, delta: p.score - (before.get(p.seat) ?? 0), move: [...before.values()].some((v) => v > 0) ? old.indexOf(p.seat) - i : 0 })) });
    const first = now[0]!, tail = now[now.length - 1]!;
    await this.clock.sleep(600);
    await this.say(this.line(first.seat === this.leader ? 'stillLeader' : 'newLeader', first.name), 'radost');
    this.leader = first.seat;
    const quip = Math.random() < 0.5;
    if (now.length > 2 && tail.score < first.score && !quip) await this.say(this.line(this.age ? 'lastKid' : 'last', tail.name));
    if (quip) { const no = this.sayNo + 1; await this.say(pick(this.S.quip)); if (this.sayNo === no) this.sfx.play('laugh'); await this.clock.sleep(900); }
    await this.clock.sleep(1200);
  }
}
