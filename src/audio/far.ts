// Zvuk studia v mobilu hráče, který hraje na dálku. Televize hlásí, co zrovna hraje, a mobil to pustí taky.
import type { Cue } from '../game/types.ts';
import { audio, duck, unlockAudio, loudness, mumble } from './ctx.ts';
import { sounds, warmCrowd } from './sounds.ts';
import { browserHush, browserSpeak, czechVoice, unlockSpeech } from './speaker.ts';

export class FarSound {
  on = false;
  private src: AudioBufferSourceNode | null = null;
  private turn = 0;
  /** Kdy dohraje věta, která zrovna zní. */
  private ends = 0;
  private music: Parameters<typeof sounds.music>[0] = null;
  private who: { code: string; pid: string };
  /** Divák vidí i slyší hru o chvilku později, věta se mezitím stihne stáhnout a zvuk sedí s obrazem. */
  private hold: number;
  private warm = new Map<string, Promise<AudioBuffer | null>>();
  constructor(who: { code: string; pid: string }, hold = 0) {
    this.who = who; this.hold = hold;
    // Prohlížeč pustí zvuk až po dotyku. iPhone uznává jen konec dotyku nebo klepnutí.
    for (const e of ['pointerup', 'touchend', 'click']) document.addEventListener(e, this.touch, true);
    document.addEventListener('visibilitychange', this.look);
  }
  get ready() { return audio().ctx.state === 'running'; }
  private touch = () => {
    if (!this.on) return;
    unlockSpeech();
    if (this.ready) return;
    unlockAudio();
  };
  /** Se zhasnutým displejem nemá mobil co hrát. */
  private look = () => {
    if (!this.on) return;
    if (document.visibilityState === 'hidden') { this.quiet(); sounds.music(null); sounds.clip!(null); void audio().ctx.suspend(); }
    else { unlockAudio(); sounds.music(this.music); }
  };
  set(on: boolean) {
    this.on = on;
    if (on) { warmCrowd(); this.touch(); sounds.music(this.music); } else this.stop();
  }
  /** Spojení spadlo nebo hráč zvuk vypnul. */
  stop() { this.quiet(); sounds.music(null); sounds.clip!(null); }
  close() {
    this.on = false; this.stop();
    for (const e of ['pointerup', 'touchend', 'click']) document.removeEventListener(e, this.touch, true);
    document.removeEventListener('visibilitychange', this.look);
  }
  cue(c: Cue) {
    if (!this.hold) return this.run(c);
    if (this.on && 'say' in c && c.voice) { const k = c.voice + c.say; this.warm.set(k, this.load(c.say, c.voice).catch(() => null)); setTimeout(() => this.warm.delete(k), 10_000); }
    setTimeout(() => this.run(c), this.hold);
  }
  private run(c: Cue) {
    if ('music' in c) this.music = c.music;
    if (!this.on || document.visibilityState === 'hidden') return;
    if ('music' in c) return sounds.music(c.music);
    if ('clip' in c) return sounds.clip!(c.clip);
    if ('hush' in c) return this.quiet();
    if ('say' in c) return void this.speak(c.say, c.voice);
    if (!this.ready) return; // jinak by se zvuky nahromadily a spustily všechny najednou
    if ('play' in c) sounds.play(c.play);
    if ('buzz' in c) sounds.buzz(c.buzz);
    if ('tick' in c) sounds.tick(c.tick);
  }
  private quiet() {
    this.turn++;
    try { this.src?.stop(); } catch { /* už dohrálo */ }
    this.src = null; this.aloud = null; browserHush(); duck(false);
  }
  /** Mluví prohlížeč (měřit ho nejde), nebo není koho slyšet a běží jen titulky. */
  private aloud: 'hlas' | 'nic' | null = null;
  /** Otevření pusy podle toho, co je na tomhle mobilu opravdu slyšet; −1 mlčí, null neví. */
  level(): number | null {
    if (!this.on || !this.ready || this.aloud === 'nic') return null;
    return this.src && this.ends > performance.now() ? loudness() : this.aloud === 'hlas' ? mumble() : -1;
  }
  private async speak(text: string, voice: string | null) {
    // Mobil je za televizí o kousek pozadu. Konec předchozí věty proto nechá doznít a novou pustí hned po něm.
    const left = () => (this.src ? this.ends - performance.now() : 0), tail = left() > 0 && left() < 3500;
    if (!tail) this.quiet();
    const me = ++this.turn;
    this.aloud = null;
    const buf = voice ? await (this.warm.get(voice + text) ?? this.load(text, voice).catch(() => null)) : null;
    if (me !== this.turn || !this.on) return;
    if (left() > 0) { await new Promise((ok) => setTimeout(ok, left() + 60)); if (me !== this.turn || !this.on) return; }
    duck(true);
    if (buf) {
      if (!this.ready) return duck(false);
      const { ctx, voice: out } = audio(), s = (this.src = ctx.createBufferSource());
      s.buffer = buf; s.connect(out);
      s.onended = () => { if (me === this.turn) { this.src = null; duck(false); } };
      s.start(); this.ends = performance.now() + buf.duration * 1000;
    } else {
      this.aloud = czechVoice() ? 'hlas' : 'nic';
      if (czechVoice()) await browserSpeak(text);
      if (me === this.turn) { duck(false); if (this.aloud === 'hlas') this.aloud = null; }
    }
  }
  private async load(text: string, voice: string): Promise<AudioBuffer | null> {
    const stop = new AbortController(), guard = setTimeout(() => stop.abort(), 5000);
    try {
      // Věty se opakují, tak si je mobil nechává do dalších her (stejně jako televize).
      const id = new Request(`/hlas/${encodeURIComponent(voice)}/${encodeURIComponent(text)}`);
      const store = 'caches' in window ? await caches.open('bzum-hlas-2').catch(() => null) : null;
      const res = (await store?.match(id).catch(() => undefined)) ?? await fetch('/api/tts', { method: 'POST', signal: stop.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice, ...this.who }) });
      if (!res.ok) return null;
      if (res.headers.get('x-voice') === voice) void store?.put(id, res.clone()).catch(() => {});
      const data = await res.arrayBuffer();
      return await new Promise((ok, no) => audio().ctx.decodeAudioData(data, ok, no));
    } finally { clearTimeout(guard); }
  }
}
