// Hlas moderátora. Tři zdroje hlasu, vybírá se první, který funguje:
//   1. cloud    – ElevenLabs / Azure přes náš server, MP3 se ukládají, takže se nic neplatí dvakrát
//   2. prohlížeč – Web Speech API s českým hlasem, zdarma a bez klíčů
//   3. mobil    – když televize česky neumí, mluví telefon prvního hráče
// Titulky běží vždy, takže se dá hrát i bez hlasu.
import type { VoiceStat } from '../game/stats.ts';
import { audio, duck, loudness, mumble, playOut } from './ctx.ts';
import type { Speaker } from '../game/engine.ts';

export type VoiceMode = 'auto' | 'cloud' | 'browser' | 'phone' | 'off';
export type VoiceSource = Exclude<VoiceMode, 'auto'>;

const readingTime = (t: string) => 900 + t.length * 62;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ---------- Web Speech API (používá TV i mobil) ----------
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
let czech: SpeechSynthesisVoice | null = null;
function findVoice() {
  const list = (synth?.getVoices() ?? []).filter((v) => /^(cs|ces|cze)\b|^cs[-_]/i.test(v.lang));
  const rank = (v: SpeechSynthesisVoice) => (/antonin/i.test(v.name) ? 4 : /natural|online|neural/i.test(v.name) ? 3 : /google|jakub/i.test(v.name) ? 2 : 1);
  czech = list.sort((a, b) => rank(b) - rank(a))[0] ?? null;
  return czech;
}
findVoice();
synth?.addEventListener?.('voiceschanged', findVoice);
export const czechVoice = () => czech ?? findVoice();

export function browserSpeak(text: string): Promise<void> {
  return new Promise((done) => {
    if (!synth) return done();
    browserHush();
    recorded = false; // nahrávka nepřišla, od teď se hlas prohlížeče smí odemknout
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'cs-CZ';
    const v = czechVoice();
    if (v) u.voice = v;
    // Přirozené hlasy (Edge) nechá mluvit po svém, starším pomůže živější tempo a melodie podle věty.
    if (v && /natural|online/i.test(v.name)) u.rate = 1.04;
    else { u.rate = text.endsWith('!') ? 1.12 : 1.04; u.pitch = text.endsWith('!') ? 1.12 : text.endsWith('?') ? 1.06 : 1; }
    // Některé prohlížeče konec řeči neohlásí, proto pojistka podle délky textu.
    const guard = setTimeout(done, readingTime(text) * 1.8 + 2500);
    u.onend = u.onerror = () => { clearTimeout(guard); done(); };
    (window as unknown as { _u: unknown })._u = u; // Chrome jinak větu uklidí z paměti dřív, než ji dořekne
    synth.speak(u);
  });
}
// Zbytečné zrušení umí na iPhonu utnout i ostatní zvuk stránky.
export const browserHush = () => { if (synth?.speaking || synth?.pending) synth.cancel(); };
/** Když mluví nahrávky ze serveru, hlas prohlížeče se vůbec nebudí: na iPhonu by přerušil hudbu i nahrávky. */
let recorded = false, primed = false;
export const useRecorded = (on: boolean) => { recorded = on; };
/** iOS a Android pustí hlas až po dotyku. */
export function unlockSpeech() {
  if (!synth || recorded || primed) return;
  primed = true;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0; u.lang = 'cs-CZ';
  synth.speak(u);
}

// ---------- moderátor na TV ----------
/** Český hlas prohlížeče pozná podle jména, jiný údaj o něm není. */
const femaleName = (n: string) => /zuzan|vlasta|iveta|vendula|violeta|female|žena/i.test(n);

export class HostVoice implements Speaker {
  mode: VoiceMode = 'auto';
  talking = false;
  /** Pošle větu na mobil a počká na dořeknutí. Vrací null, když žádný mobil česky neumí. */
  viaPhone: (text: string) => Promise<void> | null = () => null;
  hushPhone: () => void = () => {};
  hasPhone: () => boolean = () => false;
  /** Ohlásí, co moderátor právě začal říkat (`voice` jen u nahrávky ze serveru), nebo že ho někdo utnul. */
  onSay: (text: string, voice: string | null) => void = () => {};
  /** O kolik ms dřív se věta ohlásí mobilům hráčů na dálku, ať ji stihnou stáhnout a mluví se všude zároveň. */
  lead: () => number = () => 0;
  /** Kdo doopravdy mluvil: kolik vět a u náhradních hlasů i které. Jde to do soukromých statistik. */
  private heard = new Map<string, VoiceStat>();
  private note(who: string, text: string) {
    let v = this.heard.get(who);
    if (!v) this.heard.set(who, (v = { voice: who, n: 0, say: [] }));
    v.n++;
    if (who !== this.voice && v.say.length < 30 && !v.say.includes(text)) v.say.push(text);
  }
  /** Vydá, co se namluvilo od minula, a počítá znovu. */
  takeHeard(): VoiceStat[] { const out = [...this.heard.values()]; this.heard.clear(); return out; }
  /** Čí je nahrávka věty: když zvolený hlas nejde, pošle server jiný. */
  private by = new Map<string, string>();
  onHush: () => void = () => {};
  /** Hráč si zvuk ztlumil; hra běží dál stejným tempem. */
  mute = false;
  private cloud = false;
  /** Proč server naposledy nahrávku nevydal. */
  trouble = '';
  private troubleAt = 0;
  /** Hlasy z nabídky serveru a ten zvolený. */
  voices: { id: string; name: string; her?: boolean }[] = [];
  voice = '';
  private auth: { code: string; key: string } | null = null;
  private clips = new Map<string, Promise<ArrayBuffer | null>>();
  private queue: string[] = [];
  private busy = 0;
  private src: AudioBufferSourceNode | null = null;
  private turn = 0;

  async connect(auth: { code: string; key: string }) {
    this.auth = auth;
    try {
      const c = (await (await fetch('/api/config')).json()) as { tts?: boolean; voices?: { id: string; name: string; her?: boolean }[] };
      this.cloud = c.tts === true;
      useRecorded(this.cloud);
      this.voices = c.voices ?? [];
      if (!this.voices.some((v) => v.id === this.voice)) this.voice = this.voices[0]?.id ?? '';
    } catch { this.cloud = false; }
  }
  get hasCloud() { return this.cloud; }
  setVoice(id: string) { this.voice = id; this.clips.clear(); this.by.clear(); this.queue = []; }

  /** Mluví teď žena? Podle toho je ve studiu moderátor, nebo moderátorka. */
  get her(): boolean {
    const src = this.source();
    if (src === 'cloud') return !!this.voices.find((v) => v.id === this.voice)?.her;
    return src === 'browser' && femaleName(czechVoice()?.name ?? '');
  }

  source(): VoiceSource {
    if (this.mode === 'off') return 'off';
    if (this.mode === 'cloud' && this.cloud) return 'cloud';
    if (this.mode === 'phone' && this.hasPhone()) return 'phone';
    if (this.mode === 'browser') return synth ? 'browser' : 'off';
    if (this.cloud) return 'cloud';
    if (czechVoice()) return 'browser';
    if (this.hasPhone()) return 'phone';
    return 'off';
  }

  async speak(text: string) {
    this.cancel();
    const me = ++this.turn;
    this.talking = true; this.aloud = false;
    duck(true);
    try {
      const src = this.source();
      if (src === 'cloud' && (await this.playClip(text, me))) return;
      if (me !== this.turn) return;
      this.aloud = true;
      if (this.mode !== 'off') this.onSay(text, null);
      this.note(this.mute ? 'ticho' : src === 'phone' ? 'mobil' : src === 'browser' || (src === 'cloud' && czechVoice()) ? 'prohlizec' : 'ticho', text);
      if (src === 'phone') { await (this.viaPhone(text) ?? wait(readingTime(text))); return; }
      if (this.mute) { await wait(readingTime(text)); return; }
      if (src === 'browser' || (src === 'cloud' && czechVoice())) { await browserSpeak(text); return; }
      await wait(readingTime(text));
    } finally {
      if (me === this.turn) { this.talking = false; duck(false); }
    }
  }
  cancel() {
    if (this.talking) this.onHush();
    this.turn++;
    this.talking = false;
    duck(false);
    try { this.src?.stop(); } catch { /* už dohrálo */ }
    this.src = null;
    browserHush();
    this.hushPhone();
  }

  /** Otevření pusy 0–1 pro animaci moderátora. Než se nahrávka stáhne, je to −1: ještě nemluví. */
  level(): number { return !this.talking ? -1 : this.src ? loudness() : this.aloud ? mumble() : -1; }
  /** Mluví prohlížeč nebo mobil, případně běží jen titulky. */
  private aloud = false;

  prefetch(texts: string[]) {
    if (this.source() !== 'cloud') return;
    this.queue = [...new Set([...texts, ...this.queue])].filter((t) => !this.clips.has(t)); // nejnovější přání má přednost
    this.pump();
  }
  /** Nahrávka je stažená, nebo se na žádnou nečeká. */
  ready(text: string) { return this.source() !== 'cloud' || this.by.has(text); }
  private pump() {
    while (this.busy < 3 && this.queue.length) {
      this.busy++;
      void this.clip(this.queue.shift()!).then(() => { this.busy--; this.pump(); });
    }
  }
  private clip(text: string) {
    let c = this.clips.get(text);
    if (!c) {
      c = this.load(text).catch(() => null);
      this.clips.set(text, c);
      void c.then((b) => { if (!b) this.clips.delete(text); });
    }
    return c;
  }
  private async load(text: string): Promise<ArrayBuffer | null> {
    const id = new Request(`/hlas/${encodeURIComponent(this.voice)}/${encodeURIComponent(text)}`);
    const store = 'caches' in window ? await caches.open('bzum-hlas-2').catch(() => null) : null;
    let res = await store?.match(id);
    if (!res) {
      res = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice: this.voice, ...this.auth }) });
      if (!res.ok) { this.trouble = ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? ''; this.troubleAt = Date.now(); return null; }
      // Starší věty z paměti jdou dál, proto upozornění chvíli nech.
      if (Date.now() - this.troubleAt > 180000) this.trouble = '';
      // Náhradní hlas si natrvalo neukládáme, příště se zase zkusí ten zvolený.
      if (res.headers.get('x-voice') === this.voice) await store?.put(id, res.clone()).catch(() => {});
    }
    this.by.set(text, res.headers.get('x-voice') || this.voice);
    // Rozbalená nahrávka má v paměti přes megabajt, proto se dekóduje až těsně před hraním.
    return res.arrayBuffer();
  }
  private async playClip(text: string, me: number): Promise<boolean> {
    // Když se nahrávka nestihne do 6 sekund, řekne větu prohlížeč a hra nečeká.
    const data = await Promise.race([this.clip(text), wait(6000).then(() => null)]);
    const ahead = data && me === this.turn ? this.lead() : 0, from = performance.now();
    if (ahead) this.onSay(text, this.voice);
    const buf = data && (await new Promise<AudioBuffer | null>((ok) => audio().ctx.decodeAudioData(data.slice(0), ok, () => ok(null))));
    if (me !== this.turn) return true;
    if (!buf) return false;
    if (ahead) { await wait(Math.max(0, ahead - (performance.now() - from))); if (me !== this.turn) return true; }
    const { ctx, voice } = audio();
    const s = (this.src = ctx.createBufferSource());
    s.buffer = buf; s.connect(voice);
    if (!ahead) this.onSay(text, this.voice);
    this.note(this.by.get(text) ?? this.voice, text);
    await playOut(s, buf.duration);
    if (this.src === s) this.src = null;
    return true;
  }
}
