// Dort v letu a šlehačka na obličeji. Snímky i matice vykreslil a spočítal scripts/blender/dorty.py.
import { useEffect, useRef } from 'react';
import { asset, preload } from './Studio.tsx';
import type { Spot } from './shots.ts';

type Size = 'm' | 'l';
/** Posun obličeje v každém snímku proti klidu: matice a posun v procentech šířky a výšky postavy. */
const POSES = [
  [1.0, 0.0, 0.0, 1.0, 0.0, 0.0],
  [1.0, 0.0, 0.0, 1.0, 0.0, 0.0],
  [0.882, 0.02, -0.06, 0.997, 7.2, 0.051],
  [1.015, 0.091, -0.064, 0.991, -3.177, 0.788],
  [0.972, -0.056, 0.044, 1.001, 1.832, 0.002],
  [1.01, -0.014, 0.027, 0.996, -2.738, -0.083],
  [1.01, -0.015, -0.021, 0.965, 0.915, 3.713],
  [1.008, 0.042, -0.022, 0.999, -3.84, -1.497],
  [0.991, 0.032, 0.0, 0.993, 0.0, -2.153],
  [0.963, 0.003, 0.022, 0.999, 3.84, -1.497],
  [0.996, 0.017, 0.0, 1.001, 0.0, 0.187],
  [0.982, 0.023, -0.092, 0.967, 4.0, 2.832],
  [1.024, -0.052, 0.041, 0.951, -1.674, 3.742],
  [0.995, 0.003, 0.0, 0.996, 0.0, 0.804],
  [1.021, 0.083, -0.044, 0.964, -3.888, 2.654],
  [0.942, -0.106, 0.005, 0.967, 4.499, 2.616],
];
const JOY = [
  [0.996, 0.016, 0.0, 1.001, 0.0, -1.085],
  [0.983, 0.069, -0.061, 1.0, 2.859, -0.225],
  [0.97, 0.103, -0.113, 0.994, 5.123, 1.737],
  [0.962, 0.118, -0.144, 0.987, 6.353, 3.338],
  [0.962, 0.118, -0.144, 0.987, 6.353, 3.338],
  [0.97, 0.103, -0.113, 0.994, 5.123, 1.737],
  [0.983, 0.069, -0.061, 1.0, 2.859, -0.225],
  [0.996, 0.016, 0.0, 1.001, 0.0, -1.085],
  [1.004, -0.047, 0.061, 1.0, -2.859, -0.225],
  [1.007, -0.101, 0.113, 0.994, -5.123, 1.737],
  [1.006, -0.132, 0.144, 0.987, -6.353, 3.338],
  [1.006, -0.132, 0.144, 0.987, -6.353, 3.338],
  [1.007, -0.101, 0.113, 0.994, -5.123, 1.737],
  [1.004, -0.047, 0.061, 1.0, -2.859, -0.225],
];
/** Střed obličeje v buňce postavy (v procentech výšky). */
const FACE = 48.95;
export function facePose(joy: boolean, f: number, w: number, h: number): string {
  const [a, b, c, d, x, y] = (joy ? JOY : POSES)[f] ?? POSES[0]!;
  return `matrix(${a}, ${b}, ${c}, ${d}, ${((x! * w) / 100).toFixed(2)}, ${((y! * h) / 100).toFixed(2)})`;
}

/** Kdy naskočí který snímek zásahu: rychlý rozstřik a pak pomalé stékání. */
const AT = [0, 50, 100, 155, 220, 310, 430, 620, 870, 1200, 1650, 2250];
const cell = (f: number, rows: number) => `translate3d(${-(f % 4) * 25}%, ${-Math.floor(f / 4) * (100 / rows)}%, 0)`;
export const pieArt = (size: Size) => { for (const f of ['strik-0', 'strik-1', 'let', 'strik-2']) void preload(asset(`rekvizity/${f}-${size}.webp`)).catch(() => {}); };

export function Cream({ n, play, size }: { n: number; play: boolean; size: Size }) {
  const img = useRef<HTMLImageElement>(null), first = useRef(play);
  useEffect(() => {
    if (!first.current) return;
    const t = AT.map((ms, f) => setTimeout(() => { if (img.current) img.current.style.transform = cell(f, 3); }, ms));
    return () => t.forEach(clearTimeout);
  }, []);
  return <div className="cream3"><img ref={img} src={asset(`rekvizity/strik-${n}-${size}.webp`)} alt="" style={{ transform: cell(first.current ? 0 : AT.length - 1, 3) }} /></div>;
}
/** Plechová forma chvilku drží na obličeji, pak sjede a spadne za pultík. */
export function Tin({ size }: { size: Size }) {
  return <div className="tin3"><img src={asset(`rekvizity/let-${size}.webp`)} alt="" style={{ transform: cell(9, 3) }} /></div>;
}
const FLY = 900;
export function PieFly({ from, to, size, beat }: { from: Spot; to: Spot; size: Size; beat: (f: (t: number) => void) => void }) {
  const box = useRef<HTMLDivElement>(null), img = useRef<HTMLImageElement>(null), t0 = useRef(performance.now());
  const face = (p: Spot) => p.y + 0.082 * p.s - (1 - FACE / 100) * 2.62 * p.s;
  const place = (now: number) => {
    const u = Math.min(1, Math.max(0, (now - t0.current) / (FLY - 40)));
    // Ruka se nejdřív napřáhne, pak dort vyletí obloukem.
    const q = u < 0.16 ? -0.05 * Math.sin((u / 0.16) * Math.PI) : (u - 0.16) / 0.84, s = from.s + (to.s - from.s) * q, side = Math.sign(to.x - from.x) || 1;
    const x = from.x + side * 0.3 * from.s * (1 - q) + (to.x - from.x) * q, y0 = face(from) - 0.1 * from.s, y = y0 + (face(to) - y0) * q - Math.sin(Math.max(0, q) * Math.PI) * (from.x === to.x && from.y === to.y ? 1.15 * s : Math.min(0.75 * s, 60 + Math.abs(to.x - from.x) * 0.22));
    const grow = 1 + 0.35 * Math.sin(Math.max(0, q) * Math.PI);
    if (box.current) box.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(side * 360 * q).toFixed(1)}deg) scale(${(s * grow / 100).toFixed(4)})`;
    if (img.current) img.current.style.transform = cell(Math.min(8, Math.max(0, Math.round((q - 0.35) * 13))), 3);
  };
  beat(place);
  useEffect(() => { let raf = 0; const go = (n: number) => { place(n); raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf); }, []);
  return <div className="fly3" ref={box}><div><img ref={img} src={asset(`rekvizity/let-${size}.webp`)} alt="" /></div></div>;
}
