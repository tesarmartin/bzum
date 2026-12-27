// Server: statické soubory + místnosti (Durable Object) + hlas moderátora s mezipamětí.
import { DurableObject } from 'cloudflare:workers';

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  VOICE: DurableObjectNamespace<Voice>;
  TTS_DAILY_CHARS?: string;
  ELEVENLABS_API_KEY?: string; ELEVENLABS_VOICE_ID?: string; ELEVENLABS_MODEL?: string;
  AZURE_SPEECH_KEY?: string; AZURE_SPEECH_REGION?: string; AZURE_VOICE?: string;
}

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const hasVoice = (e: Env) => !!(e.ELEVENLABS_API_KEY || (e.AZURE_SPEECH_KEY && e.AZURE_SPEECH_REGION));

// ---------- nabídka hlasů ----------
export interface VoiceInfo { id: string; name: string }
const AZURE_VOICES: VoiceInfo[] = [
  { id: 'az:cs-CZ-Grant:MAI-Voice-2.1', name: 'Grant, nejpřirozenější muž' },
  { id: 'az:cs-CZ-Harper:MAI-Voice-2.1', name: 'Harper, nejpřirozenější žena' },
  { id: 'az:cs-CZ-AntoninNeural', name: 'Antonín, úsporný' },
  { id: 'az:cs-CZ-VlastaNeural', name: 'Vlasta, úsporná' },
];
let elevenList: { at: number; list: VoiceInfo[] } | null = null;

/** Hlasy, které jdou s nastavenými klíči použít. První v pořadí je výchozí. */
async function voices(env: Env): Promise<VoiceInfo[]> {
  const out: VoiceInfo[] = [];
  if (env.ELEVENLABS_API_KEY) {
    if (!elevenList || Date.now() - elevenList.at > 600_000) {
      const res = await fetch('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY } }).catch(() => null);
      const data = res?.ok ? ((await res.json()) as { voices?: { voice_id: string; name: string }[] }) : null;
      elevenList = { at: Date.now(), list: (data?.voices ?? []).slice(0, 14).map((v) => ({ id: `el:${v.voice_id}`, name: `${v.name.slice(0, 26)} (ElevenLabs)` })) };
    }
    const main = `el:${env.ELEVENLABS_VOICE_ID}`;
    out.push(elevenList.list.find((v) => v.id === main) ?? { id: main, name: 'Výchozí (ElevenLabs)' }, ...elevenList.list.filter((v) => v.id !== main));
  }
  if (env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION) {
    const main = `az:${env.AZURE_VOICE}`;
    out.push(...AZURE_VOICES.filter((v) => v.id === main), ...AZURE_VOICES.filter((v) => v.id !== main));
  }
  return out;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === '/api/config') return json({ tts: hasVoice(env), voices: await voices(env) });

    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      const key = crypto.randomUUID();
      for (let i = 0; i < 12; i++) {
        const code = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 9000));
        if (await env.ROOMS.getByName(code).claim(key)) return json({ code, key });
      }
      return json({ error: 'Teď je plno, zkus to za chvíli.' }, 503);
    }

    const ws = url.pathname.match(/^\/api\/rooms\/(\d{4})\/ws$/);
    if (ws) {
      if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'Čekám WebSocket.' }, 426);
      const origin = req.headers.get('origin');
      if (origin && new URL(origin).host !== url.host) return json({ error: 'Cizí web.' }, 403);
      return env.ROOMS.getByName(ws[1]!).fetch(req);
    }

    if (url.pathname === '/api/tts' && req.method === 'POST') {
      if (!hasVoice(env)) return json({ error: 'Hlas není nastavený.' }, 501);
      const b = (await req.json().catch(() => null)) as { text?: unknown; code?: unknown; key?: unknown; voice?: unknown } | null;
      if (!b || typeof b.text !== 'string' || !b.text.trim() || b.text.length > 300 || !/^\d{4}$/.test(String(b.code))) return json({ error: 'Špatný požadavek.' }, 400);
      // Hlas smí objednat jen televize s klíčem od živé místnosti.
      if (!(await env.ROOMS.getByName(String(b.code)).owns(String(b.key)))) return json({ error: 'Neplatná místnost.' }, 403);
      const mp3 = await env.VOICE.getByName('cs').get(b.text.trim(), typeof b.voice === 'string' ? b.voice : '');
      if (!mp3) return json({ error: 'Hlas teď není dostupný.' }, 503);
      return new Response(mp3.data, { headers: { 'content-type': 'audio/mpeg', 'x-voice': mp3.voice } });
    }
    return json({ error: 'Nenalezeno.' }, 404);
  },
} satisfies ExportedHandler<Env>;

// ---------- Místnost: jen přeposílá zprávy mezi TV a mobily ----------
interface Tag { role: 'host' | 'phone'; pid: string }
const HOUR = 3600_000;

export class Room extends DurableObject<Env> {
  private rate = new Map<string, { n: number; at: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Na „ping“ odpovídá platforma sama a místnost může mezi zprávami spát (šetří bezplatný limit).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async claim(key: string): Promise<boolean> {
    if (await this.ctx.storage.get('key')) return false;
    await this.ctx.storage.put('key', key);
    await this.ctx.storage.setAlarm(Date.now() + 3 * HOUR);
    return true;
  }
  async owns(key: string) { return (await this.ctx.storage.get('key')) === key; }

  /** Místnost bez televize po třech hodinách zanikne a kód se uvolní. */
  async alarm() {
    if (this.ctx.getWebSockets('host').length) { await this.ctx.storage.setAlarm(Date.now() + 3 * HOUR); return; }
    for (const ws of this.ctx.getWebSockets()) ws.close(4004, 'konec');
    await this.ctx.storage.deleteAll();
  }

  async fetch(req: Request): Promise<Response> {
    const q = new URL(req.url).searchParams;
    const { 0: client, 1: server } = new WebSocketPair();
    const refuse = (code: number, why: string) => { server.accept(); server.close(code, why); return new Response(null, { status: 101, webSocket: client }); };

    const key = await this.ctx.storage.get<string>('key');
    if (!key) return refuse(4004, 'Místnost neexistuje');
    const role = q.get('role') === 'host' ? 'host' : 'phone';
    if (role === 'host' && q.get('key') !== key) return refuse(4003, 'Špatný klíč');
    const pid = role === 'host' ? 'host' : (q.get('pid') ?? '');
    if (role === 'phone' && !/^[\w-]{16,40}$/.test(pid)) return refuse(4003, 'Špatný hráč');
    if (this.ctx.getWebSockets().length > 40) return refuse(4005, 'Plno');

    const older = this.ctx.getWebSockets(pid);
    this.ctx.acceptWebSocket(server, [pid]);
    server.serializeAttachment({ role, pid } satisfies Tag);
    for (const ws of older) ws.close(4001, 'Otevřeno jinde');

    if (role === 'host') {
      const phones = this.phones();
      this.send(server, { sys: 'sync', pids: phones.map((p) => p.pid) });
      for (const p of phones) this.send(p.ws, { sys: 'host', on: true });
    } else {
      this.send(server, { sys: 'host', on: !!this.host() });
      this.send(this.host(), { sys: 'join', pid });
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string') return;
    const { role, pid } = ws.deserializeAttachment() as Tag;
    if (role === 'host') {
      if (raw.length > 32000) return;
      const m = JSON.parse(raw) as { to: string; d: unknown };
      for (const p of this.ctx.getWebSockets(m.to)) if (p !== ws) this.send(p, m.d);
      return;
    }
    if (raw.length > 1000 || this.flooding(pid)) return;
    try { this.send(this.host(), { from: pid, d: JSON.parse(raw) }); } catch { /* nesmyslná zpráva */ }
  }
  webSocketClose(ws: WebSocket) { this.gone(ws); }
  webSocketError(ws: WebSocket) { this.gone(ws); }

  private gone(ws: WebSocket) {
    const { role, pid } = ws.deserializeAttachment() as Tag;
    if (this.ctx.getWebSockets(pid).some((x) => x !== ws && x.readyState === 1)) return; // hráč už je zpátky jinou cestou
    if (role === 'host') for (const p of this.phones()) this.send(p.ws, { sys: 'host', on: false });
    else this.send(this.host(), { sys: 'leave', pid });
  }
  private host() { return this.ctx.getWebSockets('host').find((w) => w.readyState === 1); }
  private phones() {
    return this.ctx.getWebSockets().filter((w) => w.readyState === 1).map((ws) => ({ ws, ...(ws.deserializeAttachment() as Tag) })).filter((p) => p.role === 'phone');
  }
  private send(ws: WebSocket | undefined, d: unknown) { try { ws?.send(JSON.stringify(d)); } catch { /* právě se odpojil */ } }
  private flooding(pid: string) {
    const now = Date.now(), r = this.rate.get(pid);
    if (!r || now - r.at > 1000) { this.rate.set(pid, { n: 1, at: now }); return false; }
    return ++r.n > 25;
  }
}

// ---------- Hlas: každá věta se u poskytovatele koupí jen jednou ----------
export class Voice extends DurableObject<Env> {
  private pending = new Map<string, Promise<ArrayBuffer | null>>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS clips (id TEXT PRIMARY KEY, mp3 BLOB NOT NULL)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, chars INTEGER NOT NULL)');
  }

  async get(text: string, want: string): Promise<{ data: ArrayBuffer; voice: string } | null> {
    const list = await voices(this.env);
    const first = list.find((v) => v.id === want)?.id ?? list[0]?.id;
    if (!first) return null;
    // Když zvolený hlas zrovna nejde, zkusí se jeden záložní od Azure.
    const spare = list.find((v) => v.id === 'az:cs-CZ-AntoninNeural')?.id;
    for (const voice of new Set([first, spare])) {
      if (!voice) continue;
      const data = await this.clip(voice, text);
      if (data) return { data, voice };
    }
    return null;
  }

  private clip(voice: string, text: string): Promise<ArrayBuffer | null> {
    const id = `3|${voice}|${this.env.ELEVENLABS_MODEL}|${text}`;
    const hit = this.ctx.storage.sql.exec<{ mp3: ArrayBuffer }>('SELECT mp3 FROM clips WHERE id = ?', id).toArray()[0];
    if (hit) return Promise.resolve(hit.mp3);
    let job = this.pending.get(id);
    if (!job) {
      job = this.make(id, voice, text).catch((err) => { console.error('TTS', err); return null; }).finally(() => this.pending.delete(id));
      this.pending.set(id, job);
    }
    return job;
  }

  private async make(id: string, voice: string, text: string): Promise<ArrayBuffer | null> {
    const day = new Date().toISOString().slice(0, 10);
    const sql = this.ctx.storage.sql;
    const spent = sql.exec<{ chars: number }>('SELECT chars FROM usage WHERE day = ?', day).toArray()[0]?.chars ?? 0;
    if (spent + text.length > Number(this.env.TTS_DAILY_CHARS || 15000)) { console.warn('Denní limit znaků je vyčerpaný.'); return null; }
    const name = voice.slice(3);
    const res = await (voice.startsWith('el:') ? this.eleven(name, text) : this.azure(name, text));
    if (!res.ok) { console.error('TTS', voice, res.status, (await res.text()).slice(0, 300)); return null; }
    sql.exec('INSERT INTO usage VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET chars = chars + excluded.chars', day, text.length);
    const mp3 = await res.arrayBuffer();
    if (mp3.byteLength < 1000) return null;
    if (mp3.byteLength < 1_900_000) sql.exec('INSERT OR REPLACE INTO clips VALUES (?, ?)', id, mp3);
    return mp3;
  }

  private eleven(voice: string, text: string) {
    const e = this.env, model = e.ELEVENLABS_MODEL ?? 'eleven_v3', v3 = model.includes('v3');
    // Model v3 poslouchá režijní poznámky v hranatých závorkách; do titulků se nedostanou.
    const cue = !v3 ? '' : /^(Bum|Správně|Všichni|Páni|A zlato|Přesně|Máme)/.test(text) ? '[excited] ' : /^(Au|Nikdo|Ticho|Lež)/.test(text) ? '[amused] ' : '';
    return fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': e.ELEVENLABS_API_KEY!, 'content-type': 'application/json' },
      body: JSON.stringify({ text: cue + text, model_id: model, ...(v3 ? { language_code: 'cs', voice_settings: { stability: 0.5 } } : {}) }),
    });
  }
  private azure(voice: string, text: string) {
    const e = this.env;
    const esc = text.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
    // Nové hlasy MAI si tempo a důraz řídí samy, starším pomůže živější tempo.
    const body = voice.includes('MAI-') ? esc : `<prosody rate="+7%" pitch="${text.endsWith('!') ? '+4%' : '+0%'}">${esc}</prosody>`;
    return fetch(`https://${e.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: { 'Ocp-Apim-Subscription-Key': e.AZURE_SPEECH_KEY!, 'content-type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'user-agent': 'bzum' },
      body: `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="cs-CZ"><voice name="${voice}">${body}</voice></speak>`,
    });
  }
}
