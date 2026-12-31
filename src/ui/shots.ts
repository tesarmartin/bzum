// Záběry kamery v bodech obrazovky 1920 × 1080. Stejná čísla má scripts/blender/studio.py, proto postavy sedí na pódiu.
import type { Scene } from '../game/types.ts';

export const onStage = (c: Scene) => (c.k === 'question' && c.mode !== 'race') || c.k === 'buzzer' || c.k === 'bomb' || c.k === 'hunt' || c.k === 'dare' || (c.k === 'pie' && c.victim !== null);
/** Kde kdo stojí: bod mezi chodidly a kolik bodů má metr. */
export interface Spot { x: number; y: number; s: number; z: number }
export interface Shot { view: 'quiz' | 'panel'; host: Spot; spots: Spot[]; /** Pultík stojí půl metru před soutěžícím. */ desks: Spot[] }

const FOV = Math.tan((15 * Math.PI) / 180);
function place(c: { x: number; y: number; s: number; high: number }, X: number, Y: number, Z: number): Spot {
  const D = 1080 / (2 * FOV * c.s), s = (c.s * D) / (D - Z);
  return { x: c.x + X * s, y: 540 - (Y - c.high) * s + (c.y - 540 - c.high * c.s), s, z: Math.round(100 + Z * 20) };
}
export function shotFor(c: Scene, n: number): Shot {
  type Cam = Parameters<typeof place>[0];
  type Row = [cols: number, count: number, y: number, z: number, shift?: number];
  const line = (cam: Cam, rows: Row[], ahead: number) => rows.flatMap(([cols, count, y, z, shift = 0]) => Array.from({ length: count }, (_, i) => { const x = i - (cols - 1) / 2 + shift; return place(cam, x, y, z + ahead - x * x * 0.03); }));
  const both = (cam: Cam, rows: Row[]) => ({ spots: line(cam, rows, 0), desks: line(cam, rows, 0.55) });
  if (onStage(c)) {
    const two = n > 6, front = two ? Math.ceil(n / 2) : n, s = Math.min(two ? 168 : 282, 940 / (Math.max(front, 2) + (two ? 0.5 : 0)));
    const cam = { x: 1092, y: two ? 962 : 940, s, high: two ? 3 : 2.2 };
    return { view: 'quiz', host: { x: 1748, y: 1052, s: 292, z: 140 }, ...both(cam, two ? [[front, front, 0, 0.3, -0.25], [front, n - front, 1.62, -1.1, 0.25]] : [[front, front, 0, 0]]) };
  }
  if (c.k === 'podium') {
    const late = c.awardsShown > 0, cam = { x: late ? 800 : 1130, y: 985, s: late ? 168 : 235, high: 2.4 };
    return { view: 'panel', host: { x: 246, y: 1062, s: 352, z: 140 }, spots: [place(cam, 0, 0, 0), place(cam, -1.36, 0, -0.1), place(cam, 1.36, 0, -0.1)], desks: [] };
  }
  if (c.k === 'lobby') { // hráči stojí na pódiu pod kódem místnosti
    const s = Math.min(134, 1290 / Math.max(n, 1)), cam = { x: 1143, y: 1004, s, high: 2.9 };
    return { view: 'panel', host: { x: 246, y: 1062, s: 352, z: 140 }, spots: line(cam, [[n, n, 0, 0]], 0), desks: [] };
  }
  const race = c.k === 'question';
  const cam = { x: 1184, y: race ? 1038 : 1026, s: Math.min(race ? 128 : 158, 1392 / Math.max(n, 1)), high: 2.9 };
  return { view: 'panel', host: { x: 246, y: 1062, s: 352, z: 140 }, ...both(cam, [[n, n, 0, 0]]) };
}
