// Jediný AudioContext pro celou stránku. Prohlížeč ho pustí až po prvním kliknutí.
/** Hlasitost podkresu, když nikdo nemluví. */
let MUSIC = 0.42;
/** Publikum je nahrané mnohem hlasitěji než hudba, proto takhle nízko. */
const CROWD = 0.36;
/** Co si nastavil ten, kdo hru vede: 0 vypnuto, 1 normálně. */
let FX = 1, VOICE = 1;
let ctx: AudioContext | null = null;
let master: GainNode, music: GainNode, voice: GainNode, crowd: GainNode, fx: GainNode, analyser: AnalyserNode;

export function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    const limiter = ctx.createDynamicsCompressor();
    limiter.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(limiter);
    music = ctx.createGain(); music.gain.value = MUSIC; music.connect(master);
    crowd = ctx.createGain(); crowd.gain.value = CROWD * FX; crowd.connect(master);
    fx = ctx.createGain(); fx.gain.value = 0.75 * FX; fx.connect(master);
    voice = ctx.createGain(); voice.gain.value = 1.3 * VOICE;
    analyser = ctx.createAnalyser(); analyser.fftSize = 512;
    voice.connect(analyser); studio(ctx, analyser, limiter);
    guard(ctx);
  }
  return { ctx, master, music, voice, crowd, fx, analyser };
}
/** Hlas projde stejnou úpravou jako v televizi: bez dunění, s jasnějšími souhláskami, vyrovnaný a s kapkou ozvěny studia. */
function studio(c: AudioContext, from: AudioNode, to: AudioNode) {
  const low = c.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 85;
  const warm = c.createBiquadFilter(); warm.type = 'peaking'; warm.frequency.value = 190; warm.Q.value = 0.8; warm.gain.value = 1.5;
  const clear = c.createBiquadFilter(); clear.type = 'peaking'; clear.frequency.value = 3400; clear.Q.value = 0.7; clear.gain.value = 3.5;
  const press = c.createDynamicsCompressor(); press.threshold.value = -24; press.ratio.value = 3.5; press.attack.value = 0.004; press.release.value = 0.16;
  from.connect(low); low.connect(warm); warm.connect(clear); clear.connect(press); press.connect(to);
  const n = Math.floor(c.sampleRate * 0.55), room = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-6.5 * i) / n) * (i < 400 ? i / 400 : 1); }
  const echo = c.createConvolver(); echo.buffer = room; const wet = c.createGain(); wet.gain.value = 0.07;
  press.connect(echo); echo.connect(wet); wet.connect(to);
}
const heard: [at: number, v: number][] = [], wave = new Uint8Array(512);
/** Pustí nahrávku a počká, až opravdu dozní. Když se zvuk na chvíli zadrhne, měří se čas zvuku, ne hodin, ať se věta neutne. */
export function playOut(s: AudioBufferSourceNode, dur: number): Promise<void> {
  const { ctx: c } = audio();
  return new Promise((ok) => {
    const from = c.currentTime, began = performance.now();
    const end = () => { clearInterval(t); ok(); };
    const t = setInterval(() => { if (c.currentTime - from > dur + 0.25 || performance.now() - began > dur * 1000 + 8000) end(); }, 100);
    s.onended = end; s.start();
  });
}
/** Jak nahlas je moderátor právě teď slyšet, 0–1. Počítá i s tím, že zvuk z reproduktoru vyjde o chvilku později, třeba přes Bluetooth. */
export function loudness(): number {
  const { ctx: c, analyser: a } = audio(), now = performance.now(), lag = Math.min(0.5, c.outputLatency || c.baseLatency || 0) * 1000;
  a.getByteTimeDomainData(wave);
  let sum = 0;
  for (const v of wave) sum += (v - 128) ** 2;
  heard.push([now, Math.min(1, Math.sqrt(sum / wave.length) / 26)]);
  while (heard.length > 1 && heard[1]![0] <= now - lag) heard.shift();
  return heard[0]![0] <= now - lag ? heard[0]![1] : 0;
}
/** Pohyb pusy, když se hlas změřit nedá (mluví prohlížeč nebo nikdo). */
export function mumble(): number {
  const t = performance.now() / 1000;
  return Math.max(0, 0.45 + 0.4 * Math.sin(t * 21) + 0.3 * Math.sin(t * 13.3 + 1)) * (Math.sin(t * 2.1) > -0.85 ? 1 : 0.15);
}
let wanted = false, last = -1, stuck = 0;
/** Telefon zvuk občas přeruší (hovor, čtení textu, sdílení, jiná aplikace) a sám ho nevrátí. Tohle ho hlídá a rozběhne. */
function guard(c: AudioContext) {
  const wake = () => { if (wanted && document.visibilityState === 'visible' && c.state !== 'running') void c.resume().catch(() => {}); };
  c.addEventListener('statechange', wake);
  for (const e of ['touchend', 'click', 'keydown']) document.addEventListener(e, wake, true);
  setInterval(() => {
    if (!wanted || document.visibilityState !== 'visible') return;
    // Safari někdy tvrdí, že hraje, ale čas zvuku stojí.
    stuck = c.state !== 'running' || c.currentTime === last ? stuck + 1 : 0;
    last = c.currentTime;
    if (c.state !== 'running') wake();
    else if (stuck >= 2) void c.suspend().then(() => c.resume()).catch(() => {});
  }, 1000);
}
/** Zvuk má hrát, ale telefon ho nepouští; pomůže klepnutí. */
export const audioStuck = () => wanted && stuck >= 2;

export function unlockAudio() {
  wanted = true;
  const a = audio();
  // Na novějším iPhonu zvuk hraje i s vypnutým vyzváněním, stejně jako video.
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  if (a.ctx.state !== 'running') void a.ctx.resume();
}
/** Ztlumí celou stránku včetně moderátora. */
export function setLoud(on: boolean) { const a = audio(); a.master.gain.value = on ? 0.8 : 0; a.voice.gain.value = on ? 1.3 * VOICE : 0; }
/** Ztlumí hudbu a publikum, když moderátor mluví. */
export function duck(on: boolean) { const a = audio(); a.music.gain.setTargetAtTime(on ? MUSIC * 0.38 : MUSIC, a.ctx.currentTime, 0.12); a.crowd.gain.setTargetAtTime((on ? CROWD * 0.45 : CROWD) * FX, a.ctx.currentTime, 0.2); }
export function setSfxVolume(on: boolean) { audio().master.gain.value = on ? 0.8 : 0; }

/** Hlasitost hudby: 0 vypnutá, 1 normální. */
export function setMusicVolume(v: number) { MUSIC = 0.42 * v; audio().music.gain.setTargetAtTime(MUSIC, audio().ctx.currentTime, 0.1); }
/** Hlasitost efektů a publika. */
export function setFxVolume(v: number) { FX = v; const a = audio(); a.fx.gain.setTargetAtTime(0.75 * v, a.ctx.currentTime, 0.1); a.crowd.gain.setTargetAtTime(CROWD * v, a.ctx.currentTime, 0.1); }
/** Hlasitost moderátora. */
export function setVoiceVolume(v: number) { VOICE = v; const a = audio(); a.voice.gain.setTargetAtTime(1.3 * v, a.ctx.currentTime, 0.1); }
