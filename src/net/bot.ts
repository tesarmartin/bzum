// Umělý hráč. Připojuje se stejně jako mobil, takže prochází úplně stejnou cestou.
import type { PlayerLink } from './link.ts';
import type { FromPhone, PhoneView } from '../game/types.ts';

export class Bot {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private key = '';
  private link: PlayerLink;
  private peek: () => number;
  private skill: number;
  private delay: number;
  /** `skill` je pravděpodobnost správné odpovědi, `delay` násobí dobu přemýšlení. */
  constructor(link: PlayerLink, peek: () => number, skill: number, delay = 1) {
    this.link = link; this.peek = peek; this.skill = skill; this.delay = delay;
  }

  see(v: PhoneView) {
    const s = v.screen;
    const key = `${s.k}${'id' in s ? s.id : ''}${v.paused}${s.k === 'sabotage' ? s.fx.length : ''}`;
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
      const think = (1800 + Math.random() * 5000 + s.fx.length * 2500) * this.delay;
      this.timer = setTimeout(() => this.link.send({ t: 'answer', id: s.id, i: Math.random() < this.skill ? this.peek() : rnd(s.opts.length), ms: think }), think);
    }
    if (s.k === 'buzzer' && !s.locked && Math.random() < 0.75) { const t = (1500 + Math.random() * 7000) * this.delay; this.timer = setTimeout(() => this.link.send({ t: 'press', id: s.id, ms: t }), t); }
    if (s.k === 'bet') later(1500, 5000, () => ({ t: 'bet', amount: s.amounts[rnd(s.amounts.length)]! }));
    if (s.k === 'guess' && !s.done) later(4000, 12000, () => ({ t: 'guess', id: s.id, value: Math.round(this.peek() + (Math.random() - 0.5) * (s.max - s.min) * 0.6 * (1.2 - this.skill)) }));
    if (s.k === 'target') later(900, 2500, () => ({ t: 'target', seat: s.targets[rnd(s.targets.length)]!.seat }));
    if (s.k === 'sabotage') later(1500, 6000, () => (s.fx.length && s.targets.length ? { t: 'sabotage', fx: s.fx[rnd(s.fx.length)]!, seat: s.targets[rnd(s.targets.length)]!.seat } : { t: 'sabotage', fx: null, seat: 0 }));
    if (s.k === 'order' && !s.done) later(7000, 16000, () => ({ t: 'order', id: s.id, order: [0, 1, 2, 3].sort(() => Math.random() - 0.5) }));
  }
  stop() { clearTimeout(this.timer); }
}
