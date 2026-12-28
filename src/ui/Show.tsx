// Živá scéna z předem vykreslených snímků: soutěžící u pultíků, moderátor, bomba a stupně vítězů.
// Každá postava je jeden velký obrázek se všemi pózami, který se jen posouvá. To zvládne i slabá televize.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { GameState, Mood } from '../game/types.ts';
import { gainOf, litSeats, poseOf, type Pose } from './poses.ts';
import { asset, preload } from './Studio.tsx';
import { onStage, shotFor, type Spot } from './shots.ts';
import { Marks, SplatArt } from './Marks.tsx';
import { botLevel } from '../game/bots.ts';
import USTA from '../assets/usta.json';

/** Kde má moderátor na každém snímku hlavu. */
const MOUTH = USTA as unknown as [number, number][];

const num = (n: number) => n.toLocaleString('cs-CZ');

// ---------- společné tikání: jeden časovač pro všechny postavy ----------
const beat = new Set<(t: number) => void>();
let clock: ReturnType<typeof setInterval> | undefined;
function useBeat(f: (t: number) => void) {
  const ref = useRef(f); ref.current = f;
  useEffect(() => {
    const g = (t: number) => ref.current(t);
    beat.add(g);
    clock ??= setInterval(() => { if (document.visibilityState === 'visible') { const t = performance.now(); beat.forEach((x) => x(t)); } }, 66);
    return () => { beat.delete(g); if (!beat.size) { clearInterval(clock); clock = undefined; } };
  }, []);
}
const SMALL_GPU = typeof navigator !== 'undefined' && /SMART-?TV|Tizen|Web0S|webOS|NetCast|BRAVIA|HbbTV|Android TV|GoogleTV|AFT[A-Z]|CrKey|VIDAA|Hisense|Philips|PlayStation|Xbox/i.test(navigator.userAgent);

// ---------- soutěžící ----------
/** Buňka 448 × 704 zabírá na výšku 2,62 m, chodidla má 21 bodů nad spodním okrajem. */
const CELL = { w: 448, h: 704, m: 704 / 2.62, foot: 22 };
function frame(p: Pose, t: number, seed: number): number {
  const q = t + seed * 1370;
  switch (p) {
    case 'think': return q % 3600 < 1900 ? 3 : 4;
    case 'press': return t < 150 ? 5 : t < 900 ? 6 : q % 3900 < 140 ? 1 : 0;
    case 'win': return [7, 8, 9, 8][Math.floor(q / 150) % 4]!;
    case 'lose': return q % 3200 < 1700 ? 11 : 12;
    case 'shake': return 13;
    case 'sly': return q % 2600 < 1300 ? 14 : 15;
    default: return q % 4100 < 140 ? 1 : q % 9100 > 7600 ? 2 : 0;
  }
}
function Actor({ kind, pose, spot, seed, size, creamed = 0, late = 0 }: { kind: number; pose: Pose; spot: Spot; seed: number; size: 's' | 'm' | 'l'; creamed?: number; late?: number }) {
  const img = useRef<HTMLImageElement>(null), since = useRef(performance.now()), was = useRef(-1), prev = useRef(pose);
  if (prev.current !== pose) { prev.current = pose; since.current = performance.now(); }
  useBeat((t) => {
    const f = frame(pose, t - since.current, seed);
    if (f === was.current || !img.current) return;
    was.current = f; img.current.style.transform = `translate3d(${-(f % 4) * 25}%, ${-Math.floor(f / 4) * 25}%, 0)`;
  });
  const k = spot.s / CELL.m, w = CELL.w * k, h = CELL.h * k;
  return (
    <div className={`actor a-${pose}`} style={{ left: spot.x - w / 2, top: spot.y - h + CELL.foot * k, width: w, height: h, zIndex: spot.z, ['--late' as string]: `${-((seed * 0.77) % 3.2)}s`, animationDelay: `${late}s` }}>
      <i className="shade" />
      <div className="act3"><div className="cut"><img ref={img} src={asset(`postavy/${kind}-${size}.webp`)} alt="" decoding="async" /></div>
        {creamed > 0 && <b className="slehacka cr1"><SplatArt /></b>}{creamed > 1 && <b className="slehacka cr2"><SplatArt /></b>}{creamed > 2 && <b className="slehacka cr3"><SplatArt /></b>}</div>
    </div>
  );
}

// ---------- moderátor ----------
const HOST = { w: 600, h: 900, m: 900 / 2.36, foot: 24, cols: 5, rows: 3 };
function Presenter({ spot, mood, talking, level }: { spot: Spot; mood: Mood; talking: boolean; level: () => number }) {
  const body = useRef<HTMLImageElement>(null), face = useRef<HTMLDivElement>(null), lips = useRef<HTMLImageElement>(null), from = useRef(0), open = useRef(0), was = useRef('');
  const talk = useRef(false);
  if (talk.current !== talking) { talk.current = talking; from.current = performance.now(); }
  useBeat((t) => {
    const dt = t - from.current;
    // Začátek věty dostane gesto podle nálady, pak ruce mluví dál.
    const f = !talking ? (t % 5200 < 3100 ? 0 : 1) : mood === 'radost' && dt < 1500 ? 10 + (Math.floor(dt / 330) % 2) : mood === 'sok' && dt < 1500 ? 12 : mood === 'napeti' && dt < 1300 ? 13 : 2 + (Math.floor(dt / 210) % 8);
    open.current += (level() - open.current) * 0.7;
    const o = talking ? open.current : 0;
    const m = o > 0.52 ? 2 : o > 0.3 ? (Math.floor(t / 190) % 3 ? 2 : 3) : o > 0.1 ? 1 : t % 4300 < 130 ? 4 : 0;
    const key = `${f}|${m}`;
    if (key === was.current || !body.current || !face.current || !lips.current) return;
    was.current = key;
    body.current.style.transform = `translate3d(${-(f % HOST.cols) * 20}%, ${-Math.floor(f / HOST.cols) * (100 / 3)}%, 0)`;
    face.current.style.opacity = m ? '1' : '0';
    if (m) { const [x, y] = MOUTH[f] ?? [0, 0]; face.current.style.transform = `translate3d(${(x / 176) * 100}%, ${(y / 176) * 100}%, 0)`; lips.current.style.transform = `translate3d(${-(m - 1) * 25}%, ${-f * (100 / 14)}%, 0)`; }
  });
  const k = spot.s / HOST.m, w = HOST.w * k, h = HOST.h * k, size = SMALL_GPU ? 'm' : 'l';
  return (
    <div className="actor presenter" style={{ left: spot.x - w / 2, top: spot.y - h + HOST.foot * k, width: w, height: h, zIndex: spot.z }}>
      <i className="shade" />
      <div className="act3"><div className="cut host-cut"><img ref={body} src={asset(`postavy/host-${size}.webp`)} alt="" decoding="async" /></div>
        <div className="mouth" ref={face} style={{ width: 176 * k, height: 176 * k, opacity: 0 }}><img ref={lips} src={asset(`postavy/host-usta-${size}.webp`)} alt="" decoding="async" /></div></div>
    </div>
  );
}

// ---------- celá scéna ----------
export function Show({ s, level }: { s: GameState; level: () => number }) {
  const c = s.scene, n = s.players.length, race = c.k === 'question' && c.mode === 'race', hide = ['lobby', 'scores', 'podium'].includes(c.k);
  const shot = useMemo(() => shotFor(c, n), [onStage(c), race, c.k === 'podium', c.k === 'podium' && c.awardsShown > 0, n]);
  const lit = litSeats(c), big = shot.spots[0]?.s ?? 150, size = SMALL_GPU ? (n > 6 ? 's' : 'm') : big > 205 ? 'l' : n > 8 ? 's' : 'm';
  // Obrázky soutěžících se chystají už v lobby, první kolo pak začne bez čekání.
  const kinds = s.players.map((p) => p.avatar).join();
  useEffect(() => { for (const k of new Set(kinds.split(',').filter(Boolean))) void preload(asset(`postavy/${k}-${size}.webp`)).catch(() => {}); }, [kinds, size]);
  const holder = c.k === 'bomb' ? shot.spots[s.players.findIndex((p) => p.seat === c.holder)] : undefined;
  return (
    <div className="show">
      <Presenter spot={shot.host} mood={s.say.mood} talking={s.say.talking} level={level} />
      {!hide && s.players.map((p, i) => {
        const at = shot.spots[i];
        if (!at) return null;
        const pose: Pose = !p.connected ? 'idle' : race ? (c.reveal ? ((c.reveal.out[p.seat]?.delta ?? 0) > 0 ? 'win' : 'lose') : c.answered.includes(p.seat) ? 'press' : 'think') : poseOf(c, p.seat);
        const gain = gainOf(c, p.seat), on = lit.has(p.seat), k = at.s / 158;
        return (
          <div key={p.seat} className={`place ${p.connected ? '' : 'off'}`}>
            {at.y < 900 && shot.view === 'quiz' && n > 6 && <i className="riser" style={{ left: at.x - at.s * 0.5, top: at.y - 4, width: at.s, zIndex: at.z - 1 }} />}
            <Actor kind={p.avatar} pose={pose} spot={at} seed={p.seat} size={size} creamed={s.marks?.kind === 'pie' ? s.marks.n[p.seat] ?? 0 : 0} />
            <Desk at={shot.desks[i]!} name={p.name} bot={!!botLevel(p.pid)} value={!p.connected ? 'odpojen' : race ? `${p.pos} m` : num(p.score)} on={on} />
            {(gain || s.marks) && <div className="tag3" style={{ zIndex: 300, transform: `translate(${at.x}px, ${at.y - at.s * 2.05}px) scale(${Math.min(1.25, Math.max(0.72, k))})` }}>{s.marks && <Marks m={s.marks} seat={p.seat} />}{gain && <em key={gain} className={gain.startsWith('+') ? 'up' : 'down'}>{gain}</em>}</div>}
          </div>
        );
      })}
      {c.k === 'bomb' && holder && c.phase !== 'boom' && <div className="bomb3" style={{ width: holder.s * 0.94, height: holder.s * 0.94, zIndex: holder.z + 8, transform: `translate(${holder.x - holder.s * 0.47}px, ${holder.y - holder.s * 1.5}px)` }}>
        <div style={{ animationDuration: `${0.9 - c.heat * 0.7}s` }}><img src={asset('rekvizity/bomba.webp')} alt="" /><img src={asset('rekvizity/bomba-zhava.webp')} alt="" style={{ opacity: c.heat }} /><u /></div>
      </div>}
      {c.k === 'bomb' && holder && c.phase === 'boom' && <div className="bang" style={{ left: holder.x, top: holder.y - holder.s, zIndex: 290 }}><i /><i /><i /></div>}
      {c.k === 'podium' && <Winners s={s} order={c.order} shown={c.shown} spots={shot.spots} size={SMALL_GPU ? 'm' : 'l'} />}
    </div>
  );
}

function Desk({ at, name, value, on, bot }: { at: Spot; name: string; value: string; on: boolean; bot: boolean }) {
  const w = at.s * 1.06, style: CSSProperties = { left: at.x - w / 2, top: at.y - w * 0.943, width: w, height: w, zIndex: at.z + 5, fontSize: at.s * 0.2 };
  return (
    <div className={`desk3 ${on ? 'on' : ''}`} style={style}>
      <img src={asset('rekvizity/pult.webp')} alt="" /><img className="glow" src={asset('rekvizity/pult-sviti.webp')} alt="" />
      <div className="name3"><span className={bot ? 'isbot' : ''} style={name.length > 8 ? { fontSize: `${Math.max(0.56, 7.6 / name.length)}em` } : undefined}>{name}</span><b>{value}</b></div>
    </div>
  );
}

const HEIGHT = [1.5, 1.02, 0.7];
function Winners({ s, order, shown, spots, size }: { s: GameState; order: number[]; shown: number; spots: Spot[]; size: 'm' | 'l' }) {
  const all = Math.min(3, order.length);
  return (
    <>{order.slice(0, all).map((seat, i) => {
      const p = s.players.find((x) => x.seat === seat), at = spots[i]!, on = all - 1 - i < shown, w = at.s * 1.74 * (420 / 480), h = at.s * 1.74;
      return p && (
        <div key={i}>
          <div className="block3" style={{ left: at.x - w / 2, top: at.y - h * 0.935, width: w, height: h, zIndex: at.z + 2, fontSize: at.s * 0.2 }}><img src={asset(`rekvizity/stupen-${i + 1}.webp`)} alt="" /><div style={{ top: `${(1 - (0.095 + HEIGHT[i]! / 1.74)) * 100 + 9}%` }}>{on && <span>{p.name}</span>}<b>{i + 1}</b></div></div>
          {on && <Actor kind={p.avatar} pose="win" spot={{ ...at, y: at.y - at.s * HEIGHT[i]!, z: at.z + 4 }} seed={i} size={size} />}
        </div>
      );
    })}</>
  );
}
/** Rekvizity a moderátor se stáhnou hned při otevření televize. */
export function usePropsReady() {
  const [ok, set] = useState(false);
  useEffect(() => {
    const m = SMALL_GPU ? 'm' : 'l';
    const go = () => set(true), t = setTimeout(go, 6000);
    Promise.all([`postavy/host-${m}.webp`, `postavy/host-usta-${m}.webp`, 'rekvizity/pult.webp', 'rekvizity/pult-sviti.webp'].map((f) => preload(asset(f)))).then(go, go);
    for (const f of ['bomba', 'bomba-zhava', 'stupen-1', 'stupen-2', 'stupen-3']) setTimeout(() => void preload(asset(`rekvizity/${f}.webp`)).catch(() => {}), 5000);
    return () => clearTimeout(t);
  }, []);
  return ok;
}
