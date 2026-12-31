// Studio na mobilu: stejná scéna jako na televizi, jen se do ní kouká kamerou, která si vybírá, co je zrovna důležité.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GameState, Scene, Stage } from '../game/types.ts';
import { asset, lightFor, preload, Studio } from './Studio.tsx';
import { HEIGHT, hostArt, Show } from './Show.tsx';
import { onStage, shotFor, type Shot } from './shots.ts';
import { store } from './common.tsx';
import { cheers } from './poses.ts';

/** Slabší telefon a šetření dat začínají bez studia. Hráč si ho může zapnout. */
const weak = () => { const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }; return !!n.connection?.saveData || (n.deviceMemory ?? 8) <= 2; };
/** Hra na tomhle mobilu před chvílí spadla, tak raději bez studia. */
const light = () => { try { return sessionStorage.getItem('bzum:lehce') === '1'; } catch { return false; } };
export function useStudio(): [boolean, (on: boolean) => void] {
  const [on, set] = useState(() => !light() && (store.get<boolean>('studio') ?? !weak()));
  return [on, (v) => { try { sessionStorage.removeItem('bzum:lehce'); } catch { /* nic */ } store.set('studio', v); set(v); }];
}
/** Obrázky se stáhnou už v lobby, ať první kolo nezačíná prázdným pódiem. */
export function useStudioArt(want: boolean, her: boolean) {
  const [ok, set] = useState(false);
  useEffect(() => {
    if (!want) return;
    let on = true; const go = () => { if (on) set(true); }, t = setTimeout(go, 8000);
    Promise.all([hostArt(her ? 'hostka' : 'host', 'm'), ...['studio/panel-main.webp', 'studio/quiz-fast.webp', 'rekvizity/pult.webp', 'rekvizity/pult-sviti.webp'].map((f) => preload(asset(f)))]).then(go, go);
    return () => { on = false; clearTimeout(t); };
  }, [want]);
  return ok;
}

/** Na koho má kamera mířit: moderátor, jeden hráč, stupínek, nebo postupně všichni. */
type Aim = { host: true } | { seat: number } | { step: number } | { all: true };
function aimAt(c: Scene, me: number, talking: boolean): Aim {
  switch (c.k) {
    case 'question': return c.reveal ? me < 0 ? { all: true } : { seat: me } : !c.open && !c.answered.length ? { host: true } : { all: true };
    case 'guess': case 'order': return c.reveal ? me < 0 ? { all: true } : { seat: me } : talking && !c.done.length ? { host: true } : { all: true };
    case 'bomb': return { seat: c.holder };
    case 'buzzer': return c.holder ? { seat: c.holder } : talking ? { host: true } : { all: true };
    case 'hunt': return c.holder ? { seat: c.holder } : c.phase === 'ready' || c.phase === 'nobody' ? { host: true } : { all: true };
    case 'dare': return { seat: c.target ?? c.chooser };
    case 'steal': return { seat: c.victim ?? c.thief };
    case 'pie': return { seat: c.victim ?? c.thrower };
    case 'bet': case 'sabotage': return { all: true };
    case 'vote': return c.win === null && !talking ? { all: true } : { host: true };
    case 'podium': return c.shown > 0 && !c.awardsShown ? { step: Math.max(0, Math.min(3, c.order.length) - c.shown) } : { host: true };
    default: return { host: true };
  }
}
const NAKED = ['lobby', 'scores', 'podium', 'intro'];

/** Kolik bodů nahoře zakrývá hlavička a dole bublina. */
type Edge = [top: number, low: number];
/** Scéna se na mobilu kreslí v poloviční velikosti a kamera ji o to víc přiblíží. Obrázky jsou i tak stejně ostré, ale telefon na ni potřebuje čtvrtinu paměti. V plné velikosti iPhone stránku při delší hře zavřel. */
const FINE = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('zoom', '0.5') ? 0.5 : 1;
interface Cam { k: number; x: number; y: number }
/** Posune a zvětší scénu tak, aby byl daný výřez světa vidět pod hlavičkou a kulisy vždy zakryly celé okno. */
function frame(W: number, H: number, [top, low]: Edge, cx: number, cy: number, w: number, h: number): Cam {
  const k = Math.max(Math.min(W / w, (H - top - low) / h), W / 1920, H / 1080), keep = (v: number, view: number, full: number) => Math.min(full - view / 2, Math.max(view / 2, v));
  return { k, x: W / 2 - keep(cx, W / k, 1920) * k, y: H / 2 - keep(cy - (top - low) / 2 / k, H / k, 1080) * k };
}
function look(shot: Shot, seats: number[], aim: Aim, turn: number, strip: boolean, W: number, H: number, top: Edge): Cam {
  const h = shot.host, one = (p: { x: number; y: number; s: number }, up = 0) => frame(W, H, top, p.x, p.y - (1.22 + up) * p.s, 2.2 * p.s, 2.75 * p.s);
  if ('host' in aim) return frame(W, H, top, h.x, h.y - 1.32 * h.s, 1.12 * h.s, 1.75 * h.s);
  if ('step' in aim) { const p = shot.spots[aim.step]; return p ? one(p, HEIGHT[aim.step]) : look(shot, seats, { host: true }, 0, strip, W, H, top); }
  const all = shot.spots.slice(0, seats.length);
  if ('seat' in aim) { const p = all[seats.indexOf(aim.seat)]; return p ? one(p) : look(shot, seats, { all: true }, turn, strip, W, H, top); }
  if (!all.length) return look(shot, seats, { host: true }, 0, strip, W, H, top);
  const x0 = Math.min(...all.map((p) => p.x - p.s * 0.6)), x1 = Math.max(...all.map((p) => p.x + p.s * 0.6)), y0 = Math.min(...all.map((p) => p.y - p.s * 2.2)), y1 = Math.max(...all.map((p) => p.y - (strip ? p.s * 0.2 : 0)));
  const wide = frame(W, H, top, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0);
  // Celá skupina se na výšku nevejde: kamera hráče postupně přejíždí.
  if (strip || W / wide.k >= (x1 - x0) * 0.97) return wide;
  return one(all[turn % all.length]!);
}

export function PhoneStudio({ v, me, strip, line, level }: { v: Stage; me: number; /** Úzký pruh nad ovládáním. */ strip: boolean; line: string; level: () => number }) {
  const slot = useRef<HTMLDivElement>(null), [box, setBox] = useState({ w: 0, h: 0 }), [turn, setTurn] = useState(0);
  useLayoutEffect(() => {
    const el = slot.current!, read = () => setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight }));
    read();
    if (typeof ResizeObserver === 'undefined') { const t = setInterval(read, 300); return () => clearInterval(t); }
    const o = new ResizeObserver(read); o.observe(el);
    return () => o.disconnect();
  }, []);
  const c = v.scene, n = v.players.length, race = c.k === 'question' && c.mode === 'race', aim = NAKED.includes(c.k) && c.k !== 'podium' ? { host: true as const } : strip ? { all: true as const } : aimAt(c, me, v.talking), roam = 'all' in aim && !strip;
  useEffect(() => { if (!roam) return; const t = setInterval(() => setTurn((x) => x + 1), 1900); return () => clearInterval(t); }, [roam]);
  const shot = useMemo(() => shotFor(c, n), [onStage(c), race, c.k === 'podium', c.k === 'podium' && c.awardsShown > 0, n]);
  const s = useMemo(() => ({ scene: c, players: v.players.map((p) => ({ ...p, pid: p.bot ? `#genius-${p.seat}` : `p${p.seat}` })), say: { text: v.say, mood: v.mood, talking: v.talking }, marks: v.marks, talk: v.talk ?? [], timer: null, paused: false }) as unknown as GameState, [v]);
  const cam = box.w ? look(shot, v.players.map((p) => p.seat), aim, turn, strip, box.w, box.h, [50, line && !strip ? 'host' in aim ? 34 : box.h < 300 ? 44 : 66 : 0]) : null;
  return (
    <div className={`camslot ${strip ? 'strip3' : ''}`} ref={slot} aria-hidden="true">
      <div className="cam3" style={{ height: box.h || '100%' }}>
        {cam && <div className={`camfly ${roam ? 'roam' : ''}`} style={{ transform: `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, 0) scale(${(cam.k / FINE).toFixed(4)})` }}><div className={`world studio d3 lt-${lightFor(c)}`} style={FINE < 1 ? { zoom: FINE } : undefined}>
          <Studio view={onStage(c) ? 'quiz' : 'panel'} light={lightFor(c)} party={!strip && cheers(s)} /><Show s={s} level={level} her={v.her} small />
        </div></div>}
        {line && !strip && <p key={line} className={`bub3 ${line.length > 90 ? 'long' : ''} ${box.h < 300 ? 'tiny' : ''}`}>{line}</p>}
      </div>
    </div>
  );
}
