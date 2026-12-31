// Efekty ve studiu: světlo na toho, kdo je na řadě, konfety při výhře, blesky v publiku, naskakující body.
// Všechno hýbe jen posunem a průhledností, takže to zvládne i slabší televize; v klidném režimu se to vypne ve stylech.
import { useEffect, useRef, type CSSProperties } from 'react';
import type { Scene } from '../game/types.ts';
import type { Spot } from './shots.ts';

const num = (n: number) => n.toLocaleString('cs-CZ');
/** Číslo, které k nové hodnotě doběhne. Píše se přímo do stránky, nic dalšího se kvůli tomu nepřekresluje. */
export function Roll({ n, from, unit = '', wait = 0 }: { n: number; /** Odkud začít při prvním ukázání. */ from?: number; unit?: string; wait?: number }) {
  const el = useRef<HTMLSpanElement>(null), shown = useRef(from ?? n);
  useEffect(() => {
    const a = shown.current, d = n - a;
    const put = (v: number) => { shown.current = v; if (el.current) el.current.textContent = num(v) + unit; };
    if (!d) return put(n);
    let raf = 0; const t0 = performance.now() + wait, ms = Math.min(1100, 420 + Math.abs(d) * 0.6);
    const go = (t: number) => { const u = Math.min(1, Math.max(0, (t - t0) / ms)); put(u === 1 ? n : Math.round(a + d * (1 - (1 - u) ** 3))); if (u < 1) raf = requestAnimationFrame(go); };
    raf = requestAnimationFrame(go);
    // Na pozadí prohlížeč nekreslí, správné číslo tam ale být musí.
    const sure = setTimeout(() => { cancelAnimationFrame(raf); put(n); }, wait + ms + 300);
    return () => { cancelAnimationFrame(raf); clearTimeout(sure); };
  }, [n, unit]);
  return <span className="roll" ref={el}>{num(shown.current) + unit}</span>;
}

const COLORS = ['#ffc93c', '#ff4d6d', '#3fc7ff', '#5be37d', '#fff', '#c68bff'];
/** Hrst konfet vystřelí nad hlavou toho, kdo boduje. */
export function Burst({ at, many, again }: { at: Spot; many: boolean; /** Ohňostroj: opakuje se dokola s tímhle zpožděním. */ again?: number }) {
  const n = many ? 16 : 8;
  return <div className={`burst3 ${again === undefined ? '' : 'again'}`} aria-hidden="true" style={{ left: at.x, top: at.y - at.s * 1.75, zIndex: at.z + 9 }}>{Array.from({ length: n }, (_, i) => {
    const a = again === undefined ? (-0.93 + (0.86 * (i + 0.5)) / n) * Math.PI : ((2 * i) / n) * Math.PI, r = at.s * (0.75 + ((i * 37) % 10) / 14);
    return <i key={i} style={{ width: at.s * 0.075, height: at.s * (i % 3 ? 0.12 : 0.075), borderRadius: i % 3 ? 2 : '50%', background: COLORS[i % COLORS.length], ['--x' as string]: `${(Math.cos(a) * r).toFixed(0)}px`, ['--y' as string]: `${(Math.sin(a) * r).toFixed(0)}px`, ['--r' as string]: `${(i * 67) % 540}deg`, animationDelay: `${(again ?? 0) + (again === undefined ? (i % 4) * 0.03 : 0)}s` } as CSSProperties} />;
  })}</div>;
}

/** Na koho svítit. Jen když je na řadě jeden konkrétní hráč. */
export function starOf(c: Scene): number | null {
  switch (c.k) {
    case 'bomb': case 'buzzer': case 'hunt': return c.holder || null;
    case 'dare': return c.target ?? c.chooser;
    case 'steal': return c.victim ?? c.thief;
    case 'pie': return c.victim ?? c.thrower;
    default: return null;
  }
}
/** Kužel světla ze stropu. Zůstává jeden a k dalšímu hráči přejede. */
export function Beam({ at }: { at: Spot | undefined }) {
  const last = useRef(at); if (at) last.current = at;
  const p = last.current;
  if (!p) return null;
  const w = p.s * 2.1;
  return <div className={`beam3 ${at ? 'on' : ''}`} aria-hidden="true" style={{ width: w, height: p.y + p.s * 0.12, zIndex: p.z - 1, transform: `translate3d(${p.x - w / 2}px, 0, 0)` }}><i /><u style={{ height: p.s * 0.34 }} /></div>;
}

/** Fotoaparáty v hledišti, když se slaví. */
const SPOTS = Array.from({ length: 16 }, (_, i) => ({ left: `${(i * 61 + 7) % 100}%`, top: `${26 + ((i * 29) % 30)}%`, animationDelay: `${((i * 0.37) % 2.3).toFixed(2)}s` }));
export const Flashes = () => <div className="flashes3" aria-hidden="true">{SPOTS.map((s, i) => <i key={i} style={s} />)}</div>;

/** Korunka u jména toho, kdo zrovna vede. */
export const Crown = () => <svg className="crown3" viewBox="0 0 48 36" aria-hidden="true"><path d="M4 32L1 8l12 9L24 1l11 16 12-9-3 24z" fill="#ffc93c" stroke="#7a4b00" strokeWidth="2" strokeLinejoin="round" /><circle cx="24" cy="22" r="4" fill="#e5263a" /><circle cx="12" cy="24" r="2.500" fill="#3fc7ff" /><circle cx="36" cy="24" r="2.500" fill="#3fc7ff" /></svg>;

/** Ukradené body letí obloukem od okradeného ke zloději. */
export function Loot({ from, to }: { from: Spot; to: Spot }) {
  const x0 = from.x, y0 = from.y - from.s * 0.95, dx = to.x - x0, dy = to.y - to.s * 0.95 - y0, up = Math.min(260, 90 + Math.abs(dx) * 0.3);
  return <div className="loot3" aria-hidden="true" style={{ left: x0, top: y0 }}>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ width: from.s * 0.17, height: from.s * 0.17, animationDelay: `${i * 0.07}s`, ['--x' as string]: `${dx.toFixed(0)}px`, ['--y' as string]: `${dy.toFixed(0)}px`, ['--mx' as string]: `${(dx / 2 + ((i * 41) % 60) - 30).toFixed(0)}px`, ['--my' as string]: `${(dy / 2 - up - ((i * 23) % 50)).toFixed(0)}px` } as CSSProperties} />)}</div>;
}
/** Pára nad hlavou v Bodu varu. Čím blíž varu, tím hustší. */
export const Steam = ({ at, heat }: { at: Spot; heat: number }) => <div className="steam3" aria-hidden="true" style={{ left: at.x, top: at.y - at.s * 1.55, zIndex: at.z + 7, opacity: 0.35 + heat * 0.65 }}>{Array.from({ length: heat > 0.7 ? 5 : 3 }, (_, i) => <i key={i} style={{ width: at.s * 0.42, height: at.s * 0.42, marginLeft: at.s * (((i * 0.37) % 0.8) - 0.6), animationDelay: `${i * 0.43}s` }} />)}</div>;
/** Vlna kolem tlačítka, když ho soutěžící zmáčkne. */
export const Ring = ({ at }: { at: Spot }) => <i className="ring3" aria-hidden="true" style={{ left: at.x, top: at.y - at.s * 1.0, width: at.s * 0.9, height: at.s * 0.34, zIndex: at.z + 6 }} />;
/** Konfety přes celý displej mobilu po správné odpovědi. */
export const Shower = () => <div className="shower3" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ left: `${(i * 47 + 5) % 100}%`, background: COLORS[i % COLORS.length], width: 7 + (i % 3) * 3, height: 10 + (i % 4) * 3, animationDelay: `${((i * 0.13) % 0.7).toFixed(2)}s`, ['--r' as string]: `${(i * 71) % 720}deg`, ['--d' as string]: `${((i * 29) % 90) - 45}px` } as CSSProperties} />)}</div>;
