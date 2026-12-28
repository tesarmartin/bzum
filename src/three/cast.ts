// Dvanáct původních soutěžících a moderátor. Pořadí odpovídá AVATARS v game/types.ts.
import * as T from 'three';
import type { Pose } from '../ui/Contestant.tsx';
import { ball, box, cap, cone, cyl, Kit, lathe, panel, pill, plate, ring, SURFACE, tube, type Skin, type V3 } from './kit.ts';

const INK = '#0b1c22', RED = '#e5202f', YEL = '#ffc21a', SKIN = '#f3b98a', TAN = '#b9754a', HAIR = '#3a2114', WHITE = '#f4f6f6', GOLD = '#f0b120';
export type Face = 'ok' | 'radost' | 'smutek';
/** Střed hlavy nad kloubem krku. */
const Y = 0.33;

interface Costume {
  skin: string; top: string; sleeve: string; hand: string; legs: string; shoe: string; cloth?: Skin;
  /** Má vlastní hlavu, ne lidskou. */ own?: boolean;
  eyeY?: number; eyeZ?: number; eyeR?: number; brow?: string | null;
  body: (k: Kit) => void; head: (k: Kit) => void;
}
const person = (o: Partial<Costume> & Pick<Costume, 'top' | 'body' | 'head'>): Costume => ({ skin: SKIN, sleeve: o.top, hand: o.skin ?? SKIN, legs: '#26313d', shoe: '#15181c', ...o });

/** Tvar trupu soutěžícího. */
const BODY: [number, number][] = [[0.001, -0.07], [0.2, -0.055], [0.268, 0.04], [0.288, 0.18], [0.27, 0.35], [0.215, 0.48], [0.1, 0.56], [0.001, 0.57]];
const belt = (k: Kit, c: string, buckle: string) => k.add(cyl(0.262, 0.27, 0.075), c, 'soft', [0, 0.06, 0]).add(box(0.11, 0.09, 0.04), buckle, 'metal', [0, 0.06, 0.262]);

const CAST: Costume[] = [
  // Astronaut
  person({ top: '#e8edf0', hand: '#ff7a2a', legs: '#e8edf0', shoe: '#ff7a2a', cloth: 'soft',
    body: (k) => { k.add(box(0.3, 0.2, 0.07, 0.03), '#2a68d8', 'gloss', [0, 0.27, 0.25]).add(ball(0.026), RED, 'glow', [-0.08, 0.3, 0.29]).add(ball(0.026), YEL, 'glow', [0, 0.3, 0.29]).add(ball(0.026), '#54e06a', 'glow', [0.08, 0.3, 0.29]).add(box(0.2, 0.035, 0.03), '#dfe9f5', 'gloss', [0, 0.225, 0.285]); k.add(box(0.42, 0.44, 0.17, 0.06), '#c4ced4', 'soft', [0, 0.3, -0.28]).add(cyl(0.268, 0.274, 0.06), '#ff7a2a', 'soft', [0, 0.05, 0]).add(ring(0.24, 0.045), '#aebbc3', 'metal', [0, 0.55, 0], [Math.PI / 2, 0, 0]); },
    head: (k) => { k.add(new T.SphereGeometry(0.43, 44, 26, 0, Math.PI * 2, 0.8, Math.PI - 0.8), '#f3f6f7', 'gloss', [0, Y, -0.01], [Math.PI / 2, 0, 0]);
      k.add(new T.TorusGeometry(0.31, 0.036, 12, 44), '#ff7a2a', 'gloss', [0, Y, 0.292], [0, 0, 0], [1, 1, 1]).pair(cyl(0.09, 0.09, 0.07), '#aebbc3', 'metal', [0.43, Y, 0], [0, 0, Math.PI / 2]).add(cyl(0.008, 0.008, 0.2), '#aebbc3', 'metal', [0.44, Y + 0.16, 0]).add(ball(0.03), RED, 'glow', [0.44, Y + 0.27, 0]); } }),
  // Král
  person({ top: '#a3142b', legs: '#f0e9da', shoe: '#7a1022', brow: '#e2dccd',
    body: (k) => { k.add(lathe([[0.3, 0.02], [0.345, 0.12], [0.34, 0.3], [0.3, 0.46], [0.2, 0.55]]), '#a3142b', 'cloth', [0, 0, -0.045], [0, 0, 0], [1, 1, 0.9]).add(panel([[0.3, 0.02], [0.345, 0.12], [0.34, 0.3], [0.3, 0.46], [0.2, 0.55]], -0.2, 0.2, 0, 0.6, 0.012), WHITE, 'cloth', [0, 0, -0.045], [0, 0, 0], [1, 1, 0.9]).add(ring(0.235, 0.085), WHITE, 'cloth', [0, 0.5, 0], [Math.PI / 2, 0, 0], [1.08, 1, 1]); for (let i = 0; i < 12; i++) { const a = i * 0.524; k.add(pill(0.012, 0.03), INK, 'cloth', [Math.sin(a) * 0.318, 0.525, Math.cos(a) * 0.3]); } k.add(ring(0.17, 0.018, Math.PI), GOLD, 'metal', [0, 0.42, 0.27], [0.1, 0, Math.PI]).add(ball(0.05), '#2a68d8', 'gloss', [0, 0.24, 0.31]).add(ring(0.05, 0.014), GOLD, 'metal', [0, 0.24, 0.31]); },
    head: (k) => { k.add(ball(0.3), '#e9e2d2', 'cloth', [0, Y - 0.17, 0.06], [0, 0, 0], [0.86, 0.72, 0.86]).pair(pill(0.045, 0.12), '#e9e2d2', 'cloth', [0.075, Y - 0.085, 0.31], [0.1, 0.2, 1.25]).pair(ball(0.1), '#e9e2d2', 'cloth', [0.27, Y - 0.03, 0.02], [0, 0, 0], [0.7, 1.5, 1]);
      k.add(cyl(0.29, 0.262, 0.14), GOLD, 'metal', [0, Y + 0.3, 0]).add(ball(0.24), '#a3142b', 'cloth', [0, Y + 0.33, 0], [0, 0, 0], [1, 0.62, 1]); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; k.add(cone(0.068, 0.17, 4), GOLD, 'metal', [Math.sin(a) * 0.276, Y + 0.43, Math.cos(a) * 0.276], [0, a + Math.PI / 4, 0]).add(ball(0.031), i % 2 ? '#3f8cff' : RED, 'gloss', [Math.sin(a) * 0.276, Y + 0.525, Math.cos(a) * 0.276]).add(ball(0.027), i % 2 ? RED : '#54e06a', 'gloss', [Math.sin(a) * 0.283, Y + 0.3, Math.cos(a) * 0.283]); } } }),
  // Dinosaurus
  { skin: '#5fbf4d', top: '#4cab3c', sleeve: '#4cab3c', hand: '#6fcf5b', legs: '#4cab3c', shoe: '#3a8a2e', cloth: 'soft', own: true, eyeY: 0.2, eyeZ: 0.17, eyeR: 1.35, brow: '#2f7a25',
    body: (k) => { k.add(panel(BODY, -0.72, 0.72, -0.03, 0.47, 0.006), '#e4efb0', 'soft').add(cyl(0.15, 0.19, 0.16), '#4cab3c', 'soft', [0, 0.56, 0]); for (let i = 0; i < 5; i++) k.add(cone(0.075 - i * 0.004, 0.15, 5), '#ff8a2a', 'soft', [0, 0.5 - i * 0.12, -0.27 - (i === 2 ? 0.02 : 0)], [-1.25 - i * 0.12, 0, 0]); k.add(tube([[0, 0.05, -0.2], [0, -0.12, -0.42], [0.06, -0.3, -0.62], [0.2, -0.36, -0.82]], 0.095), '#4cab3c', 'soft').add(cone(0.095, 0.3), '#4cab3c', 'soft', [0.3, -0.36, -0.93], [-1.5, 0, -0.75]); },
    head: (k) => { k.add(ball(0.31), '#5fbf4d', 'soft', [0, Y + 0.02, -0.02], [0, 0, 0], [1, 1, 1]).add(ball(0.25), '#5fbf4d', 'soft', [0, Y - 0.09, 0.2], [0, 0, 0], [1.12, 0.68, 1.02]).add(ball(0.235), '#e4efb0', 'soft', [0, Y - 0.155, 0.19], [0, 0, 0], [1.1, 0.5, 1]).pair(ball(0.115), '#5fbf4d', 'soft', [0.15, Y + 0.23, 0.1]).pair(ball(0.02), '#24591c', 'soft', [0.06, Y - 0.005, 0.425]);
      for (let i = 0; i < 4; i++) k.add(cone(0.085 - i * 0.006, 0.19, 5), '#ff8a2a', 'soft', [0, Y + 0.34 - i * 0.14 - (i === 3 ? 0.03 : 0), -0.1 - i * 0.09 + (i === 3 ? 0.06 : 0)], [-0.25 - i * 0.5, 0, 0]); k.pair(cone(0.028, 0.06, 8), WHITE, 'gloss', [0.12, Y - 0.185, 0.39], [Math.PI, 0, 0]).pair(cone(0.024, 0.05, 8), WHITE, 'gloss', [0.2, Y - 0.17, 0.32], [Math.PI, 0, 0]); } },
  // Rocker
  person({ top: '#20222b', legs: '#2b3a55', shoe: '#101216', cloth: 'soft', brow: HAIR,
    body: (k) => { k.add(panel(BODY, -0.42, 0.42, 0, 0.54, 0.004), WHITE, 'cloth').pair(panel(BODY, 0.36, 0.5, 0, 0.54, 0.014), '#343845', 'soft', [0, 0, 0]).add(plate([[0.01, 0.17], [0.06, 0.04], [0.02, 0.04], [0.045, -0.09], [-0.055, 0.075], [-0.012, 0.075], [-0.03, 0.17]], 0.012), RED, 'soft', [0, 0.25, 0.285], [-0.08, 0, 0], 0.95).add(cyl(0.262, 0.27, 0.06), '#0e0f13', 'soft', [0, 0.05, 0]); for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; k.add(ball(0.018), '#dfe6ea', 'metal', [Math.sin(a) * 0.268, 0.05, Math.cos(a) * 0.268]); } k.pair(cone(0.022, 0.06, 8), '#dfe6ea', 'metal', [0.25, 0.51, 0.04], [0, 0, -0.4]).pair(cone(0.022, 0.06, 8), '#dfe6ea', 'metal', [0.2, 0.545, 0.05], [0, 0, -0.2]); },
    head: (k) => { k.add(ball(0.345), HAIR, 'cloth', [0, Y + 0.04, -0.06], [0, 0, 0], [1.04, 1, 0.98]).pair(pill(0.1, 0.36), HAIR, 'cloth', [0.27, Y - 0.17, -0.06], [0.05, 0, 0.12]).add(box(0.52, 0.5, 0.2, 0.09), HAIR, 'cloth', [0, Y - 0.17, -0.2]).add(ring(0.312, 0.036), RED, 'cloth', [0, Y + 0.13, 0], [Math.PI / 2 - 0.08, 0, 0], [1, 1, 1.5]).add(pill(0.028, 0.16), RED, 'cloth', [0.31, Y + 0.02, -0.1], [0, 0, 0.35]); for (let i = 0; i < 5; i++) k.add(pill(0.05, 0.07), HAIR, 'cloth', [-0.17 + i * 0.085, Y + 0.225, 0.2 - Math.abs(i - 2) * 0.02], [0.75, 0, (i - 2) * -0.22]); k.pair(ring(0.035, 0.009), GOLD, 'metal', [0.33, Y - 0.1, 0.03]); } }),
  // Detektiv
  person({ top: '#a8783e', legs: '#4e3a22', shoe: '#2c1c0e', brow: '#6b4520',
    body: (k) => { k.add(lathe([[0.31, -0.1], [0.29, 0.05], [0.262, 0.16], [0.285, 0.3], [0.255, 0.46], [0.18, 0.55]]), '#a8783e', 'cloth').add(cyl(0.274, 0.274, 0.055), '#5c3b17', 'soft', [0, 0.14, 0]).add(box(0.09, 0.08, 0.03), GOLD, 'metal', [0, 0.14, 0.272]).add(plate([[-0.05, 0], [0.05, 0], [0.09, 0.26], [-0.09, 0.26]], 0.015), WHITE, 'cloth', [0, 0.25, 0.262], [-0.17, 0, 0]).add(plate([[-0.03, 0.02], [0, 0], [0.03, 0.02], [0.022, 0.2], [-0.022, 0.2]], 0.014), '#7a1d2a', 'cloth', [0, 0.28, 0.283], [-0.2, 0, 0]).pair(plate([[0, 0], [0.15, 0.06], [0.14, 0.2], [0.04, 0.22]], 0.025), '#8c6130', 'cloth', [0.02, 0.33, 0.215], [-0.3, 0.32, 0]).pair(ball(0.02), '#4b2e10', 'gloss', [0.09, 0.05, 0.28]); },
    head: (k) => { k.add(cyl(0.44, 0.455, 0.028, 44), '#7d5626', 'cloth', [0, Y + 0.17, 0], [0.05, 0, 0]).add(lathe([[0.3, 0], [0.295, 0.1], [0.265, 0.22], [0.2, 0.275], [0.1, 0.25], [0.001, 0.235]]), '#93692f', 'cloth', [0, Y + 0.17, 0], [0.05, 0, 0]).add(cyl(0.302, 0.306, 0.07), '#2c1c0e', 'cloth', [0, Y + 0.215, 0], [0.05, 0, 0]).pair(pill(0.032, 0.09), '#6b4520', 'cloth', [0.06, Y - 0.1, 0.3], [0, 0.1, 1.35]).add(ring(0.095, 0.013), GOLD, 'metal', [0.118, Y + 0.035, 0.3], [0, 0.32, 0]).add(tube([[0.2, Y - 0.02, 0.27], [0.23, Y - 0.16, 0.24], [0.2, Y - 0.3, 0.2]], 0.006), GOLD, 'metal'); } }),
  // Čarodějnice
  person({ skin: '#a9d06f', top: '#5b3699', hand: '#a9d06f', legs: '#2c1a4d', shoe: '#1b1030', brow: '#d8621a',
    body: (k) => { k.add(lathe([[0.4, -0.3], [0.33, -0.12], [0.262, 0.1], [0.28, 0.3], [0.25, 0.46], [0.16, 0.55]]), '#5b3699', 'cloth').add(cyl(0.274, 0.278, 0.07), '#7ed043', 'soft', [0, 0.1, 0]).add(box(0.1, 0.09, 0.03), GOLD, 'metal', [0, 0.1, 0.275]).add(ring(0.17, 0.045), '#7ed043', 'cloth', [0, 0.52, 0], [Math.PI / 2, 0, 0]); [[0.13, 0.32], [-0.12, 0.36], [0.17, -0.05], [-0.18, -0.02]].forEach(([x, y]) => k.add(plate(star(0.045), 0.01), YEL, 'soft', [x!, y!, 0.262 - Math.abs(x!) * 0.18 + (y! < 0 ? 0.03 : 0)], [y! < 0 ? -0.35 : 0, x! * 1.6, 0])); },
    head: (k) => { k.add(ball(0.33), '#f07f22', 'cloth', [0, Y + 0.02, -0.07]).pair(pill(0.085, 0.3), '#f07f22', 'cloth', [0.265, Y - 0.14, -0.02], [0, 0, 0.2]).add(box(0.46, 0.42, 0.18, 0.08), '#f07f22', 'cloth', [0, Y - 0.15, -0.2]).add(cyl(0.5, 0.52, 0.026, 44), '#3b2170', 'cloth', [0, Y + 0.18, 0], [0.06, 0, 0.03]).add(cyl(0.19, 0.3, 0.26), '#5b3699', 'cloth', [0, Y + 0.31, 0], [0.04, 0, 0.03]).add(cyl(0.1, 0.19, 0.2), '#5b3699', 'cloth', [0.02, Y + 0.52, -0.02], [0.12, 0, -0.14]).add(cone(0.1, 0.24), '#5b3699', 'cloth', [0.09, Y + 0.69, -0.04], [0.1, 0, -0.65]).add(cyl(0.292, 0.306, 0.075), '#7ed043', 'cloth', [0, Y + 0.225, 0], [0.04, 0, 0.03]).add(box(0.1, 0.1, 0.03), GOLD, 'metal', [0, Y + 0.225, 0.305]).add(cone(0.05, 0.16), '#a9d06f', 'soft', [0, Y - 0.035, 0.36], [1.75, 0, 0]).add(ball(0.018), '#6f9440', 'soft', [0.03, Y - 0.01, 0.35]); } }),
  // Robot
  { skin: '#b9ced6', top: '#8fb0bd', sleeve: '#7d9aa6', hand: '#dfe9ed', legs: '#5f7c88', shoe: '#3d5560', cloth: 'metal', own: true, eyeY: 0.02, eyeZ: 0.3, brow: null,
    body: (k) => { k.add(box(0.56, 0.52, 0.42, 0.09), '#9db8c3', 'gloss', [0, 0.27, 0]).add(box(0.36, 0.24, 0.04, 0.03), '#143440', 'gloss', [0, 0.32, 0.205]).add(ball(0.035), RED, 'glow', [-0.1, 0.35, 0.225]).add(ball(0.035), YEL, 'glow', [0, 0.35, 0.225]).add(ball(0.035), '#4fe3ff', 'glow', [0.1, 0.35, 0.225]).add(box(0.26, 0.03, 0.02, 0.01), '#4fe3ff', 'glow', [0, 0.26, 0.225]).add(cyl(0.1, 0.12, 0.09), '#4d6670', 'metal', [0, 0.57, 0]).pair(ball(0.035), '#4d6670', 'metal', [0.21, 0.09, 0.2]); },
    head: (k) => { k.add(box(0.66, 0.56, 0.52, 0.12), '#c3d6dd', 'gloss', [0, Y, 0]).add(box(0.52, 0.36, 0.05, 0.05), '#0a2029', 'gloss', [0, Y + 0.01, 0.245]).pair(cyl(0.09, 0.09, 0.08), '#e5202f', 'gloss', [0.36, Y, 0], [0, 0, Math.PI / 2]).add(cyl(0.014, 0.014, 0.18), '#4d6670', 'metal', [0, Y + 0.36, 0]).add(ball(0.055), RED, 'glow', [0, Y + 0.48, 0]).add(cyl(0.07, 0.09, 0.05), '#4d6670', 'metal', [0, Y + 0.29, 0]); } },
  // Pirát
  person({ skin: TAN, top: WHITE, legs: '#23283a', shoe: '#1a120c', brow: '#20130b',
    body: (k) => { [0.06, 0.19, 0.32, 0.44].forEach((y, i) => k.add(cyl([0.279, 0.29, 0.273, 0.222][i]!, [0.274, 0.29, 0.283, 0.245][i]!, 0.062), '#2456c4', 'cloth', [0, y, 0])); k.pair(panel(BODY, 0.52, 2.6, -0.02, 0.52, 0.016), '#8a1f2e', 'cloth', [0, 0, 0]).pair(panel(BODY, 0.5, 0.58, -0.02, 0.52, 0.022), GOLD, 'soft', [0, 0, 0]).add(cyl(0.292, 0.295, 0.08), '#5c3b17', 'soft', [0, 0.0, 0]).add(box(0.13, 0.11, 0.04), GOLD, 'metal', [0, 0, 0.292]).add(ring(0.16, 0.035), RED, 'cloth', [0, 0.52, 0.02], [Math.PI / 2 + 0.2, 0, 0]); },
    head: (k) => { k.add(cap(0.335, 1.45), RED, 'cloth', [0, Y + 0.02, -0.01], [-0.2, 0, 0]).add(ring(0.325, 0.034), '#b8141f', 'cloth', [0, Y + 0.075, 0], [Math.PI / 2 - 0.2, 0, 0]).add(ball(0.06), RED, 'cloth', [0.29, Y + 0.02, -0.17]).add(pill(0.034, 0.17), RED, 'cloth', [0.34, Y - 0.11, -0.2], [0, 0, 0.3]).add(pill(0.034, 0.14), RED, 'cloth', [0.4, Y - 0.06, -0.19], [0, 0, 0.75]); [[-0.17, 0.2, 0.2], [0, 0.24, 0.235], [0.17, 0.2, 0.2], [-0.09, 0.31, 0.1], [0.09, 0.31, 0.1]].forEach(([x, y, z]) => k.add(ball(0.026), WHITE, 'cloth', [x!, Y + y!, z!])); k.add(ball(0.083), INK, 'soft', [0.118, Y + 0.035, 0.265], [0, 0.35, 0], [1, 1, 0.45]).add(ring(0.312, 0.011), INK, 'soft', [0, Y + 0.075, 0], [Math.PI / 2, 0.42, 0]).add(ring(0.045, 0.012), GOLD, 'metal', [-0.325, Y - 0.12, 0.03]).add(ball(0.2), '#2a1a10', 'cloth', [0, Y - 0.2, 0.1], [0, 0, 0], [0.95, 0.55, 0.9]); } }),
  // Hasič
  person({ top: '#1c2d49', legs: '#1c2d49', shoe: '#101317', hand: '#2a2d31',
    body: (k) => { k.add(cyl(0.294, 0.292, 0.085), '#d8f02a', 'cloth', [0, 0.17, 0]).add(cyl(0.297, 0.296, 0.034), '#eef4f6', 'gloss', [0, 0.17, 0]).add(cyl(0.262, 0.279, 0.07), '#d8f02a', 'cloth', [0, 0.36, 0]).add(cyl(0.266, 0.279, 0.028), '#eef4f6', 'gloss', [0, 0.36, 0]).add(box(0.035, 0.5, 0.02, 0.008), '#0f1a2b', 'cloth', [0, 0.27, 0.288], [-0.06, 0, 0]).add(ring(0.17, 0.05), '#14223a', 'cloth', [0, 0.52, 0], [Math.PI / 2, 0, 0]).add(box(0.09, 0.13, 0.05, 0.02), '#12161b', 'gloss', [0.15, 0.42, 0.225]).add(cyl(0.007, 0.007, 0.1), '#12161b', 'gloss', [0.18, 0.53, 0.225]); },
    head: (k) => { k.add(cap(0.36, 1.62), RED, 'gloss', [0, Y + 0.06, -0.015], [-0.1, 0, 0], [1, 1.02, 1.06]).add(cyl(0.375, 0.425, 0.032, 44), '#b8141f', 'gloss', [0, Y + 0.085, 0], [-0.03, 0, 0], [1, 1, 1.12]).add(pill(0.035, 0.42), '#b8141f', 'gloss', [0, Y + 0.42, -0.03], [Math.PI / 2 - 0.1, 0, 0]).add(plate([[-0.09, 0.14], [0.09, 0.14], [0.075, -0.02], [0, -0.09], [-0.075, -0.02]], 0.02), GOLD, 'metal', [0, Y + 0.23, 0.325], [-0.32, 0, 0]).add(plate(star(0.055), 0.014), RED, 'gloss', [0, Y + 0.265, 0.345], [-0.32, 0, 0]).pair(tube([[0.31, Y + 0.06, 0.03], [0.29, Y - 0.15, 0.08], [0.17, Y - 0.29, 0.16]], 0.016), INK, 'soft', [0, 0, 0]).pair(tube([[0.17, Y - 0.29, 0.16], [0.08, Y - 0.32, 0.18], [0, Y - 0.325, 0.185]], 0.016), INK, 'soft', [0, 0, 0]); } }),
  // Kuchař
  person({ top: WHITE, legs: '#5a6670', shoe: '#e9eceb', brow: HAIR,
    body: (k) => { k.pair(ball(0.021), INK, 'gloss', [0.075, 0.38, 0.252]).pair(ball(0.021), INK, 'gloss', [0.075, 0.26, 0.278]).pair(ball(0.021), INK, 'gloss', [0.075, 0.14, 0.283]).add(ring(0.17, 0.05), RED, 'cloth', [0, 0.51, 0], [Math.PI / 2, 0, 0]).add(plate([[-0.06, 0.02], [0, -0.09], [0.06, 0.02]], 0.02), RED, 'cloth', [0, 0.46, 0.235], [-0.3, 0, 0]).add(cyl(0.292, 0.3, 0.05), '#d9dedd', 'cloth', [0, 0.05, 0]); },
    head: (k) => { k.add(cyl(0.285, 0.275, 0.19), WHITE, 'cloth', [0, Y + 0.28, -0.02], [-0.06, 0, 0]); for (let i = 0; i < 7; i++) { const a = i * 0.898; k.add(ball(0.155), WHITE, 'cloth', [Math.sin(a) * 0.2, Y + 0.45, Math.cos(a) * 0.2 - 0.03]); } k.add(ball(0.21), WHITE, 'cloth', [0, Y + 0.53, -0.03]).pair(pill(0.04, 0.1), HAIR, 'cloth', [0.075, Y - 0.095, 0.315], [0, 0.15, 1.25]).pair(cone(0.03, 0.09), HAIR, 'cloth', [0.165, Y - 0.06, 0.285], [0, 0.3, -1.0]).add(ball(0.315), HAIR, 'cloth', [0, Y - 0.01, -0.045]); } }),
  // Upír
  person({ skin: '#dfe4ea', top: '#1c1c26', legs: '#14141b', shoe: '#0b0b10', brow: '#101015',
    body: (k) => { k.add(panel(BODY, -0.36, 0.36, 0.06, 0.54, 0.005), WHITE, 'cloth').add(ball(0.016), INK, 'gloss', [0, 0.31, 0.283]).add(ball(0.016), INK, 'gloss', [0, 0.2, 0.294]).pair(panel(BODY, 0.33, 0.44, 0.04, 0.54, 0.014), '#0d0d13', 'soft', [0, 0, 0]).add(plate([[-0.085, 0], [0, 0.05], [0.085, 0], [0.085, 0.12], [0, 0.07], [-0.085, 0.12]], 0.03), RED, 'soft', [0, 0.4, 0.245]).add(ball(0.03), GOLD, 'metal', [0, 0.46, 0.28]).add(lathe([[0.42, -0.42], [0.39, -0.2], [0.34, 0.1], [0.32, 0.32], [0.25, 0.5]]), '#101015', 'cloth', [0, 0, -0.09], [0, 0, 0], [1, 1, 0.68]); for (const s of [1, -1]) k.add(plate([[0, 0], [0.19 * s, 0.03], [0.32 * s, 0.33], [0.13 * s, 0.24]].map(([x, y]) => [x, y] as [number, number]), 0.02), '#b2142a', 'cloth', [0.07 * s, 0.44, 0.02], [-0.12, -0.42 * s, 0]); },
    head: (k) => { k.add(cap(0.33, 1.5), '#101015', 'gloss', [0, Y + 0.015, -0.025], [-0.32, 0, 0]).add(cone(0.1, 0.18, 3), '#101015', 'gloss', [0, Y + 0.2, 0.225], [2.55, 0, 0], [1.2, 1, 0.5]).pair(pill(0.06, 0.14), '#101015', 'gloss', [0.285, Y + 0.04, 0.01], [0, 0, 0.05]).pair(cone(0.055, 0.17), '#dfe4ea', 'soft', [0.335, Y + 0.075, -0.01], [0, 0, -0.35], [0.55, 1, 1]).pair(cone(0.018, 0.055, 8), '#ffffff', 'gloss', [0.045, Y - 0.17, 0.29], [Math.PI, 0, 0]); } }),
  // Kovboj
  person({ skin: TAN, top: '#2f6fa8', legs: '#7a5227', shoe: '#4c2d10', brow: '#4c2d10',
    body: (k) => { k.pair(panel(BODY, 0.45, 2.6, 0.02, 0.52, 0.016), '#8a5a28', 'cloth', [0, 0, 0]).add(cone(0.17, 0.24, 3), RED, 'cloth', [0, 0.42, 0.19], [Math.PI + 0.25, 0, 0], [1, 1, 0.42]).add(ring(0.17, 0.045), RED, 'cloth', [0, 0.52, 0], [Math.PI / 2, 0, 0]).add(plate(star(0.06), 0.016), GOLD, 'metal', [0.175, 0.32, 0.225], [-0.12, 0.66, 0]); belt(k, '#4c2d10', GOLD); },
    head: (k) => { const brim = new T.CylinderGeometry(0.5, 0.5, 0.026, 48, 3); const p = brim.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + x * x * 0.62); } brim.computeVertexNormals(); k.add(brim, '#a8692c', 'cloth', [0, Y + 0.16, 0], [0.05, 0, 0], [1, 1, 1.05]).add(lathe([[0.305, 0], [0.295, 0.12], [0.26, 0.26], [0.17, 0.31], [0.08, 0.265], [0.001, 0.25]]), '#b77634', 'cloth', [0, Y + 0.16, 0], [0.05, 0, 0]).add(cyl(0.302, 0.31, 0.06), '#4c2d10', 'soft', [0, Y + 0.215, 0], [0.05, 0, 0]).add(plate(star(0.05), 0.014), GOLD, 'metal', [0, Y + 0.225, 0.306], [0.05, 0, 0]).add(ball(0.31), '#4c2d10', 'cloth', [0, Y - 0.005, -0.045]).pair(pill(0.035, 0.12), '#4c2d10', 'cloth', [0.08, Y - 0.1, 0.305], [0, 0.15, 1.05]); } }),
];
function star(r: number): [number, number][] { return Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, k = i % 2 ? r * 0.45 : r; return [Math.sin(a) * k, Math.cos(a) * k]; }); }

/** Klouby a tváře jedné postavy. */
export class Actor {
  root = new T.Group();
  private body = new T.Group();
  private torso = new T.Group();
  head = new T.Group();
  private arms: { up: T.Group; low: T.Group }[] = [];
  private eyes = new T.Group();
  private brows: T.Object3D[] = [];
  private faces: Record<Face, T.Object3D>;
  private mouth: T.Object3D | null = null;
  private pose: Pose = 'idle';
  private since = 0;
  private seed: number;
  private now: number[] | null = null;
  /** Výška kloubu ramen a krku, moderátor je vyšší. */
  readonly tall: number;

  constructor(kind: number | 'host', seed = 0) {
    this.seed = seed;
    const host = kind === 'host', c = host ? HOST : CAST[kind] ?? CAST[0]!;
    const leg = host ? 0.86 : 0.5, w = host ? 0.86 : 1, big = host ? 0.78 : 1;
    this.tall = leg + 0.56 + 0.62 * big;
    this.root.add(this.body);
    const cloth = c.cloth ?? 'cloth';
    // nohy
    const legs = new Kit().pair(pill(host ? 0.093 : 0.105, leg - 0.24), c.legs, cloth, [0.125 * w, leg / 2 + 0.03, 0]).pair(ball(0.13), c.shoe, 'gloss', [0.135 * w, 0.055, 0.055], [0, 0.12, 0], [0.88, 0.56, 1.42]).pair(box(0.2, 0.035, 0.34, 0.015), '#0c0f12', 'soft', [0.135 * w, 0.018, 0.055], [0, 0.12, 0]);
    this.body.add(legs.build());
    // trup
    this.torso.position.y = leg;
    const t = new Kit();
    if (!c.own || kind === 2) t.add(lathe(host ? [[0.001, -0.06], [0.2, -0.04], [0.235, 0.06], [0.222, 0.2], [0.262, 0.42], [0.235, 0.54], [0.1, 0.62], [0.001, 0.63]] : BODY), c.top, cloth, [0, 0, 0], [0, 0, 0], host ? [1, 1, 0.72] : [1, 1, 1]);
    if (!c.own) t.add(cyl(0.085, 0.095, 0.16), c.skin, 'soft', [0, host ? 0.66 : 0.58, 0]);
    c.body(t);
    t.build(this.torso);
    this.body.add(this.torso);
    // hlava
    this.head.position.y = host ? 0.66 : 0.56;
    this.head.scale.setScalar(big);
    const h = new Kit();
    if (!c.own) h.add(ball(0.32, 36, 26), c.skin, 'soft', [0, Y, 0], [0, 0, 0], [0.97, host ? 1.1 : 1.02, 0.96]).pair(ball(0.07), c.skin, 'soft', [0.315, Y - 0.02, 0.0], [0, 0, 0], [0.55, 1, 0.8]);
    if (!c.own && kind !== 5) h.add(ball(0.048), c.skin, 'soft', [0, Y - 0.025, 0.325], [0, 0, 0], [0.9, host ? 1.25 : 0.95, 0.9]);
    c.head(h);
    h.build(this.head);
    this.torso.add(this.head);
    this.faces = this.makeFace(kind, c);
    // paže: rameno, loket, dlaň
    for (const s of [1, -1]) {
      const up = new T.Group(), low = new T.Group(), a = host ? 0.3 : 0.23, r = host ? 0.072 : 0.082;
      up.position.set((host ? 0.29 : 0.275) * s, host ? 0.5 : 0.43, 0);
      new Kit().add(ball(r * 1.18), c.sleeve, cloth).add(pill(r, a - 0.06), c.sleeve, cloth, [0, -a / 2, 0]).build(up);
      low.position.y = -a;
      const k = new Kit().add(pill(r * 0.96, a - 0.09), c.sleeve, cloth, [0, -a / 2 + 0.015, 0]);
      if (kind === 8) k.add(cyl(r * 1.05, r * 1.05, 0.05), '#d8f02a', 'cloth', [0, -a * 0.52, 0]);
      if (kind === 6) k.add(cyl(r * 1.15, r * 1.15, 0.05), '#4d6670', 'metal', [0, -a * 0.72, 0]);
      if (host) k.add(cyl(r * 0.92, r * 0.92, 0.04), WHITE, 'cloth', [0, -a * 0.9, 0]);
      const hy = -a - 0.045;
      k.add(ball(0.082), c.hand, 'soft', [0, hy, 0], [0, 0, 0], [0.82, 1, 0.72]).add(pill(0.024, 0.05), c.hand, 'soft', [-0.055 * s, hy + 0.01, 0.05], [0.7, 0, -0.5 * s]);
      for (let i = 0; i < 3; i++) k.add(pill(0.025, 0.045), c.hand, 'soft', [(i - 1) * 0.043, hy - 0.075 + Math.abs(i - 1) * 0.008, 0.008], [0.2, 0, (i - 1) * 0.14]);
      if (host && s === -1) k.add(box(0.21, 0.29, 0.012, 0.004), '#ffffff', 'soft', [0.0, hy - 0.05, 0.09], [0.15, 0, 0]).add(box(0.15, 0.02, 0.004, 0.002), RED, 'soft', [0, hy + 0.03, 0.108], [0.15, 0, 0]);
      k.build(low);
      up.add(low); this.torso.add(up);
      this.arms.push({ up, low });
    }
    this.face('ok');
  }

  private makeFace(kind: number | 'host', c: Costume): Record<Face, T.Object3D> {
    const robot = kind === 6, dino = kind === 2, host = kind === 'host', ey = Y + (c.eyeY ?? 0.035), ez = c.eyeZ ?? 0.262, er = c.eyeR ?? 1;
    const g = new T.Group();
    this.head.add(g);
    // oči: mrkají, takže mají vlastní kloub
    this.eyes.position.set(0, ey, ez);
    const e = new Kit(), ex = dino ? 0.15 : robot ? 0.115 : 0.112;
    if (robot) e.pair(ball(0.052), '#5ff2e0', 'glow', [ex, 0, -0.018], [0, 0, 0], [1, 1.25, 0.4]);
    else {
      const sides = kind === 7 ? [-1] : [1, -1];
      for (const s of sides) e.add(ball(0.068 * er), '#ffffff', 'gloss', [ex * s, 0, 0.012], [0, 0.32 * s, 0], [0.92, 1.12, 0.55]).add(ball(0.036 * er), host ? '#2b5876' : INK, 'gloss', [(ex - 0.006) * s, -0.002, 0.036 * er + 0.012], [0, 0.2 * s, 0], [1, 1.12, 0.5]).add(ball(0.0125 * er), '#ffffff', 'glow', [(ex - 0.006) * s + 0.013, 0.02, 0.056 * er + 0.012]);
      if (host) for (const s of [1, -1]) e.add(ball(0.019), '#050b10', 'gloss', [(ex - 0.006) * s, -0.002, 0.056], [0, 0, 0], [1, 1.1, 0.5]);
    }
    this.head.add(e.build(this.eyes));
    if (c.brow !== null && !robot) for (const s of [1, -1]) {
      const b = new T.Group(); b.position.set(ex * s, ey + 0.105 * er, ez + (dino ? 0.05 : 0.03)); b.userData.y = b.position.y; b.userData.s = s;
      new Kit().add(pill(host ? 0.014 : 0.018, 0.075), c.brow ?? HAIR, 'cloth', [0, 0, 0], [0, 0.25 * s, Math.PI / 2]).build(b);
      this.head.add(b); this.brows.push(b);
    }
    // ústa
    const my = Y + (dino ? -0.115 : robot ? -0.1 : -0.15), mz = dino ? 0.425 : robot ? 0.275 : 0.275;
    const lip = robot ? '#5ff2e0' : dino ? '#24591c' : '#7c2b22', skin: Skin = robot ? 'glow' : 'soft';
    const line = (bend: number, w = 0.085) => new Kit().add(tube([[-w, bend, -0.028], [-w * 0.5, bend * 0.25, 0], [0, 0, 0.006], [w * 0.5, bend * 0.25, 0], [w, bend, -0.028]], 0.0115), lip, skin).build();
    const grin = new Kit();
    if (robot) grin.add(tube([[-0.11, 0.045, 0], [-0.05, -0.01, 0], [0, -0.022, 0], [0.05, -0.01, 0], [0.11, 0.045, 0]], 0.017), lip, 'glow');
    else grin.add(half(0.092), '#6b1420', 'soft', [0, 0.018, 0.0], [-0.12, 0, 0], [1.1, 0.95, 0.4]).add(box(0.15, 0.026, 0.02, 0.009), '#ffffff', 'gloss', [0, 0.004, 0.028]).add(ball(0.045), '#e2606a', 'soft', [0, -0.048, 0.012], [0, 0, 0], [1, 0.6, 0.5]);
    const faces: Record<Face, T.Object3D> = { ok: line(0.022, 0.07), radost: grin.build(), smutek: line(-0.034, 0.066) };
    for (const f of Object.values(faces)) { f.position.set(0, my, mz); g.add(f); }
    if (host) {
      const m = new Kit().add(ball(0.07), '#5d101c', 'soft', [0, 0, 0], [0, 0, 0], [1, 1, 0.4]).add(box(0.105, 0.026, 0.02, 0.008), '#ffffff', 'gloss', [0, 0.042, 0.018]).add(ball(0.036), '#e2606a', 'soft', [0, -0.036, 0.016], [0, 0, 0], [1, 0.6, 0.4]).build();
      m.position.set(0, my, mz + 0.012); g.add(m); this.mouth = m;
    }
    return faces;
  }

  face(f: Face) { for (const [k, o] of Object.entries(this.faces)) o.visible = k === f; for (const b of this.brows) { b.position.y = b.userData.y + (f === 'radost' ? 0.022 : f === 'smutek' ? 0.004 : 0); b.rotation.z = b.userData.s * (f === 'smutek' ? -0.38 : f === 'radost' ? 0.05 : 0.02); } }

  /** Moderátor otevírá pusu podle hlasitosti. */
  speak(open: number, mood: 'ok' | 'radost' | 'sok' | 'napeti') {
    const on = open > 0.07;
    this.face(mood === 'radost' ? 'radost' : mood === 'napeti' || mood === 'ok' ? 'ok' : 'smutek');
    if (this.mouth) { this.mouth.visible = on || mood === 'sok'; this.mouth.scale.set(1.05 - open * 0.25, 0.18 + open * 0.95 + (mood === 'sok' && !on ? 0.5 : 0), 1); if (this.mouth.visible) for (const o of Object.values(this.faces)) o.visible = false; }
    if (mood === 'sok') for (const b of this.brows) { b.position.y = b.userData.y + 0.04; b.rotation.z = 0; }
  }

  /** Šlehačka po zásazích dortem: nejdřív obličej, pak hruď a čelo. */
  cream(n: number) {
    if (n === this.creamed) return;
    this.creamed = n;
    this.splats.forEach((m) => m.removeFromParent()); this.splats = [];
    const at: [T.Group, V3, number][] = [[this.head, [-0.12, Y - 0.09, 0.27], 1], [this.torso, [0.08, 0.27, 0.25], 1.15], [this.head, [0.1, Y + 0.2, 0.25], 1]];
    for (const [to, p, k] of at.slice(0, n)) {
      const c = new Kit().add(ball(0.12 * k), '#fffaf2', 'gloss', [0, 0, 0], [0, 0, 0], [1.1, 0.9, 0.5]);
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + p[0]! * 9, r = (0.1 + (i % 3) * 0.028) * k; c.add(ball((0.05 + (i % 2) * 0.018) * k), i === 4 ? '#ff8fb4' : '#fffaf2', 'gloss', [Math.sin(a) * r, Math.cos(a) * r, 0.01], [0, 0, 0], [1, 1, 0.6]); }
      c.add(pill(0.026 * k, 0.09 * k), '#fffaf2', 'gloss', [0.03, -0.16 * k, 0.015]).add(ball(0.032), '#e0142f', 'gloss', [0.02, 0.03, 0.07]);
      const m = c.build(); m.position.set(...p); m.rotation.set(p[1] > Y ? -0.35 : 0, p[0] * 1.6, 0); to.add(m); this.splats.push(m);
    }
  }
  private creamed = 0;
  private splats: T.Object3D[] = [];

  act(p: Pose, t: number) {
    if (p !== this.pose) { this.pose = p; this.since = t; }
    this.face(p === 'win' || p === 'sly' ? 'radost' : p === 'lose' || p === 'shake' ? 'smutek' : 'ok');
  }

  /** Úhly: trup (x, z), hlava (x, y, z), pravá paže (x, z, loket), levá paže (x, z, loket), poskok, přikrčení. */
  private aim(t: number): number[] {
    const s = this.seed * 1.7, a = t - this.since, w = Math.sin;
    switch (this.pose) {
      case 'think': return [0.05, w(t * 1.3 + s) * 0.05, 0.02 + w(t * 0.9 + s) * 0.05, w(t * 0.7 + s) * 0.28, 0.14, -1.15, 0.42, -2.05, -0.55, 0.32, -1.25 + w(t * 9 + s) * 0.04, 0, 0];
      case 'press': return a < 0.17 ? [-0.12, 0, -0.1, 0, 0, -2.5, -0.15, -0.4, -0.5, 0.25, -1, 0.05, 0] : [0.2, 0, -0.12, 0, 0, -1.33, 0.5, -0.16, -0.5, 0.25, -1.1, 0, 0.03];
      case 'win': { const j = Math.abs(w(t * 6.2 + s)); return [-0.06, w(t * 3.1 + s) * 0.07, -0.14, w(t * 3 + s) * 0.18, 0, -2.75 + w(t * 12 + s) * 0.16, -0.34, -0.3, -2.75 - w(t * 12 + s) * 0.16, -0.34, -0.3, j * 0.17, 0.05 * (1 - j)]; }
      case 'lose': return [0.2 + w(t * 1.4 + s) * 0.03, 0.05, 0.2, w(t * 1.1 + s) * 0.16, 0.06, -0.12, 0.08, -0.15, -0.12, 0.08, -0.15, 0, 0.05];
      case 'shake': { const q = w(t * 46 + s) * 0.035; return [-0.04 + q, q, 0.12, q * 2, q, -2.85 + q, -0.06, -0.35, -2.85 - q, -0.06, -0.35, 0, 0.04]; }
      case 'sly': { const q = w(t * 13 + s) * 0.12; return [0.1, w(t * 1.8 + s) * 0.05, 0.1, w(t * 1.3 + s) * 0.3, 0.12, -0.78 + q, 0.38, -1.45, -0.78 - q, 0.38, -1.45, 0, 0]; }
      default: return [0.02, w(t * 0.9 + s) * 0.02, w(t * 1.1 + s) * 0.04, w(t * 0.53 + s) * 0.22, w(t * 0.7 + s) * 0.04, -0.55, 0.2, -1.05, -0.55, 0.2, -1.05, 0, 0];
    }
  }

  move(t: number, dt: number, own?: number[]) {
    const to = own ?? this.aim(t), k = 1 - Math.exp(-dt * (this.pose === 'press' ? 26 : 13));
    const n = (this.now = this.now ? this.now.map((v, i) => v + (to[i]! - v) * k) : [...to]);
    const breath = Math.sin(t * 1.9 + this.seed) * 0.008;
    this.torso.rotation.set(n[0]!, 0, n[1]!);
    this.torso.scale.set(1 + breath * 0.5, 1 + breath, 1 + breath);
    this.head.rotation.set(n[2]!, n[3]!, n[4]!);
    // Pravá ruka soutěžícího je z pohledu diváka vlevo.
    const [l, r] = this.arms;
    r!.up.rotation.set(n[5]!, 0, n[6]!); r!.low.rotation.x = n[7]!;
    l!.up.rotation.set(n[8]!, 0, -n[9]!); l!.low.rotation.x = n[10]!;
    this.body.position.y = n[11]!;
    this.body.scale.y = 1 - n[12]!;
    const b = (t + this.seed * 1.31) % 4.3;
    this.eyes.scale.y = b < 0.13 ? 0.08 : 1;
  }
}
const half = (r: number) => new T.SphereGeometry(r, 26, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);

/** Moderátor: dospělá postava, tmavý oblek, mikrofon u pusy. */
const HOST: Costume = person({ top: '#17304e', legs: '#142844', shoe: '#0a0d12', cloth: 'soft', brow: '#3b2415', eyeZ: 0.268,
  body: (k) => {
    k.add(plate([[-0.02, 0], [0.02, 0], [0.105, 0.36], [-0.105, 0.36]], 0.012), WHITE, 'cloth', [0, 0.235, 0.17], [-0.03, 0, 0]);
    k.add(plate([[-0.03, 0.03], [0, 0], [0.03, 0.03], [0.018, 0.25], [-0.018, 0.25]], 0.014), RED, 'soft', [0, 0.27, 0.185], [-0.03, 0, 0]).add(box(0.052, 0.045, 0.03, 0.012), RED, 'soft', [0, 0.54, 0.183]);
    for (const s of [1, -1]) k.add(plate([[0, 0], [0.1 * s, 0.17], [0.07 * s, 0.22], [0.13 * s, 0.25], [0.1 * s, 0.38], [0.055 * s, 0.38]].map(([x, y]) => [x!, y!] as [number, number]), 0.02), '#0c1c30', 'gloss', [0.012 * s, 0.215, 0.165], [-0.04, 0.16 * s, 0]);
    k.add(ball(0.014), '#c9d6df', 'metal', [0.012, 0.15, 0.177]).add(ball(0.014), '#c9d6df', 'metal', [0.012, 0.06, 0.177]).add(box(0.085, 0.03, 0.01, 0.004), WHITE, 'cloth', [0.155, 0.41, 0.156], [0, 0.4, 0.1]);
    k.add(cyl(0.245, 0.262, 0.13), '#17304e', 'soft', [0, -0.03, 0], [0, 0, 0], [1, 1, 0.74]);
  },
  head: (k) => {
    k.add(cap(0.345, 1.5), '#4a2e1b', 'soft', [0, Y + 0.055, -0.035], [-0.42, 0, 0], [1, 1.05, 1]).pair(pill(0.05, 0.12), '#4a2e1b', 'soft', [0.298, Y + 0.04, 0.0]);
    for (let i = 0; i < 6; i++) k.add(pill(0.075, 0.13), '#54351f', 'soft', [-0.19 + i * 0.075, Y + 0.31 + Math.sin(i * 0.8) * 0.02, 0.15 - Math.abs(i - 2.5) * 0.02], [0.95, 0, -0.5]);
    k.add(ball(0.2), SKIN, 'soft', [0, Y - 0.17, 0.05], [0, 0, 0], [0.98, 0.95, 0.95]);
    k.add(tube([[-0.33, Y + 0.01, 0.03], [-0.31, Y - 0.12, 0.15], [-0.18, Y - 0.2, 0.31]], 0.0095), INK, 'gloss').add(ball(0.03), INK, 'soft', [-0.165, Y - 0.203, 0.32]).add(cyl(0.05, 0.05, 0.03), INK, 'gloss', [-0.33, Y + 0.0, 0.0], [0, 0, Math.PI / 2]);
  } });
export { SURFACE, type V3 };
