// Jediný AudioContext pro celou stránku. Prohlížeč ho pustí až po prvním kliknutí.
let ctx: AudioContext | null = null;
let master: GainNode, music: GainNode, voice: GainNode, crowd: GainNode, analyser: AnalyserNode;

export function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    const limiter = ctx.createDynamicsCompressor();
    limiter.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(limiter);
    music = ctx.createGain(); music.gain.value = 0.5; music.connect(master);
    crowd = ctx.createGain(); crowd.gain.value = 0.6; crowd.connect(master);
    voice = ctx.createGain(); voice.gain.value = 1.3;
    analyser = ctx.createAnalyser(); analyser.fftSize = 512;
    voice.connect(analyser); analyser.connect(limiter);
    guard(ctx);
  }
  return { ctx, master, music, voice, crowd, analyser };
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
export function setLoud(on: boolean) { const a = audio(); a.master.gain.value = on ? 0.8 : 0; a.voice.gain.value = on ? 1.3 : 0; }
/** Ztlumí hudbu a publikum, když moderátor mluví. */
export function duck(on: boolean) { const a = audio(); a.music.gain.setTargetAtTime(on ? 0.14 : 0.5, a.ctx.currentTime, 0.12); a.crowd.gain.setTargetAtTime(on ? 0.3 : 0.6, a.ctx.currentTime, 0.2); }
export function setSfxVolume(on: boolean) { audio().master.gain.value = on ? 0.8 : 0; }
