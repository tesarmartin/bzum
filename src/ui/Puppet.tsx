// Soutěžící jako loutka: tělo bez hlavy, hlava ve 42 natočeních a výrazech a ruce před obličejem. Snímky vykreslil scripts/blender/loutka.py.
// Hlavou, náklonem a dechem se hýbe plynule při každém překreslení, takže se postavy rozhlížejí a nic neskáče.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import GEO from '../assets/loutky.json';
import type { Pose } from './poses.ts';
import { asset, preload } from './Studio.tsx';

type Box = [x: number, y: number, w: number, h: number];
const geo = GEO as unknown as Record<string, { t: Box; h: Box; p: Box; n: [x: number, y: number, roll: number][] }>;
const W = 448, H = 704;
/** Které pózy těla mají ruce před obličejem a kolikátý je to snímek. */
const FRONT: Record<number, number> = { 2: 0, 3: 1, 4: 2, 10: 3, 11: 4 };
const FACE = { ok: 0, mrk: 1, usmev: 2, smutek: 3, sok: 4, premysli: 5 };
export const puppetArt = (kind: number, size: string) => Promise.all(['telo', 'hlava', 'pred'].map((f) => preload(asset(`postavy/${kind}-${f}-${size}.webp`))));

export interface Puppet {
  /** `look`: kam se dívat, −1 vlevo až 1 vpravo; null = jak ho napadne. Vrací posun obličeje pro šlehačku. */
  draw(t: number, dt: number, pose: Pose, since: number, look: number | null, k: number): string;
  show(on: boolean): void;
}
const ease = (v: number, to: number, dt: number, speed: number) => v + (to - v) * (1 - Math.exp(-dt * speed));
const wave = (t: number, ms: number, a = 0) => Math.sin((t / ms) * 2 * Math.PI + a);

/** Co má postava zrovna dělat: póza těla, výraz, kam míří hlava a jak se kýve. */
function act(pose: Pose, s: number, t: number, seed: number, look: number | null, wander: number) {
  const q = t + seed * 1730;
  switch (pose) {
    case 'think': {
      // Každý přemýšlí po svém a po chvíli to vystřídá.
      const way = Math.floor(q / 6400 + seed) % 3, beat = q % 2600;
      if (way === 1) return { cell: q % 9000 < 5200 ? 1 : 0, face: q % 5200 < 3300 ? FACE.premysli : FACE.ok, yaw: wander * 0.7, tilt: 5 * wave(q, 5200), nod: 0.2 };
      const tap = beat < 900 ? (Math.floor(beat / 150) % 2 ? 3 : 2) : beat < 1800 ? 2 : 4;
      return { cell: tap, face: q % 5200 < 3000 ? FACE.premysli : FACE.ok, yaw: -0.35 + wander * 0.4, tilt: -4 + 3 * wave(q, 4100), nod: 0.4 + (beat < 900 ? 0.15 * wave(beat, 300) : 0) };
    }
    case 'press':
      if (s < 1100) return { cell: s < 120 ? 5 : s < 210 ? 6 : 7, face: FACE.usmev, yaw: 0, tilt: 0, nod: s < 120 ? -1 : 2.2, lean: s < 120 ? -3 : 3 };
      return { cell: q % 8200 < 3400 ? 1 : 0, face: q % 5000 < 2600 ? FACE.usmev : FACE.ok, yaw: look ?? wander, tilt: 3 * wave(q, 4300), nod: 0 };
    case 'lose': {
      // Nejdřív nevěřícně zavrtí hlavou, pak ji svěsí a povzdechne si.
      if (s < 1200) return { cell: 8, face: FACE.smutek, yaw: 0.75 * wave(s, 480) * (1 - s / 1500), tilt: 0, nod: 1.2 };
      return { cell: q % 5200 < 2600 ? 8 : 9, face: FACE.smutek, yaw: 0.25 * wave(q, 6100), tilt: 5 * wave(q, 5200), nod: 2.6 + 0.8 * wave(q, 2600), lean: 1.5 * wave(q, 5200) };
    }
    case 'shake': return { cell: Math.floor(q / 420) % 2 ? 10 : 11, face: q % 2300 < 130 ? FACE.mrk : FACE.sok, yaw: 0.6 * Math.sign(wave(q, 1500)) * (q % 1500 < 1100 ? 1 : 0), tilt: 2 * wave(q, 700), nod: -0.4 };
    case 'sly': return { cell: Math.floor(q / 210) % 2 ? 12 : 13, face: q % 3900 < 150 ? FACE.mrk : FACE.usmev, yaw: look ?? 0.7 * wave(q, 3600), tilt: 6 * wave(q, 3600), nod: 0.6 + 0.5 * Math.abs(wave(q, 520)) };
    case 'wave': case 'win': return { cell: Math.floor(q / 200) % 2 ? 14 : 15, face: FACE.usmev, yaw: wander * 0.3, tilt: 5 * wave(q, 800), nod: 0.4 * wave(q, 400), lean: 1.6 * wave(q, 800) };
    default: {
      // V klidu přešlapuje, občas si dá ruku v bok a usměje se.
      const part = q % 11_300;
      return { cell: part > 7600 && part < 10_600 ? 1 : 0, face: part > 3000 && part < 5200 ? FACE.usmev : FACE.ok, yaw: look ?? wander, tilt: 2.6 * wave(q, 4700) + (look ?? 0) * 2, nod: 0.25 * wave(q, 3100), lean: 0.9 * wave(q, 4700) };
    }
  }
}

export const PuppetView = forwardRef<Puppet, { kind: number; size: 's' | 'm' | 'l'; seed: number }>(function PuppetView({ kind: wantKind, size: wantSize, seed }, ref) {
  // Jiný kostým nebo velikost se ukáže, až jsou obrázky připravené, jinak by postava na okamžik zmizela.
  const [{ kind, size }, setArt] = useState({ kind: wantKind, size: wantSize });
  useEffect(() => { let on = true; const go = () => { if (on) setArt((a) => (a.kind === wantKind && a.size === wantSize ? a : { kind: wantKind, size: wantSize })); }; void puppetArt(wantKind, wantSize).then(go, go); return () => { on = false; }; }, [wantKind, wantSize]);
  const box = useRef<HTMLDivElement>(null), whole = useRef<HTMLDivElement>(null), body = useRef<HTMLImageElement>(null), head = useRef<HTMLDivElement>(null), face = useRef<HTMLImageElement>(null), front = useRef<HTMLDivElement>(null), hands = useRef<HTMLImageElement>(null);
  const g = geo[kind] ?? geo[0]!;
  const st = useRef({ yaw: 0, tilt: 0, nod: 0, lean: 0, x: 0, y: 0, roll: 0, sq: 0, vel: 0, wander: 0, turnAt: 0, blinkAt: 0, cell: -1, key: '', pose: '' as string });
  useImperativeHandle(ref, () => ({
    show(on) { if (box.current) box.current.style.visibility = on ? 'visible' : 'hidden'; },
    draw(t, dt, pose, since, look, k) {
      const m = st.current;
      if (!m.blinkAt) { m.blinkAt = t + 600 + seed * 530; m.turnAt = t + seed * 410; }
      if (t > m.turnAt) { m.wander = (Math.random() * 2 - 1) * 0.85; m.turnAt = t + 1300 + Math.random() * 2600; }
      // Při změně pózy se postava krátce přikrčí a zase narovná, přechod pak není střih.
      if (m.pose !== pose) { if (m.pose) m.vel -= pose === 'press' ? 1.5 : 0.95; m.pose = pose; }
      const a = act(pose, since, t, seed, look, m.wander), [nx, ny, roll] = g.n[a.cell]!, [ox, oy] = g.n[0]!;
      m.yaw = ease(m.yaw, a.yaw, dt, pose === 'lose' && since < 1300 ? 14 : 5); m.tilt = ease(m.tilt, a.tilt, dt, 6); m.nod = ease(m.nod, a.nod, dt, pose === 'press' ? 20 : 8); m.lean = ease(m.lean, a.lean ?? 0, dt, pose === 'press' ? 18 : 5);
      m.x = ease(m.x, nx - ox, dt, 26); m.y = ease(m.y, ny - oy, dt, 26); m.roll = ease(m.roll, roll, dt, 26);
      m.vel += (-m.sq * 190 - m.vel * 15) * dt; m.sq = Math.max(-0.09, Math.min(0.09, m.sq + m.vel * dt));
      if (a.cell !== m.cell) {
        m.cell = a.cell;
        if (body.current) body.current.style.transform = `translate3d(${-(a.cell % 4) * 25}%, ${-Math.floor(a.cell / 4) * 25}%, 0)`;
        const f = FRONT[a.cell];
        if (front.current) front.current.style.visibility = f === undefined ? 'hidden' : 'inherit';
        if (f !== undefined && hands.current) hands.current.style.transform = `translate3d(${-f * 20}%, 0, 0)`;
      }
      let look2 = a.face;
      if (t > m.blinkAt) { if (t < m.blinkAt + 130) { if (look2 !== FACE.sok) look2 = FACE.mrk; } else m.blinkAt = t + 1500 + Math.random() * 3400; }
      const col = Math.max(0, Math.min(6, Math.round(3 + m.yaw * 3))), key = `${col}|${look2}`;
      if (key !== m.key && face.current) { m.key = key; face.current.style.transform = `translate3d(${(-col * 100) / 7}%, ${(-look2 * 100) / 6}%, 0)`; }
      const px = (m.x + m.yaw * 5) * k, py = (m.y + m.nod * 2.4) * k, deg = m.roll + m.tilt, move = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) rotate(${deg.toFixed(2)}deg)`;
      if (head.current) head.current.style.transform = move;
      if (whole.current) whole.current.style.transform = `rotate(${m.lean.toFixed(2)}deg) scale(${(1 - m.sq * 0.6).toFixed(4)}, ${(1 + m.sq).toFixed(4)})`;
      // Natočení hlavy posune obličej do strany a trochu ho zúží.
      return `${move} translate(${((m.yaw * 9.4 * W * k) / 100).toFixed(2)}px, 0) scale(${(1 - Math.abs(m.yaw) * 0.08).toFixed(3)}, 1)`;
    },
  }), [g, seed]);
  const at = ([x, y, w, h]: Box) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%` }), [nx, ny] = g.n[0]!;
  return (
    <div className="pup3" ref={box}><div ref={whole}>
      <div className="piece3" style={at(g.t)}><img ref={body} src={asset(`postavy/${kind}-telo-${size}.webp`)} alt="" decoding="sync" style={{ width: '400%', height: '400%' }} /></div>
      <div className="piece3" ref={head} style={{ ...at(g.h), transformOrigin: `${(((nx - g.h[0]) / g.h[2]) * 100).toFixed(2)}% ${(((ny - g.h[1]) / g.h[3]) * 100).toFixed(2)}%` }}><img ref={face} src={asset(`postavy/${kind}-hlava-${size}.webp`)} alt="" decoding="sync" style={{ width: '700%', height: '600%' }} /></div>
      <div className="piece3" ref={front} style={{ ...at(g.p), visibility: 'hidden' }}><img ref={hands} src={asset(`postavy/${kind}-pred-${size}.webp`)} alt="" decoding="sync" style={{ width: '500%', height: '100%' }} /></div>
    </div></div>
  );
});
