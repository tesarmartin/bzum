// 3D studio: postaví soutěžící, moderátora a kulisy a podle scény přepíná kamery. Pravidla hry tu nejsou.
import * as T from 'three';
import type { GameState, Scene } from '../game/types.ts';
import { litSeats, poseOf } from '../ui/poses.ts';
import { Actor } from './cast.ts';
import { ball, box, cyl, Kit, plate, ring, tube } from './kit.ts';
import { setup, surroundings } from './light.ts';
import { Studio } from './set.ts';

const W = 1920, H = 1080, FOV = 30, TAN = Math.tan((FOV / 2) * (Math.PI / 180)), GAP = 1.0;
type Kind = 'quiz' | 'panel' | 'podium';
/** Záběr je zadaný v bodech obrazovky: kam padne střed pódia, jak velký je metr a jak vysoko je kamera. */
interface Shot { kind: Kind; x: number; y: number; s: number; high: number; host: { x: number; y: number; s: number; turn: number }; spots: { x: number; y: number; z: number }[] }
export interface Anchor { x: number; y: number; k: number }

export const quizLike = (c: Scene) => (c.k === 'question' && c.mode !== 'race') || c.k === 'buzzer' || c.k === 'bomb' || c.k === 'hunt' || c.k === 'dare';
const empty = (c: Scene) => c.k === 'lobby' || c.k === 'scores' || c.k === 'podium';

function shotFor(c: Scene, n: number): Shot {
  const row = (cols: number, count: number, y: number, z: number, shift = 0) => Array.from({ length: count }, (_, i) => { const x = (i - (cols - 1) / 2) * GAP + shift; return { x, y, z: z - x * x * 0.035 }; });
  if (quizLike(c)) {
    const two = n > 6, front = two ? Math.ceil(n / 2) : n, wide = Math.max(front, 2);
    const s = Math.min(two ? 168 : 282, 930 / ((wide + (two ? 0.5 : 0)) * GAP));
    const spots = two ? [...row(front, front, 0, 0.3, -0.25), ...row(front, n - front, 1.62, -1.1, 0.25)] : row(front, front, 0, 0);
    return { kind: 'quiz', x: 1082, y: two ? 985 : 975, s, high: two ? 3 : 2.2, host: { x: 1748, y: 1040, s: 290, turn: -0.32 }, spots };
  }
  if (c.k === 'podium') {
    const late = c.awardsShown > 0, s = late ? 168 : 235;
    return { kind: 'podium', x: late ? 800 : 1130, y: 985, s, high: 2.4, host: { x: 250, y: 1062, s: 345, turn: 0.3 }, spots: [] };
  }
  const s = Math.min(158, 1392 / (Math.max(n, 1) * GAP));
  return { kind: 'panel', x: 1184, y: 1046, s, high: 2.9, host: { x: 250, y: 1062, s: 345, turn: 0.3 }, spots: row(n, n, 0, 0) };
}

/** Pultík se jménem, body a bzučákem. */
class Desk {
  root = new T.Group();
  private ctx: CanvasRenderingContext2D;
  private tex: T.CanvasTexture;
  private dome: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  private was = '';
  press = 0;
  constructor() {
    const k = new Kit().add(cyl(0.2, 0.24, 0.05), '#22404d', 'metal', [0, 0.025, 0]).add(cyl(0.035, 0.045, 0.5), '#5e7d8a', 'metal', [0, 0.27, -0.02]).add(box(0.9, 0.42, 0.07, 0.035), '#1b3542', 'gloss', [0, 0.53, 0], [-0.16, 0, 0]).add(box(0.5, 0.05, 0.24, 0.02), '#2c4b59', 'gloss', [0, 0.755, -0.13]).add(cyl(0.12, 0.13, 0.035), '#0c1a21', 'gloss', [0, 0.79, -0.13]);
    k.build(this.root);
    const can = document.createElement('canvas'); can.width = 512; can.height = 224;
    this.ctx = can.getContext('2d')!;
    this.tex = new T.CanvasTexture(can); this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 4;
    const sign = new T.Mesh(new T.PlaneGeometry(0.85, 0.372), new T.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    sign.position.set(0, 0.537, 0.038); sign.rotation.x = -0.16; this.root.add(sign);
    this.dome = new T.Mesh(new T.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: '#e5202f', roughness: 0.2, emissive: '#ff2030', emissiveIntensity: 0.35 }));
    this.dome.position.set(0, 0.805, -0.13); this.dome.castShadow = true; this.root.add(this.dome);
  }
  draw(name: string, value: string, lit: boolean, bot: boolean, k1: string, k2: string) {
    const key = [name, value, lit, k1, fontsReady].join('|');
    if (key === this.was) return;
    this.was = key;
    const g = this.ctx, bg = g.createLinearGradient(0, 0, 0, 224);
    bg.addColorStop(0, lit ? '#ffffff' : '#17394a'); bg.addColorStop(1, lit ? '#dbe9ef' : '#071c27');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 224);
    g.fillStyle = lit ? '#ffc53d' : k1; g.fillRect(0, 0, 512, 12); g.fillStyle = k2; g.fillRect(0, 212, 512, 12);
    g.fillStyle = lit ? '#04141b' : '#ffffff'; g.textAlign = 'center';
    fit(g, (bot ? '⚙ ' : '') + name, 66, 750, 480); g.fillText((bot ? '⚙ ' : '') + name, 256, 88);
    fit(g, value, 96, 900, 480); g.fillText(value, 256, 184);
    this.tex.needsUpdate = true;
    this.dome.material.color.set(lit ? '#ffd21f' : '#e5202f'); this.dome.material.emissive.set(lit ? '#ffb400' : '#ff2030'); this.dome.material.emissiveIntensity = lit ? 1.5 : 0.35;
    this.press = lit ? 1 : 0;
  }
  tick(dt: number) { const y = this.dome.scale.y; this.dome.scale.y = y + ((this.press ? 0.5 : 1) - y) * (1 - Math.exp(-dt * 22)); }
  dispose() { this.tex.dispose(); }
}
let fontsReady = false;
function fit(g: CanvasRenderingContext2D, text: string, size: number, weight: number, max: number) {
  g.font = `${weight} ${size}px Archivo, "Segoe UI", Arial, sans-serif`;
  const w = g.measureText(text).width;
  if (w > max) g.font = `${weight} ${Math.floor((size * max) / w)}px Archivo, "Segoe UI", Arial, sans-serif`;
}

function makeBomb() {
  const root = new T.Group();
  const shell = new T.Mesh(ball(0.27, 32, 24), new T.MeshStandardMaterial({ color: '#141a20', roughness: 0.2, metalness: 0.3, emissive: '#ff2a10', emissiveIntensity: 0 }));
  shell.castShadow = true; root.add(shell);
  new Kit().add(cyl(0.085, 0.1, 0.09), '#3a4a4f', 'metal', [0, 0.28, 0]).add(tube([[0, 0.3, 0], [0.03, 0.42, 0], [0.14, 0.47, 0.02], [0.2, 0.42, 0.02]], 0.018), '#d9b77a', 'cloth').build(root);
  const spark = new T.Group(); spark.position.set(0.21, 0.42, 0.02);
  for (const [r, c] of [[0.05, '#ffffff'], [0.1, '#ffd21f']] as const) { const m = new T.Mesh(plate(Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, q = i % 2 ? r * 0.42 : r; return [Math.sin(a) * q, Math.cos(a) * q] as [number, number]; }), 0.004), new T.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: r > 0.06 ? 0.85 : 1 })); m.position.z = r > 0.06 ? 0 : 0.02; spark.add(m); }
  root.add(spark); root.visible = false;
  return { root, shell, spark };
}

export class World {
  private r: T.WebGLRenderer;
  private scene = new T.Scene();
  private cam = new T.PerspectiveCamera(FOV, W / H, 0.5, 60);
  private studio = new Studio();
  private host = new Actor('host', 3);
  private hostBase = new T.Group();
  private cast = new Map<number, { actor: Actor; kind: number; desk: Desk; root: T.Group; step: T.Object3D }>();
  private bomb = makeBomb();
  private blast: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private steps: { root: T.Group; up: number; name: (n: string) => void }[] = [];
  private shot: Shot | null = null;
  private shotKey = '';
  private cutAt = -9;
  private state: GameState | null = null;
  private raf = 0; private last = 0; private t = 0;
  private quality = 0; private slow: number[] = [];
  private css: [number, number] = [W, H];
  private boomed = false;
  calm = false;
  /** Uživatel si 3D sám zapnul, takže se samo nevypne. */
  forced = false;
  level: () => number = () => 0;
  colors: () => [string, string] = () => ['#14c8dc', '#0a4a78'];
  onAnchors: (a: Record<number, Anchor>) => void = () => {};
  onSlow: () => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    setup(this.r);
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.scene.background = new T.Color('#02080c');
    this.scene.environment = surroundings(this.r); this.scene.environmentIntensity = 0.45;
    this.scene.add(this.studio.root, this.host.root, this.hostBase, this.bomb.root);
    this.hostBase.add(new Kit().add(cyl(0.62, 0.68, 0.16, 48), '#0e222d', 'gloss', [0, -0.08, 0]).build());
    const lip = new T.Mesh(ring(0.63, 0.014), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); lip.rotation.x = Math.PI / 2; this.hostBase.add(lip);
    this.blast = new T.Mesh(ball(1, 30, 20), new T.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    this.scene.add(this.blast);
    // stupně vítězů: 1., 2., 3.
    ([[0, 1.5, '#f2b21c'], [-1.36, 1.02, '#b9c7ce'], [1.36, 0.7, '#c47a3f']] as const).forEach(([x, h, c], i) => {
      const root = new T.Group(); root.position.set(x, 0, i ? -0.12 : 0);
      new Kit().add(box(1.3, h, 1.1, 0.05), c, i === 2 ? 'gloss' : 'metal', [0, h / 2, 0]).add(box(1.34, 0.05, 1.14, 0.02), '#ffffff', 'gloss', [0, h, 0]).build(root);
      const can = document.createElement('canvas'); can.width = 512; can.height = 300; const g = can.getContext('2d')!;
      const tex = new T.CanvasTexture(can); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
      const no = new T.Mesh(new T.PlaneGeometry(1.2, 0.703), new T.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); no.position.set(0, h - 0.4, 0.556); root.add(no);
      let was = '';
      const name = (n: string) => { const key = n + fontsReady; if (key === was) return; was = key; g.clearRect(0, 0, 512, 300); g.textAlign = 'center'; if (n) { g.fillStyle = '#ffffff'; g.fillRect(16, 8, 480, 92); } g.fillStyle = '#10181c'; fit(g, n, 66, 800, 450); g.fillText(n, 256, 78); fit(g, String(i + 1), 190, 900, 300); g.fillText(String(i + 1), 256, 262); tex.needsUpdate = true; };
      root.visible = false; this.scene.add(root); this.steps.push({ root, up: h, name });
    });
    void document.fonts?.load('900 90px Archivo', 'Ž8').then(() => { fontsReady = true; if (this.state) this.update(this.state); });
    const [a, b] = this.colors(); this.studio.colors(a, b, true);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  size(w: number, h: number) { this.css = [w, h]; this.applySize(); }
  private applySize() {
    const q = [1, 0.75, 0.6, 0.48][this.quality]!, w = Math.max(320, Math.min(W, this.css[0] * Math.min(2, window.devicePixelRatio || 1)) * q);
    this.r.setPixelRatio(1); this.r.setSize(Math.round(w), Math.round((w * H) / W), false);
  }

  update(s: GameState) {
    this.state = s;
    const c = s.scene, [k1, k2] = this.colors();
    this.studio.colors(k1, k2);
    const lit = litSeats(c), race = c.k === 'question' && c.mode === 'race';
    // Kdo je na scéně
    for (const [seat, x] of this.cast) { const p = s.players.find((q) => q.seat === seat); if (!p || p.avatar !== x.kind) { this.scene.remove(x.root); x.desk.dispose(); this.cast.delete(seat); this.shotKey = ''; } }
    for (const p of s.players) {
      let x = this.cast.get(p.seat);
      if (!x) {
        const root = new T.Group(), actor = new Actor(p.avatar, p.seat), desk = new Desk(), step = new Kit().add(box(0.995, 1.64, 1.3, 0.02), '#0f2833', 'gloss', [0, -0.82, 0.25]).add(box(0.995, 0.035, 0.02, 0.008), '#ffffff', 'glow', [0, -0.03, 0.905]).build();
        desk.root.position.z = 0.64; root.add(actor.root, desk.root, step); this.scene.add(root);
        this.cast.set(p.seat, (x = { actor, kind: p.avatar, desk, root, step })); this.shotKey = '';
      }
      x.actor.act(!p.connected ? 'idle' : c.k === 'podium' ? 'win' : race ? (c.reveal ? ((c.reveal.out[p.seat]?.delta ?? 0) > 0 ? 'win' : 'lose') : c.answered.includes(p.seat) ? 'press' : 'think') : poseOf(c, p.seat), this.t);
      x.actor.cream(s.marks?.kind === 'pie' ? Math.min(3, s.marks.n[p.seat] ?? 0) : 0);
      x.desk.draw(p.name, p.connected ? (race ? `${p.pos} m` : p.score.toLocaleString('cs-CZ')) : 'odpojen', lit.has(p.seat), p.pid.startsWith('#'), k1, k2);
    }
    this.cut(c, s);
    // Bomba
    const on = c.k === 'bomb';
    this.bomb.root.visible = on && c.phase !== 'boom';
    if (on && c.phase === 'boom' && !this.boomed) { this.blast.position.copy(this.bomb.root.position); this.blast.scale.setScalar(0.2); this.blast.material.opacity = 1; this.studio.flash(1.6); }
    this.boomed = on && c.phase === 'boom';
    if ((c.k === 'question' && c.reveal) || ((c.k === 'buzzer' || c.k === 'hunt') && c.phase === 'right')) { if (!this.shone) this.studio.flash(0.9); this.shone = true; } else this.shone = false;
  }
  private shone = false;

  private cut(c: Scene, s: GameState) {
    const n = s.players.length, stage = c.k === 'podium' ? `p${c.awardsShown > 0}` : '';
    const shot = shotFor(c, n), key = `${shot.kind}${n}${stage}${empty(c)}`;
    if (key !== this.shotKey) {
      if (this.shot?.kind !== shot.kind) this.cutAt = this.t;
      this.shotKey = key; this.shot = shot;
      const h = this.place(shot.host.x, shot.host.y, shot.host.s, shot);
      this.host.root.position.copy(h); this.host.root.rotation.y = shot.host.turn; this.hostBase.position.copy(h);
      const at: Record<number, Anchor> = {};
      s.players.forEach((p, i) => {
        const x = this.cast.get(p.seat)!, spot = shot.spots[i];
        x.root.visible = !!spot && !empty(c); x.desk.root.visible = true; x.step.visible = !!spot && spot.y > 0.1;
        if (!spot) return;
        x.root.position.set(spot.x, spot.y, spot.z); x.root.rotation.y = -spot.x * (shot.kind === 'quiz' ? 0.07 : 0.03); x.root.scale.setScalar(1);
        const D = H / (2 * TAN * shot.s), sz = (shot.s * D) / (D - spot.z);
        at[p.seat] = { x: shot.x + spot.x * sz, y: this.pixelY(shot, spot.y + 2.02, spot.z), k: shot.s / 168 };
      });
      this.steps.forEach((x) => { x.root.visible = false; });
      this.onAnchors(at);
    }
    if (c.k !== 'podium') { this.steps.forEach((x) => { x.root.visible = false; }); return; }
    const all = Math.min(3, c.order.length);
    this.steps.forEach((x, i) => { x.root.visible = i < all; });
    c.order.slice(0, all).forEach((seat, i) => {
      const x = this.cast.get(seat); if (!x) return;
      const on = all - 1 - i < c.shown, b = this.steps[i]!;
      b.name(on ? s.players.find((p) => p.seat === seat)?.name ?? '' : '');
      if (on && !x.root.visible) this.studio.flash(1.2);
      x.root.visible = on; x.desk.root.visible = false; x.step.visible = false;
      x.root.position.set(b.root.position.x, b.up + 0.02, b.root.position.z); x.root.rotation.y = 0;
    });
  }
  private pixelY(shot: Shot, y: number, z: number) { const D = H / (2 * TAN * shot.s), sz = (shot.s * D) / (D - z); return H / 2 - (y - shot.high) * sz + (shot.y - H / 2 - shot.high * shot.s); }
  /** Bod v prostoru, který se ukáže přesně tady a takhle velký. */
  private place(px: number, py: number, sz: number, shot: Shot): T.Vector3 {
    const D = H / (2 * TAN * shot.s);
    return new T.Vector3((px - shot.x) / sz, shot.high - (py - H / 2 - (shot.y - H / 2 - shot.high * shot.s)) / sz, D * (1 - shot.s / sz));
  }
  private look() {
    const shot = this.shot!;
    // Kamera se pomalu houpe do stran; pódium přitom na obrazovce stojí a pozadí se posouvá, což dává hloubku.
    const a = Math.min(1, (this.t - this.cutAt) / 1.1), ease = 1 - (1 - a) ** 3, zoom = 0.86 + 0.14 * ease, s = shot.s * zoom;
    const cx = this.calm ? 0 : Math.sin(this.t * 0.21) * 0.34 + (1 - ease) * 2.4, high = shot.high + (this.calm ? 0 : Math.sin(this.t * 0.17 + 1) * 0.14);
    this.cam.position.set(cx, high, H / (2 * TAN * s));
    this.cam.setViewOffset(W, H, -(shot.x - W / 2 + cx * s), -(shot.y - H / 2 - high * s), W, H);
  }

  private moveHost(dt: number) {
    const s = this.state!, talk = s.say.talking, m = s.say.mood, t = this.t, w = Math.sin;
    this.open += (this.level() - this.open) * (1 - Math.exp(-dt * 30));
    this.host.speak(talk ? this.open : 0, m);
    const g = talk ? 1 : 0, wave = m === 'radost' ? 1 : 0, shock = m === 'sok' ? 1 : 0;
    // pravá ruka drží kartičky, levá mluví
    this.host.move(t, dt, [0.02 + (m === 'napeti' ? 0.12 : 0) - shock * 0.1, w(t * 0.8) * 0.02, -0.02 + w(t * 2.1) * 0.04 * g + shock * -0.06, w(t * 0.7) * 0.16 + w(t * 1.9) * 0.07 * g, w(t * 1.3) * 0.05 * g,
      -0.35 + w(t * 1.7) * 0.05 * g, 0.12, -1.5, -0.28 - g * (0.5 + w(t * 2.6) * 0.28) - wave * 1.2, 0.2 + g * (0.22 + w(t * 1.9) * 0.16) + shock * 0.4, -0.5 - g * (0.7 + w(t * 3.1) * 0.4) + wave * 0.5, 0, 0]);
  }
  private open = 0;

  private loop(now: number) {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.state || !this.shot) return;
    const ms = this.last ? now - this.last : 16; this.last = now;
    const dt = Math.min(0.1, ms / 1000); this.t += dt;
    this.watch(ms);
    const c = this.state.scene;
    this.studio.tick(this.t, dt, ['lobby', 'intro', 'podium'].includes(c.k), this.calm);
    for (const x of this.cast.values()) if (x.root.visible) { x.actor.move(this.t, dt); x.desk.tick(dt); }
    this.moveHost(dt);
    if (c.k === 'bomb' && c.phase !== 'boom') {
      const h = this.cast.get(c.holder)?.root.position;
      if (h) {
        const b = this.bomb.root.position, to = new T.Vector3(h.x, h.y + 1.07, h.z + 0.54), d = Math.abs(to.x - b.x);
        b.lerp(to, 1 - Math.exp(-dt * 7)); this.bomb.root.position.y += Math.min(0.12, d * 0.2);
        const beat = 0.5 + 0.5 * Math.sin(this.t * (4 + c.heat * 16));
        this.bomb.shell.material.emissiveIntensity = c.heat * (0.35 + beat * 0.9); this.bomb.root.scale.setScalar(1 + beat * 0.06 + c.heat * 0.1);
        this.bomb.spark.rotation.z = this.t * 9; this.bomb.spark.scale.setScalar(0.8 + 0.5 * Math.abs(Math.sin(this.t * 31)));
      }
    }
    if (this.blast.material.opacity > 0.01) { this.blast.scale.multiplyScalar(1 + dt * 7); this.blast.material.opacity *= Math.exp(-dt * 3.4); this.blast.visible = true; } else this.blast.visible = false;
    this.look();
    this.r.render(this.scene, this.cam);
  }

  /** Když to televize nestíhá, ubere se nejdřív rozlišení, pak stíny, a teprve potom se přejde na kreslené studio. */
  private watch(ms: number) {
    if (ms > 1500 || document.visibilityState !== 'visible') { this.slow = []; return; }
    this.slow.push(ms);
    if (this.slow.length < 45) return;
    const avg = [...this.slow].sort((a, b) => a - b)[22]!; this.slow = [];
    if (avg <= 30) return;
    if (this.quality < 3) { this.quality++; this.applySize(); if (this.quality === 2) { this.studio.key.castShadow = false; } }
    else if (avg > 66 && !this.forced) this.onSlow();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); });
    this.r.dispose(); this.r.forceContextLoss();
  }
}
