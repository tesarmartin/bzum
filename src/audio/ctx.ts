// Jediný AudioContext pro celou stránku. Prohlížeč ho pustí až po prvním kliknutí.
let ctx: AudioContext | null = null;
let master: GainNode, music: GainNode, voice: GainNode, analyser: AnalyserNode;

export function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    const limiter = ctx.createDynamicsCompressor();
    limiter.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(limiter);
    music = ctx.createGain(); music.gain.value = 0.5; music.connect(master);
    voice = ctx.createGain(); voice.gain.value = 1.3;
    analyser = ctx.createAnalyser(); analyser.fftSize = 512;
    voice.connect(analyser); analyser.connect(limiter);
  }
  return { ctx, master, music, voice, analyser };
}
export function unlockAudio() {
  const a = audio();
  // Na novějším iPhonu zvuk hraje i s vypnutým vyzváněním, stejně jako video.
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  if (a.ctx.state !== 'running') void a.ctx.resume();
}
/** Ztlumí celou stránku včetně moderátora. */
export function setLoud(on: boolean) { const a = audio(); a.master.gain.value = on ? 0.8 : 0; a.voice.gain.value = on ? 1.3 : 0; }
/** Ztlumí hudbu, když moderátor mluví. */
export function duck(on: boolean) { const a = audio(); a.music.gain.setTargetAtTime(on ? 0.14 : 0.5, a.ctx.currentTime, 0.12); }
export function setSfxVolume(on: boolean) { audio().master.gain.value = on ? 0.8 : 0; }
