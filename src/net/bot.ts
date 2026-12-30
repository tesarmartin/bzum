// Umělý hráč. Připojuje se stejně jako mobil, takže prochází úplně stejnou cestou.
import type { HostLink } from '../game/engine.ts';
import type { PlayerLink } from './link.ts';
import { aimed } from '../game/aim.ts';
import { botLevel, type LevelInfo } from '../game/bots.ts';
import type { FromPhone, PhoneView } from '../game/types.ts';

export class Bot {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private key = '';
  private link: PlayerLink;
  private peek: () => number;
  private skill: number;
  private delay: number;
  private brave: number;
  private order: () => number[] | null;
  private lit: () => boolean;
  /** `skill` je pravděpodobnost správné odpovědi, `delay` násobí dobu přemýšlení. */
  constructor(link: PlayerLink, peek: () => number, skill: number, delay = 1, brave = 0.75, order: () => number[] | null = () => null, lit: () => boolean = () => false) {
    this.link = link; this.peek = peek; this.skill = skill; this.delay = delay; this.brave = brave; this.order = order; this.lit = lit;
  }

  see(v: PhoneView) {
    const s = v.screen;
    const key = `${s.k}${'id' in s ? s.id : ''}${v.paused}${s.k === 'sabotage' ? s.fx.length : ''}${s.k === 'buzzer' ? s.show ?? '' : ''}`;
    if (key === this.key) return;
    this.key = key;
    clearTimeout(this.timer);
    if (v.paused) return;
    const rnd = (n: number) => Math.floor(Math.random() * n);
    const later = (min: number, max: number, make: () => FromPhone) => {
      this.timer = setTimeout(() => this.link.send(make()), (min + Math.random() * (max - min)) * this.delay);
    };
    if (s.k === 'vote') later(1500, 6000, () => (s.joker && Math.random() < 0.12 ? { t: 'joker', cat: rnd(4) } : { t: 'vote', cat: rnd(4) }));
    if (s.k === 'answer' && s.picked === null) {
      const left = s.opts.map((_, i) => i).filter((i) => !s.bad?.includes(i));
      const think = ((s.slow ? 5000 : 1800) + Math.random() * (s.slow ? 8000 : 5000) + s.fx.length * 2500) * this.delay;
      this.timer = setTimeout(() => this.link.send({ t: 'answer', id: s.id, i: Math.random() < this.skill ? this.peek() : left[rnd(left.length)]!, ms: think }), think);
    }
    if (s.k === 'buzzer' && s.show) { // Postřeh: kdo ví, zmáčkne na správné možnosti, kdo neví, občas uletí
      if (!s.locked && Math.random() < (this.lit() ? this.skill * 0.9 : (1 - this.skill) * 0.16)) later(450, 1900, () => ({ t: 'press', id: s.id, ms: 0 }));
      return;
    }
    if (s.k === 'buzzer' && !s.locked && Math.random() < this.brave) { const t = (1500 + Math.random() * 7000) * this.delay; this.timer = setTimeout(() => this.link.send({ t: 'press', id: s.id, ms: t }), t); }
    if (s.k === 'bet') later(1500, 5000, () => ({ t: 'bet', amount: s.amounts[rnd(s.amounts.length)]! }));
    if (s.k === 'guess' && !s.done) later(4000, 12000, () => ({ t: 'guess', id: s.id, value: Math.round(this.peek() + (Math.random() - 0.5) * (s.max - s.min) * 0.6 * (1.2 - this.skill)) }));
    if (s.k === 'aim') { const at = () => 900 + Math.random() * 3600; let ms = at(); /* Do vlastního obličeje se počítač trefí jen občas. */ if (aimed(s.targets.map((t) => t.seat), ms) === v.me?.seat && Math.random() < 0.7) ms = at(); this.timer = setTimeout(() => this.link.send({ t: 'target', seat: aimed(s.targets.map((t) => t.seat), ms) }), ms); }
    if (s.k === 'target') later(900, 2500, () => ({ t: 'target', seat: s.targets[rnd(s.targets.length)]!.seat }));
    if (s.k === 'sabotage') later(1500, 6000, () => (s.fx.length && s.targets.length ? { t: 'sabotage', fx: s.fx[rnd(s.fx.length)]!, seat: s.targets[rnd(s.targets.length)]!.seat } : { t: 'sabotage', fx: null, seat: 0 }));
    if (s.k === 'order' && !s.done) later(7000, 16000, () => ({ t: 'order', id: s.id, order: this.sorted() }));
  }
  /** Kdo ví, seřadí správně; jinak prohodí dvě položky, nebo to celé zamíchá. */
  private sorted(): number[] {
    const right = this.order(), r = Math.random();
    if (!right || r > this.skill + 0.35) return [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    if (r > this.skill * 0.85) { const i = Math.floor(Math.random() * 3); [right[i], right[i + 1]] = [right[i + 1]!, right[i]!]; }
    return right;
  }
  stop() { clearTimeout(this.timer); }
}

/** Přidá ke spojení s mobily i soupeře, kteří žijí přímo v televizi. Pro hru jsou to hráči jako každý jiný. */
export class BotCrew {
  private crew = new Map<string, Bot>();
  private game: { peekCorrect: () => number; peekOrder: () => number[] | null; peekShown: () => boolean } | null = null;
  private link: HostLink;
  private inner: HostLink;
  constructor(inner: HostLink) {
    this.inner = inner;
    const crew = this.crew;
    this.link = {
      onMsg: () => {}, onPresence: () => {},
      send: (pid, m) => {
        const bot = crew.get(pid);
        if (!bot) { if (!pid.startsWith('#')) inner.send(pid, m); return; }
        // Odebranému soupeři přijde pohled bez hráče, tím končí.
        if (m.t === 'view') queueMicrotask(() => { if (m.v.me) bot.see(m.v); else { bot.stop(); crew.delete(pid); } });
      },
      close: () => { crew.forEach((b) => b.stop()); crew.clear(); inner.close(); },
    };
  }
  /** Spojení, které dostane hra. */
  get host(): HostLink { return this.link; }
  attach(game: NonNullable<BotCrew['game']>) {
    this.game = game;
    this.inner.onMsg = (pid, m) => this.link.onMsg(pid, m);
    this.inner.onPresence = (pid, on) => this.link.onPresence(pid, on);
  }
  private make(pid: string) {
    const level: LevelInfo = botLevel(pid)!, g = this.game!;
    const line = { onMsg: () => {}, onStatus: () => {}, close: () => {}, send: (m: FromPhone) => this.link.onMsg(pid, m) };
    // Každý je trochu jiný, ať dva stejní nehrají přes kopírák.
    const vary = 0.92 + Math.random() * 0.16;
    this.crew.set(pid, new Bot(line, g.peekCorrect, level.skill * vary, level.delay / vary, level.brave, g.peekOrder, g.peekShown));
  }
  add(level: string, name: string, avatar: number) {
    const pid = `#${level}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
    this.make(pid);
    this.link.onMsg(pid, { t: 'hello', name, avatar, buzz: Math.floor(Math.random() * 8) });
  }
  /** Po obnovení televize se soupeři vrátí na svá místa. */
  revive(pids: string[]) { for (const pid of pids) if (pid.startsWith('#')) { this.make(pid); this.link.onPresence(pid, true); } }
}
