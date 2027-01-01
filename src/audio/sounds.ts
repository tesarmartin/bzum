// Zvuky studia a bzučáky se skládají za běhu, hudba a publikum jsou nahrávky.
import { audio } from './ctx.ts';
import type { Sounds } from '../game/engine.ts';

type Wave = OscillatorType;
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

function tone(f: number, at: number, len: number, o: { wave?: Wave; vol?: number; to?: number; out?: AudioNode; cut?: number; vib?: [number, number] } = {}) {
  const { ctx, fx: master } = audio();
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
  const { ctx, fx: master } = audio();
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

/** Víření končí ranou přesně za tolik sekund; stejně dlouho čeká hra v engine.ts (T.drum a T.drumBig). */
const DRUM = [1.4, 3];
const drums: (AudioBuffer | undefined)[] = [];
function playDrum(k: 0 | 1) {
  const b = drums[k], { ctx, fx: master } = audio();
  if (b) { const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 0.9; s.buffer = b; s.connect(g); g.connect(master); s.start(); return; }
  warmCrowd();
  const len = DRUM[k]!, n = Math.round(len * 24);
  for (let i = 0; i < n; i++) { const at = (i / n) * len + Math.random() * 0.006, v = 0.08 + 0.3 * (i / n) ** 2; noise(at, 0.07, { type: 'highpass', f: 1800, vol: v }); tone(190, at, 0.05, { wave: 'triangle', to: 150, vol: v * 0.7 }); }
  noise(len, 0.3, { type: 'highpass', f: 1200, vol: 0.6 }); tone(110, len, 0.4, { wave: 'sine', to: 48, vol: 0.8 });
}

const PLAY: Record<string, () => void> = {
  kolo: () => PLAY.fanfare!(),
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
  /** Potvrzená sázka: jen tiché cinknutí, zazní za každého hráče zvlášť. */
  sazka: () => { noise(0, 0.04, { f: 1800, q: 2, vol: 0.06 }); tone(1047, 0.03, 0.22, { wave: 'sine', vol: 0.05 }); },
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
  /** Víření na bubínek a rána na konci. Hraje se nahrávka, tohle je jen náhrada, než se stáhne. */
  drum: () => playDrum(0),
  drumBig: () => playDrum(1),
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

// ---------- hudba: skutečné nahrávky, HoliznaCC0 (licence CC0), viz public/hudba/LICENCE.md ----------
/** Délka smyčky v sekundách. Soubor má na obou koncích 0,2 s přesah, takže smyčka navazuje i s kodérovou mezerou. */
/** Reproduktor telefonu hluboké tóny nezahraje, proto tam hudba hraje o dvě oktávy výš a melodie hlasitěji. */
const small = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
const TRACKS: Record<'lobby' | 'think' | 'race' | 'napeti' | 'legrace' | 'kasino', [file: string, loop: number][]> = {
  lobby: [['lobby-2', 59.38143], ['lobby-1', 56.0], ['lobby-3', 73.5849]],
  think: [['think-1', 56.0], ['think-5', 74.66667], ['think-2', 77.57576], ['think-4', 62.60871]],
  napeti: [['napeti-1', 60.0], ['napeti-2', 63.99939]],
  legrace: [['legrace-1', 59.07692], ['legrace-2', 68.57143]],
  kasino: [['kasino-1', 74.66667], ['kasino-2', 56.0]],
  race: [['race-1', 66.46154], ['race-2', 74.32259], ['race-3', 73.84615]],
};
type Kind = keyof typeof TRACKS;
let current: Kind | null = null;
let playing: { src: AudioBufferSourceNode; gain: GainNode; file: string } | null = null;
const loaded = new Map<string, Promise<AudioBuffer | null>>();
const turn = Object.fromEntries(Object.keys(TRACKS).map((k) => [k, Math.floor(Math.random() * 12)])) as Record<Kind, number>;
function track(file: string) {
  let b = loaded.get(file);
  if (!b) {
    // Rozbalená skladba zabírá desítky megabajtů, proto se drží jen poslední dvě.
    while (loaded.size > (small ? 0 : 1)) loaded.delete(loaded.keys().next().value!);
    b = fetch(`${import.meta.env.BASE_URL}hudba/${file}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((d) => new Promise<AudioBuffer | null>((ok) => { void audio().ctx.decodeAudioData(d, ok, () => ok(null)); })).catch(() => { loaded.delete(file); return null; });
    loaded.set(file, b);
  }
  return b;
}
const under = (k: Kind) => k !== 'lobby' && k !== 'race';
/** Poslední vteřiny: hudba zrychlí a trochu stoupne. Když odpočet skončí, vrátí se. */
let calm: ReturnType<typeof setTimeout> | undefined;
function hurry() {
  clearTimeout(calm);
  const now = playing;
  if (!now) return;
  now.src.playbackRate.setTargetAtTime(1.07, audio().ctx.currentTime, 0.25);
  calm = setTimeout(() => now.src.playbackRate.setTargetAtTime(1, audio().ctx.currentTime, 0.2), 1400);
}
function fadeOut(len: number) {
  if (!playing) return;
  const { src, gain } = playing, t = audio().ctx.currentTime;
  gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0.0001, t + len); src.stop(t + len + 0.05);
  playing = null;
}
let hush: ReturnType<typeof setTimeout> | undefined;
/** Mezi otázkami hudba jen ztichne. Když do pár vteřin přijde další, pokračuje, místo aby pokaždé začínala znovu. */
function setMusic(kind: Kind | null) {
  clearTimeout(hush);
  if (!kind) {
    if (!current) return;
    if (playing) playing.gain.gain.setTargetAtTime(0.28, audio().ctx.currentTime, 0.3);
    hush = setTimeout(() => { current = null; fadeOut(1.6); }, 7000);
    return;
  }
  if (!TRACKS[kind]) kind = 'think'; // mobil s jinou verzí než televize
  if (kind === current && playing) { playing.gain.gain.cancelScheduledValues(0); playing.gain.gain.setTargetAtTime(under(kind) ? 0.8 : 1, audio().ctx.currentTime, 0.3); return; }
  current = kind;
  fadeOut(0.7);
  void start(kind);
}
/** Odchod ze hry: hudba skončí hned, na úvodní stránce je ticho. */
export function stopMusic() { clearTimeout(hush); current = null; fadeOut(0.25); }
async function start(kind: Kind) {
  const list = TRACKS[kind], [file, len] = list[turn[kind] % list.length]!;
  const buf = await track(file);
  if (!buf || current !== kind || playing) return;
  const { ctx, music } = audio(), src = ctx.createBufferSource(), gain = ctx.createGain(), t = ctx.currentTime;
  src.buffer = buf; src.loop = true; src.loopStart = 0.1; src.loopEnd = 0.1 + len;
  gain.gain.setValueAtTime(0.0001, t); gain.gain.linearRampToValueAtTime(under(kind) ? 0.8 : 1, t + 0.6);
  // Napříč hrou se skladby střídají a další kolo naváže jinde než na začátku.
  src.connect(gain); gain.connect(music); src.start(t, 0.1 + (under(kind) ? Math.floor(Math.random() * 4) * (len / 4) : 0));
  playing = { src, gain, file };
  if (!under(kind) || Math.random() < 0.5) turn[kind]++;
}
/** Přepne na další skladbu ve stejné náladě. */
export function nextTrack() { if (!current) return; const k = current; turn[k]++; fadeOut(0.4); setTimeout(() => { if (current === k && !playing) void start(k); }, 60); }

// ---------- publikum ----------
const CROWD = ['applause', 'aww', 'cheer', 'clap', 'gasp', 'laugh', 'ooh'];
const crowds = new Map<string, AudioBuffer[]>();
/** Stáhne publikum po kouscích, ať se první potlesk nezpozdí. Nahrávky jsou připravené předem, televize nic nepočítá. */
let warming = false;
export function warmCrowd() {
  if (warming) return;
  warming = true;
  const todo: (readonly [string, number])[] = [...[1, 2].flatMap((v) => (small && v > 1 ? [] : CROWD.map((n) => [n, v] as const))), ['drum', 1], ['drum', 2]];
  todo.unshift(...Object.entries(REAL).flatMap(([n, v]) => Array.from({ length: small ? 1 : v }, (_, i) => [`efekty/${n}`, i + 1] as const)));
  const get = (file: string, done: (b: AudioBuffer) => void) => fetch(`${import.meta.env.BASE_URL}zvuky/${file}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
    .then((d) => new Promise<void>((ok) => { void audio().ctx.decodeAudioData(d, (b) => { done(b); ok(); }, () => ok()); })).catch(() => {});
  const next = () => {
    const k = todo.shift();
    if (!k) return;
    void get(`${k[0]}-${k[1]}`, (b) => { if (k[0] === 'drum') drums[k[1] - 1] = b; else if (k[0].startsWith('efekty/')) { const n = k[0].slice(7); real.set(n, [...(real.get(n) ?? []), b]); } else crowds.set(k[0], [...(crowds.get(k[0]) ?? []), b]); }).then(() => setTimeout(next, 40));
  };
  setTimeout(next, 600);
}
/** Nahrávky skutečných nástrojů (scripts/zvuky/efekty.py). Než se stáhnou, zahraje počítačová náhrada z PLAY. */
const REAL: Record<string, number> = { right: 3, wrong: 3, fanfare: 2, reveal: 2, kolo: 1, gong: 1, trombone: 1, join: 1, pop: 1, clock: 2, cash: 1 };
const real = new Map<string, AudioBuffer[]>(), last: Record<string, number> = {};
function playReal(name: string) {
  const list = real.get(name);
  if (!list?.length) return false;
  const i = (last[name] = ((last[name] ?? Math.floor(Math.random() * list.length)) + 1) % list.length), { ctx, fx } = audio(), s = ctx.createBufferSource();
  s.buffer = list[i]!; s.connect(fx); s.start();
  return true;
}
function playCrowd(name: string) {
  const list = crowds.get(name);
  if (!list?.length) { warmCrowd(); return; }
  const { ctx, crowd } = audio(), s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = list[Math.floor(Math.random() * list.length)]!; s.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = 0.85 + Math.random() * 0.3;
  s.connect(g); g.connect(crowd); s.start();
}

/** Ukázky do nastavení. */
export const SAMPLES: [string, string][] = [['clap', 'Potlesk'], ['cheer', 'Jásot'], ['laugh', 'Smích'], ['aww', 'Zklamání'], ['ooh', 'Údiv'], ['gasp', 'Leknutí'], ['right', 'Správně'], ['wrong', 'Špatně'], ['fanfare', 'Fanfára'], ['crickets', 'Cvrčci'], ['trombone', 'Pozoun'], ['cash', 'Pokladna'], ['splat', 'Dort'], ['bubble', 'Bublání'], ['kettle', 'Konvice'], ['drumBig', 'Bubny']];

// ---------- ukázky k otázkám ----------
const clips = new Map<string, Promise<AudioBuffer>>();
let clipNow: { src: AudioBufferSourceNode; gain: GainNode } | null = null, clipNo = 0;
export const mediaUrl = (f: string) => `${import.meta.env.BASE_URL}ukazky/${f}`;
function clipData(f: string) {
  let c = clips.get(f);
  if (!c) { c = fetch(mediaUrl(f)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(f)))).then((d) => new Promise<AudioBuffer>((ok, no) => void audio().ctx.decodeAudioData(d, ok, no))); clips.set(f, c); c.catch(() => clips.delete(f)); if (clips.size > (small ? 4 : 24)) clips.delete(clips.keys().next().value!); }
  return c;
}
/** Hraje dokola s malou pauzou, dokud se neodpoví. */
function playClip(f: string | null) {
  const no = ++clipNo, { ctx, master } = audio();
  if (clipNow) { const { src, gain } = clipNow; clipNow = null; gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06); try { src.stop(ctx.currentTime + 0.4); } catch { /* už dohrálo */ } }
  if (!f) return;
  void clipData(f).then((buf) => {
    if (no !== clipNo) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; src.connect(gain); gain.gain.value = 1.1; gain.connect(master); src.start(ctx.currentTime + 0.1);
    clipNow = { src, gain };
    src.onended = () => { if (no === clipNo) setTimeout(() => { if (no === clipNo) playClip(f); }, 900); };
  }, () => {});
}

export const sounds: Sounds = {
  clip: playClip,
  fetch: (list) => { for (const m of list) if (m.kind === 'z') void clipData(m.src).catch(() => {}); else { const i = new Image(); i.src = mediaUrl(m.src); } },
  play: (n) => { if (CROWD.includes(n)) playCrowd(n); else { if (n === 'clock') hurry(); if (!playReal(n)) PLAY[n]?.(); } },
  buzz: playBuzz,
  tick: (heat) => { if (heat > 0.6) hurry(); tone(900 + heat * 700, 0, 0.05, { wave: 'square', vol: 0.12 + heat * 0.12 }); },
  music: setMusic,
};
