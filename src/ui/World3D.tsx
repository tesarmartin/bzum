// Plátno s 3D studiem a štítky (zisk bodů, dorty), které drží nad hlavami soutěžících.
import { useEffect, useRef, useState } from 'react';
import { World, type Anchor } from '../three/world.ts';
import type { GameState } from '../game/types.ts';
import { gainOf } from './poses.ts';
import { Marks } from './Marks.tsx';

export default function World3D({ s, level, calm, forced, onFail }: { s: GameState; level: () => number; calm: boolean; forced: boolean; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), world = useRef<World | null>(null), fail = useRef(onFail);
  const [at, setAt] = useState<Record<number, Anchor>>({});
  fail.current = onFail;
  useEffect(() => {
    const el = canvas.current!;
    let w: World;
    try { w = new World(el); } catch { fail.current(); return; }
    world.current = w;
    w.onAnchors = setAt; w.onSlow = () => fail.current();
    w.colors = () => { const c = getComputedStyle(el); return [c.getPropertyValue('--k1').trim() || '#14c8dc', c.getPropertyValue('--k2').trim() || '#0a4a78']; };
    const lost = () => fail.current();
    el.addEventListener('webglcontextlost', lost);
    const fit = () => { const b = el.getBoundingClientRect(); w.size(b.width, b.height); };
    fit(); window.addEventListener('resize', fit); const later = setTimeout(fit, 400);
    if (import.meta.env.DEV) (window as unknown as { world: World }).world = w;
    return () => { el.removeEventListener('webglcontextlost', lost); window.removeEventListener('resize', fit); clearTimeout(later); w.stop(); world.current = null; };
  }, []);
  useEffect(() => { const w = world.current; if (w) { w.level = level; w.calm = calm; w.forced = forced; w.update(s); } }, [s, level, calm, forced]);
  const c = s.scene, hide = ['lobby', 'scores', 'podium'].includes(c.k);
  return (
    <>
      <canvas ref={canvas} className="world" width={1920} height={1080} aria-hidden="true" />
      {!hide && s.players.map((p) => { const a = at[p.seat]; const g = gainOf(c, p.seat); return a && (g || s.marks) && (
        <div key={p.seat} className="tag3" style={{ transform: `translate(${a.x}px, ${a.y}px) scale(${Math.min(1.25, Math.max(0.75, a.k))})` }}>{s.marks && <Marks m={s.marks} seat={p.seat} />}{g && <em key={g} className={g.startsWith('+') ? 'up' : 'down'}>{g}</em>}</div>
      ); })}
    </>
  );
}
