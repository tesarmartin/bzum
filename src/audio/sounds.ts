// Zvuky studia, bzučáky a hudba. Všechno se skládá za běhu přes Web Audio API, takže není co stahovat.
import { audio } from './ctx.ts';
import { CROWD, RATE } from './crowd.ts';
import type { Sounds } from '../game/engine.ts';

type Wave = OscillatorType;
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

function tone(f: number, at: number, len: number, o: { wave?: Wave; vol?: number; to?: number; out?: AudioNode; cut?: number; vib?: [number, number] } = {}) {
  const { ctx, master } = audio();
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = o.wave ?? 'triangle';
  osc.frequency.setValueAtTime(f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + len);
  if (o.vib) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1];
    l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + len);
  }
  const vol = o.vol ?? 0.25;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.setValueAtTime(vol, t + len * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  let n: AudioNode = osc;
  if (o.cut) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.cut; osc.connect(f2); n = f2; }
  n.connect(g); g.connect(o.out ?? master);
  osc.start(t); osc.stop(t + len + 0.02);
}

let noiseBuf: AudioBuffer | null = null;
function noise(at: number, len: number, o: { type?: BiquadFilterType; f?: number; to?: number; q?: number; vol?: number; out?: AudioNode } = {}) {
  const { ctx, master } = audio();
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; src.loop = true;
  fl.type = o.type ?? 'bandpass'; fl.Q.value = o.q ?? 0.8;
  fl.frequency.setValueAtTime(o.f ?? 1000, t);
  if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.3, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(fl); fl.connect(g); g.connect(o.out ?? master);
  src.start(t, Math.random()); src.stop(t + len + 0.02);
}

const chord = (notes: number[], at: number, len: number, wave: Wave = 'sawtooth', vol = 0.1, cut = 2600) => notes.forEach((n) => tone(mtof(n), at, len, { wave, vol, cut }));

const PLAY: Record<string, () => void> = {
  pop: () => tone(520, 0, 0.09, { to: 880, vol: 0.18 }),
  join: () => [67, 72, 76].forEach((n, i) => tone(mtof(n), i * 0.07, 0.16, { vol: 0.2 })),
  whoosh: () => noise(0, 0.35, { f: 400, to: 3800, vol: 0.25 }),
  reveal: () => { noise(0, 0.25, { f: 2000, to: 7000, vol: 0.12 }); chord([60, 64, 67, 72], 0.08, 0.5, 'triangle', 0.14); },
  right: () => { chord([72, 76], 0, 0.14, 'triangle', 0.22); chord([76, 79, 84], 0.13, 0.42, 'triangle', 0.2); },
  wrong: () => { tone(196, 0, 0.28, { wave: 'sawtooth', cut: 900, vol: 0.25 }); tone(147, 0.24, 0.55, { wave: 'sawtooth', cut: 700, vol: 0.28, to: 128 }); },
  gong: () => [220, 331, 467, 611].forEach((f, i) => tone(f, 0, 1.6 - i * 0.25, { wave: 'sine', vol: 0.2 / (i + 1) })),
  fanfare: () => {
    const m: [number, number, number][] = [[67, 0, 0.12], [67, 0.14, 0.12], [67, 0.28, 0.12], [72, 0.42, 0.3], [71, 0.76, 0.12], [72, 0.9, 0.7]];
    m.forEach(([n, t, l]) => chord([n, n - 5, n - 12], t, l, 'sawtooth', 0.1, 3200));
    noise(0.9, 0.9, { type: 'highpass', f: 6000, vol: 0.12 });
  },
  /** Hodiny v posledních vteřinách. */
  clock: () => { noise(0, 0.03, { f: 2600, q: 4, vol: 0.5 }); tone(1250, 0, 0.05, { wave: 'square', cut: 3000, vol: 0.1 }); },
  /** Pokladna u sázek a lupu. */
  cash: () => { noise(0, 0.05, { f: 3200, q: 2, vol: 0.4 }); noise(0.09, 0.05, { f: 2400, q: 2, vol: 0.4 }); [2093, 2637, 4186].forEach((f, i) => tone(f, 0.17, 0.75 - i * 0.15, { wave: 'sine', vol: 0.16 / (i + 1) })); },
  /** Dort v obličeji. */
  splat: () => { noise(0, 0.12, { type: 'lowpass', f: 2600, to: 300, vol: 0.8 }); noise(0.06, 0.35, { type: 'lowpass', f: 900, to: 150, vol: 0.45 }); tone(190, 0, 0.16, { wave: 'sine', to: 70, vol: 0.5 }); [0.2, 0.31, 0.45].forEach((t) => tone(500 + Math.random() * 300, t, 0.05, { wave: 'sine', to: 220, vol: 0.14 })); },
  bubble: () => { for (let i = 0; i < 9; i++) { const f = 260 + Math.random() * 420; tone(f, i * 0.075 + Math.random() * 0.04, 0.07, { wave: 'sine', to: f * 1.9, vol: 0.2 }); } },
  /** Píšťala konvice. */
  kettle: () => { noise(0, 1.5, { f: 3000, q: 6, vol: 0.2 }); tone(1500, 0, 1.6, { wave: 'sine', to: 2500, vol: 0.13, vib: [9, 30] }); },
  /** Cvrčci, když nikdo nic neví. */
  crickets: () => { for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) tone(4300 + (k % 2) * 240, k * 0.55 + i * 0.045, 0.03, { wave: 'sine', vol: 0.11 }); },
  /** Smutný pozoun. */
  trombone: () => [[58, 0, 0.32], [57, 0.36, 0.32], [56, 0.72, 0.32], [55, 1.08, 1.1]].forEach(([n, t, l], i) => tone(mtof(n!), t!, l!, { wave: 'sawtooth', cut: 950, vol: 0.3, vib: i === 3 ? [5.5, 7] : undefined })),
  /** Napětí před vyhlášením. */
  riser: () => { noise(0, 1.5, { f: 300, to: 5200, q: 1.5, vol: 0.2 }); tone(110, 0, 1.5, { wave: 'sawtooth', to: 440, cut: 1600, vol: 0.14 }); },
  drum: () => { for (let i = 0; i < 24; i++) noise(i * 0.045, 0.06, { f: 260, q: 0.6, vol: 0.1 + i * 0.009 }); },
  boom: () => { noise(0, 1.6, { type: 'lowpass', f: 2400, to: 60, vol: 1 }); tone(120, 0, 1.1, { wave: 'sine', to: 28, vol: 0.9 }); noise(0.05, 0.5, { type: 'highpass', f: 3000, vol: 0.25 }); },
  run: () => { for (let i = 0; i < 9; i++) noise(i * 0.09, 0.05, { type: 'lowpass', f: 500, vol: 0.28 }); },
  led: () => [2200, 2900, 3700, 4500].forEach((f, i) => tone(f, i * 0.06, 0.4, { wave: 'sine', vol: 0.09 })),
  barva: () => { noise(0, 0.22, { type: 'lowpass', f: 1500, to: 200, vol: 0.6 }); tone(300, 0.05, 0.2, { to: 90, vol: 0.3 }); },
  zrcadlo: () => [84, 79, 76, 72, 76, 79, 84].forEach((n, i) => tone(mtof(n), i * 0.06, 0.15, { wave: 'sine', vol: 0.15 })),
  tma: () => tone(400, 0, 0.9, { wave: 'sawtooth', to: 30, cut: 1200, vol: 0.3 }),
};

/** Pořadí odpovídá BUZZERS v types.ts. */
const BUZZ: (() => void)[] = [
  () => [0, 0.2].forEach((t) => { tone(392, t, 0.16, { wave: 'square', cut: 1800, vol: 0.16 }); tone(494, t, 0.16, { wave: 'square', cut: 1800, vol: 0.16 }); }),
  () => [67, 72, 76, 79].forEach((n, i) => tone(mtof(n), i * 0.08, i === 3 ? 0.35 : 0.09, { wave: 'sawtooth', cut: 3000, vol: 0.16 })),
  () => tone(430, 0, 0.65, { wave: 'sawtooth', cut: 1500, vol: 0.32, to: 360, vib: [17, 45] }),
  () => { tone(2400, 0, 0.22, { wave: 'square', to: 180, vol: 0.13 }); tone(2000, 0.12, 0.22, { wave: 'square', to: 150, vol: 0.13 }); },
  () => [0, 0.17].forEach((t) => tone(330, t, 0.13, { wave: 'sawtooth', to: 210, cut: 1100, vol: 0.38 })),
  () => [1568, 3136, 4180].forEach((f, i) => tone(f, 0, 0.7 - i * 0.18, { wave: 'sine', vol: 0.2 / (i + 1) })),
  () => tone(700, 0, 0.6, { wave: 'triangle', vol: 0.25, vib: [5, 260] }),
  () => tone(180, 0, 0.5, { wave: 'triangle', to: 620, vol: 0.32, vib: [24, 70] }),
];
export const playBuzz = (i: number) => (BUZZ[i] ?? BUZZ[0]!)();

// ---------- hudba: malý krokový sekvencer ----------
const TRACKS = {
  lobby: { bpm: 112, bass: [36, 0, 43, 0, 36, 0, 43, 45, 41, 0, 48, 0, 43, 0, 47, 43], lead: [0, 0, 64, 0, 67, 0, 0, 69, 0, 0, 72, 0, 71, 0, 67, 0], hat: 2 },
  think: { bpm: 96, bass: [33, 0, 0, 33, 0, 0, 36, 0, 33, 0, 0, 33, 0, 0, 32, 0], lead: [57, 0, 60, 0, 64, 0, 60, 0, 57, 0, 60, 0, 63, 0, 60, 0], hat: 4 },
  race: { bpm: 148, bass: [38, 38, 0, 38, 38, 0, 41, 0, 38, 38, 0, 38, 43, 0, 41, 0], lead: [62, 0, 65, 0, 69, 0, 65, 0, 62, 0, 65, 0, 70, 0, 69, 0], hat: 1 },
};
let loop: ReturnType<typeof setInterval> | null = null;
let current: string | null = null;
/** Reproduktor telefonu hluboké tóny nezahraje, proto tam hudba hraje o dvě oktávy výš a melodie hlasitěji. */
const small = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
function setMusic(kind: keyof typeof TRACKS | null) {
  if (kind === current) return;
  current = kind;
  if (loop) { clearInterval(loop); loop = null; }
  if (!kind) return;
  const { ctx, music } = audio();
  const tr = TRACKS[kind], step = 60 / tr.bpm / 2;
  let i = 0, next = ctx.currentTime + 0.1;
  loop = setInterval(() => {
    if (next < ctx.currentTime - 1) next = ctx.currentTime; // stránka byla na pozadí
    while (next < ctx.currentTime + 0.25) {
      const at = Math.max(0, next - ctx.currentTime), k = i % 16;
      const b = tr.bass[k]!, l = tr.lead[k]!;
      if (b) tone(mtof(small ? b + 24 : b), at, step * 0.9, { wave: 'sawtooth', cut: small ? 1400 : 420, vol: small ? 0.2 : 0.32, out: music });
      if (l) tone(mtof(l), at, step * 0.7, { wave: 'square', cut: 1500, vol: small ? 0.13 : 0.06, out: music });
      if (k % tr.hat === 0) noise(at, 0.04, { type: 'highpass', f: 7000, vol: 0.07, out: music });
      if (k % 8 === 4 && kind !== 'think') noise(at, 0.12, { f: 1800, vol: 0.14, out: music });
      next += step; i++;
    }
  }, 60);
}

// ---------- publikum ----------
const crowds = new Map<string, AudioBuffer[]>();
/** Spočítá jednu verzi ohlasu. Trvá to až půl vteřiny, proto se to dělá předem v lobby. */
function render(name: string) {
  const [l, r] = CROWD[name]!(), b = audio().ctx.createBuffer(2, l.length, RATE);
  b.getChannelData(0).set(l); b.getChannelData(1).set(r);
  crowds.set(name, [...(crowds.get(name) ?? []), b]);
}
function crowdBuffer(name: string): AudioBuffer {
  if (!crowds.has(name)) render(name);
  const list = crowds.get(name)!;
  return list[Math.floor(Math.random() * list.length)]!;
}
/** Připraví publikum po kouscích, ať se hra při prvním potlesku nezadrhne. Na počítači od každého ohlasu dvě verze. */
let warming = false;
export function warmCrowd() {
  if (warming) return;
  warming = true;
  const names = Object.keys(CROWD), todo = small ? names : [...names, ...names];
  const next = () => { const k = todo.shift(); if (!k) return; render(k); setTimeout(next, 150); };
  setTimeout(next, 600);
}
function playCrowd(name: string) {
  const { ctx, crowd } = audio(), s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = crowdBuffer(name); s.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = 0.85 + Math.random() * 0.3;
  s.connect(g); g.connect(crowd); s.start();
}

/** Ukázky do nastavení. */
export const SAMPLES: [string, string][] = [['clap', 'Potlesk'], ['cheer', 'Jásot'], ['laugh', 'Smích'], ['aww', 'Zklamání'], ['ooh', 'Údiv'], ['gasp', 'Leknutí'], ['crickets', 'Cvrčci'], ['trombone', 'Pozoun'], ['cash', 'Pokladna'], ['splat', 'Dort'], ['bubble', 'Bublání'], ['kettle', 'Konvice']];

export const sounds: Sounds = {
  play: (n) => { if (n in CROWD) playCrowd(n); else PLAY[n]?.(); },
  buzz: playBuzz,
  tick: (heat) => tone(900 + heat * 700, 0, 0.05, { wave: 'square', vol: 0.12 + heat * 0.12 }),
  music: setMusic,
};
