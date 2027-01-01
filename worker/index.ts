// Server: statické soubory + místnosti (Durable Object) + hlas moderátora s mezipamětí.
import { IDEA_FILE_MAX, MAIL_FROM, MAIL_SUBJECT } from '../src/game/idea.ts';
import { perform, ACTING, AZURE_STYLE, HOST_STYLE, toneOf } from '../src/game/tone.ts';
import { DurableObject } from 'cloudflare:workers';
import type { FlagStat, GameStat, RatingStat } from '../src/game/stats.ts';
import { Stats, type Ask } from './stats.ts';
import { Board } from './board.ts';
import { SAMPLE as LINES } from '../src/game/sample.ts';
import { toIban, validIco } from '../src/game/support.ts';
import { price, script, type BankFile } from './batch.ts';

export { Stats, Board };
export interface Env {
  STATS: DurableObjectNamespace<Stats>;
  BOARD: DurableObjectNamespace<Board>;
  ROOMS: DurableObjectNamespace<Room>;
  VOICE: DurableObjectNamespace<Voice>;
  ASSETS: Fetcher;
  /** Heslo správce: bez něj nejde spustit namluvení dopředu, aby cizí člověk neutrácel tvůj kredit. */
  ADMIN_PASSWORD?: string;
  /** Účet a jméno příjemce darů. Bez nich se tlačítko Podpoř tento projekt neukáže. */
  PODPORA_UCET?: string; PODPORA_JMENO?: string; PODPORA_ICO?: string; PODPORA_SIDLO?: string;
  /** Tajná adresa, na kterou přijde zpráva o každé začaté hře (třeba webhook z Home Assistanta). Bez ní se nic neposílá. */
  UPOZORNENI_URL?: string;
  /** Odesílání odpovědí na nápady. */
  EMAIL?: { send(m: { to: string; from: { email: string; name: string }; replyTo: string; subject: string; text: string }): Promise<unknown> };
  TTS_DAILY_CHARS?: string;
  ELEVENLABS_API_KEY?: string; ELEVENLABS_VOICE_ID?: string; ELEVENLABS_MODEL?: string; /** „1“ pustí hlasy z ElevenLabs do hry. Bez toho slouží klíč jen k ukázce ve statistikách. */ ELEVENLABS_LIVE?: string; /** Kolik znaků denně smí Karel namluvit. Pak ho zastoupí Grant. */ ELEVENLABS_DAILY_CHARS?: string; /** „zive“ nebo „naplno“ (výchozí), viz game/tone.ts. */ ELEVENLABS_STYLE?: string; ELEVENLABS_TEST_URL?: string;
  AZURE_SPEECH_KEY?: string; AZURE_SPEECH_REGION?: string; AZURE_VOICE?: string;
  /** Jen pro zkoušky na počítači: náhradní adresa místo Azure. */
  AZURE_TEST_URL?: string; GEMINI_TEST_URL?: string;
  /** Klíč z Google AI Studia pro hlasy, kterým jde předepsat nálada. */
  GEMINI_API_KEY?: string; GEMINI_TTS_MODEL?: string; GEMINI_LIVE?: string;
}

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const elevenOn = (e: Env) => !!e.ELEVENLABS_API_KEY && e.ELEVENLABS_LIVE === '1', elevenUrl = (e: Env) => e.ELEVENLABS_TEST_URL ?? 'https://api.elevenlabs.io';
const hasVoice = (e: Env) => !!(e.GEMINI_API_KEY || elevenOn(e) || (e.AZURE_SPEECH_KEY && e.AZURE_SPEECH_REGION));

// ---------- nabídka hlasů ----------
export interface VoiceInfo { id: string; name: string; /** Ženský hlas: ve studiu bude moderátorka. */ her?: boolean }
/** Hlasy od Googlu umějí hrát: ke každé větě dostanou pokyn, jakým tónem ji říct. */
const GEMINI_VOICES: VoiceInfo[] = [
  { id: 'gm:Fenrir', name: 'Fenrir, nadšený showman' },
  { id: 'gm:Puck', name: 'Puck, veselý' },
  { id: 'gm:Sadachbia', name: 'Sadachbia, živý' },
  { id: 'gm:Achird', name: 'Achird, přátelský' },
  { id: 'gm:Laomedeia', name: 'Laomedeia, veselá žena', her: true },
];
const AZURE_VOICES: VoiceInfo[] = [
  { id: 'az:cs-CZ-Grant:MAI-Voice-2.1', name: 'Grant, nejpřirozenější muž' },
  { id: 'az:cs-CZ-Harper:MAI-Voice-2.1', name: 'Harper, nejpřirozenější žena', her: true },
  { id: 'az:cs-CZ-AntoninNeural', name: 'Antonín, úsporný' },
  { id: 'az:cs-CZ-Vlasta:DragonLatestNeural', name: 'Vlasta HD, živější žena', her: true },
  { id: 'az:cs-CZ-VlastaNeural', name: 'Vlasta, úsporná', her: true },
];
/** Jen záloha, kdyby Grant neodpovídal. Na výběr se nenabízí. */
const HIDDEN = new Set(['az:cs-CZ-AntoninNeural']);

/** Hlasy, které jdou s nastavenými klíči použít. První v pořadí je výchozí. */
async function voices(env: Env): Promise<VoiceInfo[]> {
  const out: VoiceInfo[] = [];
  if (env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION) {
    const main = `az:${env.AZURE_VOICE}`;
    out.push(...AZURE_VOICES.filter((v) => v.id === main), ...AZURE_VOICES.filter((v) => v.id !== main));
  }
  // Karel je druhý v nabídce: výchozí zůstává Grant.
  if (elevenOn(env) && env.ELEVENLABS_VOICE_ID) out.splice(Math.min(1, out.length), 0, { id: `el:${env.ELEVENLABS_VOICE_ID}`, name: 'Karel, energický reportér' });
  // Google pustí jen pár nahrávek za minutu a desítky za den, takže živou hru neutáhne: hlas by se uprostřed změnil a zpožďoval.
  if (env.GEMINI_API_KEY && (!out.length || env.GEMINI_LIVE === '1')) out.push(...GEMINI_VOICES);
  return out;
}

/** Hlasy z účtu ElevenLabs pro ukázku ve statistikách. */
async function elevenVoices(env: Env): Promise<{ key: boolean; live: boolean; voices: VoiceInfo[]; error?: string }> {
  if (!env.ELEVENLABS_API_KEY) return { key: false, live: false, voices: [] };
  const res = await fetch(`${elevenUrl(env)}/v1/voices`, { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY.trim() } }).catch(() => null), live = elevenOn(env);
  if (!res?.ok) return { key: true, live, voices: [], error: await elevenError(res) };
  const d = (await res.json()) as { voices?: { voice_id: string; name: string; category?: string; labels?: { gender?: string } }[] };
  // Vlastní a přidané hlasy napřed, výchozí hlasy od ElevenLabs až za nimi.
  const list = (d.voices ?? []).sort((a, b) => +(a.category === 'premade') - +(b.category === 'premade')).slice(0, 40);
  return { key: true, live, voices: list.map((v) => ({ id: `el:${v.voice_id}`, name: v.name.slice(0, 60), her: v.labels?.gender === 'female' })) };
}
async function elevenError(res: Response | null): Promise<string> {
  if (!res) return 'ElevenLabs neodpovídá, zkus to za chvíli.';
  const d = (await res.json().catch(() => null)) as { detail?: { status?: string; message?: string } | string } | null, det = d?.detail, code = typeof det === 'object' ? String(det?.status ?? '') : '', why = (typeof det === 'object' ? det?.message : det) ?? '';
  if (/quota/.test(code)) return 'Na účtu ElevenLabs došly kredity.';
  if (/missing_permissions/.test(code)) return `Klíč nemá povolené všechno potřebné. V ElevenLabs mu zapni Text to Speech a čtení Voices. ${String(why).slice(0, 160)}`;
  if (res.status === 401) return 'Klíč z ElevenLabs neplatí. Zkontroluj, že je v Cloudflare vložený celý a bez mezer.';
  if (res.status === 402 || /paid|subscription/.test(code)) return `Tenhle hlas chce vyšší tarif. ${String(why).slice(0, 160)}`;
  return `ElevenLabs vrátil chybu ${res.status}. ${String(why).slice(0, 200)}`;
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === '/api/config') return json({ tts: hasVoice(env), voices: (await voices(env)).filter((v) => !HIDDEN.has(v.id)) });

    if (url.pathname === '/api/podpora') {
      const iban = toIban(env.PODPORA_UCET ?? ''), name = (env.PODPORA_JMENO ?? '').trim().slice(0, 60), seat = (env.PODPORA_SIDLO ?? '').trim().slice(0, 120), ico = env.PODPORA_ICO ? validIco(env.PODPORA_ICO) : undefined;
      if (env.PODPORA_UCET && !iban) console.warn('PODPORA_UCET není platné číslo účtu.');
      // Podnikatel musí mít na webu jméno, sídlo i IČO, takže bez kteréhokoli z nich se tlačítko neukáže.
      if (ico === null || (ico && !seat)) { console.warn(ico === null ? 'PODPORA_ICO není platné IČO.' : 'K PODPORA_ICO chybí PODPORA_SIDLO.'); return json({}); }
      return json(iban && name ? { iban, name, ...(ico ? { ico, seat } : {}) } : {});
    }

    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      const key = crypto.randomUUID();
      for (let i = 0; i < 12; i++) {
        const code = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 9000));
        if (await env.ROOMS.getByName(code).claim(key)) return json({ code, key });
      }
      return json({ error: 'Teď je plno, zkus to za chvíli.' }, 503);
    }

    // Kolik her běží a které jsou zveřejněné. Hlásí se jen televize s klíčem od místnosti.
    // Odpověď je pro všechny stejná, proto chvíli stačí ta z mezipaměti.
    if (url.pathname === '/api/hry') {
      const id = new Request(`${url.origin}/api/hry`), hit = await caches.default.match(id);
      if (hit) return json(await hit.json());
      const list = await env.BOARD.getByName('all').list();
      ctx.waitUntil(caches.default.put(id, new Response(JSON.stringify(list), { headers: { 'content-type': 'application/json', 'cache-control': 's-maxage=15' } })));
      return json(list);
    }
    if (url.pathname === '/api/hra' && req.method === 'POST') {
      const b = (await req.json().catch(() => null)) as { code?: unknown; key?: unknown } | null;
      if (!b || !/^\d{4}$/.test(String(b.code)) || typeof b.key !== 'string' || !(await env.ROOMS.getByName(String(b.code)).owns(b.key))) return json({ error: 'Neplatná místnost.' }, 403);
      await env.BOARD.getByName('all').put(String(b.code), b);
      return json({ ok: true });
    }

    const ws = url.pathname.match(/^\/api\/rooms\/(\d{4})\/ws$/);
    if (ws) {
      if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'Čekám WebSocket.' }, 426);
      const origin = req.headers.get('origin');
      if (origin && new URL(origin).host !== url.host) return json({ error: 'Cizí web.' }, 403);
      return env.ROOMS.getByName(ws[1]!).fetch(req);
    }

    if (url.pathname === '/api/namluvit' && req.method === 'POST') {
      const b = (await req.json().catch(() => null)) as { password?: unknown; action?: unknown; voice?: unknown } | null;
      if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 8) return json({ error: 'V Cloudflare chybí tajná hodnota ADMIN_PASSWORD (aspoň 8 znaků).' }, 501);
      const out = await env.VOICE.getByName('cs').batch(String(b?.password ?? ''), String(b?.action ?? 'status'), String(b?.voice ?? ''), url.origin);
      return json(out, 'error' in out ? 403 : 200);
    }

    // Hra (jen s klíčem od živé místnosti) ohlásí odehrané kolo.
    if (url.pathname === '/api/stat' && req.method === 'POST') {
      const raw = await req.text();
      if (raw.length > 120_000) return json({ error: 'Moc dat.' }, 413);
      let b: { code?: unknown; key?: unknown; game?: unknown; flag?: unknown; rating?: unknown } | null = null;
      try { b = JSON.parse(raw); } catch { /* nesmysl */ }
      if (!b || !/^\d{4}$/.test(String(b.code)) || typeof b.key !== 'string' || !(await env.ROOMS.getByName(String(b.code)).owns(b.key))) return json({ error: 'Neplatná místnost.' }, 403);
      if (b.rating) return json({ ok: await env.STATS.getByName('all').rate(b.rating as RatingStat) });
      if (b.flag) return json({ ok: await env.STATS.getByName('all').flag(b.flag as FlagStat) });
      return json({ ok: await env.STATS.getByName('all').add(b.game as GameStat, String(b.code)) });
    }
    // Nápad na otázku z hlavní stránky, může mít přílohu.
    if (url.pathname === '/api/napad' && req.method === 'POST') {
      const from = req.headers.get('origin');
      if (from && from !== url.origin) return json({ error: 'Odešli to prosím z hlavní stránky.' }, 403);
      if (!(Number(req.headers.get('content-length')) <= IDEA_FILE_MAX + 20_000)) return json({ error: 'Soubor je moc velký.' }, 413);
      const d = await req.formData().catch(() => null);
      if (!d) return json({ error: 'Nepovedlo se to přečíst. Zkus to znovu.' }, 400);
      if (d.get('web')) return json({ ok: true }); // políčko, které vidí jen roboti
      const f = d.get('file') as unknown, file = f && typeof f === 'object' ? (f as File) : null, b: Record<string, string> = {};
      for (const k of ['q', 'ans', 'w1', 'w2', 'w3', 'who', 'note', 'contact']) b[k] = String(d.get(k) ?? '');
      const out = await env.STATS.getByName('all').idea(b, file?.size ? await file.arrayBuffer() : null, file?.type ?? '', req.headers.get('cf-connecting-ip') ?? '');
      if ('error' in out) return json(out, 400);
      const to = env.UPOZORNENI_URL?.trim();
      // Kontakt se do upozornění neposílá.
      if (to) ctx.waitUntil(fetch(to, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ typ: 'napad', title: 'Bzum! Nový nápad na otázku', message: `${out.q.slice(0, 150)}${file?.size ? ' (s přílohou)' : ''}` }), signal: AbortSignal.timeout(8000) }).then(() => {}, () => console.warn('Upozornění neprošlo')));
      return json({ ok: true });
    }
    if (url.pathname === '/api/navsteva' && req.method === 'POST') {
      // Roboti a cizí weby se nepočítají.
      const from = req.headers.get('origin'), robot = /bot|crawl|spider|slurp|facebookexternalhit|preview/i.test(req.headers.get('user-agent') ?? '');
      const b = robot || (from && from !== url.origin) ? null : ((await req.json().catch(() => null)) as { page?: unknown; src?: unknown; phone?: unknown } | null);
      if (b) ctx.waitUntil(env.STATS.getByName('all').visit(String(b.page), String(b.src), b.phone === true));
      return json({ ok: true });
    }
    if (url.pathname === '/api/tady' && req.method === 'POST') {
      const from = req.headers.get('origin'), b = from && from !== url.origin ? null : ((await req.json().catch(() => null)) as { id?: unknown; gone?: unknown } | null);
      if (typeof b?.id === 'string' && /^[a-z0-9]{10,24}$/.test(b.id)) ctx.waitUntil(env.BOARD.getByName('all').present(b.id, b.gone === true));
      return json({ ok: true });
    }
    // Co už se hrálo na kterémkoli zařízení, ať se otázky neopakují ani po přechodu z notebooku na televizi.
    if (url.pathname === '/api/odehrane' && req.method === 'POST') {
      const b = (await req.json().catch(() => null)) as { code?: unknown; key?: unknown } | null;
      if (!b || !/^\d{4}$/.test(String(b.code)) || typeof b.key !== 'string' || !(await env.ROOMS.getByName(String(b.code)).owns(b.key))) return json({ error: 'Neplatná místnost.' }, 403);
      return json({ keys: await env.STATS.getByName('all').played() });
    }
    if (url.pathname === '/api/statistiky' && req.method === 'POST') {
      const b = (await req.json().catch(() => null)) as (Ask & { password?: unknown }) | null;
      if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 8) return json({ error: 'V Cloudflare chybí tajná hodnota ADMIN_PASSWORD (aspoň 8 znaků).' }, 501);
      const out = await env.STATS.getByName('all').read(await same(String(b?.password ?? ''), env.ADMIN_PASSWORD), b ?? {}, b?.action ? [] : (await env.BOARD.getByName('all').all()).filter((g) => g.running).map((g) => g.code));
      if (!('error' in out) && b?.action === 'live') { const board = env.BOARD.getByName('all'), [rows, web] = await Promise.all([board.all(), board.online()]); return json({ rows, web }); }
      if (!('error' in out) && b?.action === 'voice') return json(await env.VOICE.getByName('cs').usage());
      if (!('error' in out) && b?.action === 'ideafile') {
        const f = await env.STATS.getByName('all').ideaFile(String(b.text ?? '').slice(0, 40));
        return f ? new Response(f.data, { headers: { 'content-type': f.type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } }) : json({ error: 'Příloha už tu není.' }, 404);
      }
      if (!('error' in out) && b?.action === 'reply') {
        const id = String(b.text ?? '').slice(0, 40), text = String(b.note ?? '').trim(), to = await env.STATS.getByName('all').ideaMail(id);
        if (!env.EMAIL) return json({ error: 'Odesílání e-mailů není zapnuté.' }, 501);
        if (!to) return json({ error: 'U nápadu už není e-mail.' }, 404);
        if (text.length < 10 || text.length > 2000) return json({ error: 'Zpráva musí mít 10 až 2 000 znaků.' }, 400);
        try { await env.EMAIL.send({ to, from: { email: MAIL_FROM, name: 'Bzum!' }, replyTo: MAIL_FROM, subject: MAIL_SUBJECT, text }); }
        catch (e) { const code = String((e as { code?: unknown }).code ?? ''); console.error('E-mail', code); return json({ error: /SENDER|NOT_READY/.test(code) ? 'Cloudflare ještě nemá pro hrajbzum.cz zapnuté odesílání (Email Sending).' : `E-mail se nepodařilo odeslat${code ? ` (${code})` : ''}.` }, 502); }
        await env.STATS.getByName('all').replied(id, b.kind === 'ano' ? 1 : b.kind === 'mame' ? 2 : 0);
        return json({ ok: true });
      }
      if (!('error' in out) && b?.action === 'eleven') return json(await elevenVoices(env));
      if (!('error' in out) && b?.action === 'sample') {
        const line = LINES[Number(b.text)], voice = String(b.kind ?? ''), main = `az:${env.AZURE_VOICE}`;
        if (!line || !(voice === 'azure' || Object.keys(EMO).includes(voice) || /^el:[A-Za-z0-9]{8,40}$/.test(voice))) return json({ error: 'Špatný požadavek.' }, 400);
        const r = voice.startsWith('emo-') ? await env.VOICE.getByName('cs').emotion(EMO[voice]!, line) : await env.VOICE.getByName('cs').sample(voice === 'azure' ? main : voice, line, b.sort === 'zive' ? 'zive' : 'naplno');
        return 'data' in r ? new Response(r.data, { headers: { 'content-type': new Uint8Array(r.data, 0, 1)[0] === 0x52 ? 'audio/wav' : 'audio/mpeg' } }) : json(r, 502);
      }
      if (!('error' in out) && b?.action === 'watch') {
        const pid = /^\d{4}$/.test(String(b.text)) ? await env.ROOMS.getByName(String(b.text)).invite() : null;
        return pid ? json({ pid }) : json({ error: 'Tahle hra už skončila.' }, 404);
      }
      return json(out, 'error' in out ? 403 : 200);
    }

    if (url.pathname === '/api/tts' && req.method === 'POST') {
      if (!hasVoice(env)) return json({ error: 'Hlas není nastavený.' }, 501);
      const b = (await req.json().catch(() => null)) as { text?: unknown; code?: unknown; key?: unknown; pid?: unknown; voice?: unknown } | null;
      if (!b || typeof b.text !== 'string' || !b.text.trim() || b.text.length > 300 || !/^\d{4}$/.test(String(b.code))) return json({ error: 'Špatný požadavek.' }, 400);
      // Už namluvená věta nic nestojí, takže z mezipaměti jde rovnou a místnost ani databanka hlasu se nebudí.
      const text = b.text.trim(), want = typeof b.voice === 'string' ? b.voice : '';
      const id = new Request(`${url.origin}/hlas/${await digest(clipId(env, want, text))}`), hit = want ? await caches.default.match(id) : undefined;
      if (hit) return new Response(hit.body, { headers: { 'content-type': hit.headers.get('content-type') ?? 'audio/mpeg', 'x-voice': want } });
      // Hlas smí objednat jen televize s klíčem od živé místnosti. Připojený mobil dostane jen to, co už je nahrané.
      const room = env.ROOMS.getByName(String(b.code)), host = typeof b.key === 'string' && (await room.owns(b.key));
      if (!host && !(typeof b.pid === 'string' && (await room.joined(b.pid)))) return json({ error: 'Neplatná místnost.' }, 403);
      const mp3 = await env.VOICE.getByName('cs').get(text, want, host);
      if (!mp3) return json({ error: (await env.VOICE.getByName('cs').limited()) ? 'Denní limit nových nahrávek je vyčerpaný. Pomůže namluvit všechno dopředu, nebo počkat do zítřka.' : 'Služba s hlasem teď neodpovídá.' }, 503);
      const type = new Uint8Array(mp3.data, 0, 1)[0] === 0x52 ? 'audio/wav' : 'audio/mpeg';
      // Náhradní hlas se neukládá, příště se zase zkusí ten zvolený.
      if (mp3.voice === want) ctx.waitUntil(caches.default.put(id, new Response(mp3.data.slice(0), { headers: { 'content-type': type, 'cache-control': 's-maxage=2592000' } })));
      return new Response(mp3.data, { headers: { 'content-type': type, 'x-voice': mp3.voice } });
    }
    return json({ error: 'Nenalezeno.' }, 404);
  },
} satisfies ExportedHandler<Env>;

// ---------- Místnost: jen přeposílá zprávy mezi TV a mobily ----------
interface Tag { role: 'host' | 'phone' | 'watch'; pid: string }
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

  /** Propustka pro diváka ze statistik. Vlnovku v čísle si mobil sám vymyslet nesmí, takže se za diváka nikdo jiný nevydá. */
  async invite(): Promise<string | null> {
    if (!(await this.ctx.storage.get('key'))) return null;
    const pid = `~${crypto.randomUUID()}`;
    await this.ctx.storage.put(`divak:${pid}`, Date.now());
    return pid;
  }

  joined(pid: string) { return this.phones().some((p) => p.pid === pid); }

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
    const role = q.get('role') === 'host' ? 'host' : q.get('pid')?.startsWith('~') ? 'watch' : 'phone';
    if (role === 'host' && q.get('key') !== key) return refuse(4003, 'Špatný klíč');
    const pid = role === 'host' ? 'host' : (q.get('pid') ?? '');
    if (role === 'watch' && !(await this.ctx.storage.get(`divak:${pid}`))) return refuse(4003, 'Špatný divák');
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
      if (raw.length > 500_000) return;
      const m = JSON.parse(raw) as { all?: { to: string[]; d: unknown }[]; to?: string; d?: unknown };
      // Televize posílá víc zpráv v jednom balíku. Jednotlivě chodí jen ze stránek otevřených před touhle úpravou.
      for (const x of m.all ?? [{ to: [m.to ?? ''], d: m.d }]) for (const pid of x.to) for (const p of this.ctx.getWebSockets(pid)) if (p !== ws) this.send(p, x.d);
      return;
    }
    if (role === 'watch') return; // divák se jen dívá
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
    return this.ctx.getWebSockets().filter((w) => w.readyState === 1).map((ws) => ({ ws, ...(ws.deserializeAttachment() as Tag) })).filter((p) => p.role !== 'host');
  }
  private send(ws: WebSocket | undefined, d: unknown) { try { ws?.send(JSON.stringify(d)); } catch { /* právě se odpojil */ } }
  private flooding(pid: string) {
    const now = Date.now(), r = this.rate.get(pid);
    if (!r || now - r.at > 1000) { this.rate.set(pid, { n: 1, at: now }); return false; }
    return ++r.n > 25;
  }
}

/** Stav namluvení dopředu. */
export interface Job {
  voice: string; origin: string; on: boolean; at: number;
  total: number; chars: number; done: number; doneChars: number;
  /** Co se opravdu koupilo a jak dlouho to trvalo. */
  bought: number; boughtChars: number; ms: number;
  stopAt: number; day: string; today: number; bad: number; note: string; price: number;
}
/** Bezplatný Cloudflare povolí 50 dotazů ven na jedno spuštění. */
const PER_ALARM = 40, SAMPLE = 100, CLIPS_PER_DAY = 25_000;

/** Pod čím je věta uložená v databance i v mezipaměti. */
/** Hlasy ke zkoušce emocí. Ethan a Olivia emoce umějí, česky ale mluví jako cizinci. */
const EMO: Record<string, string> = { 'emo-grant': 'cs-CZ-Grant:MAI-Voice-2.1', 'emo-harper': 'cs-CZ-Harper:MAI-Voice-2.1', 'emo-ethan': 'en-US-Ethan:MAI-Voice-2.1', 'emo-olivia': 'en-US-Olivia:MAI-Voice-2.1' };
/** Klíč nahrávky. Slovo „eleven_v3“ u ostatních hlasů je jen pozůstatek: kdyby zmizelo, musely by se všechny hotové nahrávky koupit znovu. */
const clipId = (env: Env, voice: string, text: string) => (voice.startsWith('gm:') ? `g1|${voice}|${text}` : voice.startsWith('el:') ? `e1|${voice}|${env.ELEVENLABS_MODEL}|${env.ELEVENLABS_STYLE === 'zive' ? 'zive' : 'naplno'}|${text}` : `3|${voice}|eleven_v3|${text}`);
const digest = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Porovnání hesla, které neprozradí, kolik znaků sedí. */
async function same(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(s))));
  const p = new Uint8Array(x!), q = new Uint8Array(y!);
  let d = 0; for (let i = 0; i < p.length; i++) d |= p[i]! ^ q[i]!;
  return d === 0 && b.length > 0;
}

// ---------- Hlas: každá věta se u poskytovatele koupí jen jednou ----------
export class Voice extends DurableObject<Env> {
  private pending = new Map<string, Promise<ArrayBuffer | null>>();
  private texts: string[] | null = null;
  private misses: number[] = [];
  private empty = '';
  private rest = 0;
  private elRest = 0;
  /** Den, kdy došel denní limit nových nahrávek. */
  limited() { return this.empty === new Date().toISOString().slice(0, 10); }

  /** Zkouška pro správce: stejná věta s nařízenou emocí. Do hry se nepouští a má vlastní klíč, takže nic nepřepíše. */
  async emotion(name: string, text: string): Promise<{ data: ArrayBuffer } | { error: string }> {
    const style = AZURE_STYLE[toneOf(text)], id = `z1|${name}|${style}|${text}`, hit = this.ctx.storage.sql.exec<{ mp3: ArrayBuffer }>('SELECT mp3 FROM clips WHERE id = ?', id).toArray()[0];
    if (hit) return { data: hit.mp3 };
    const res = await this.azure(name, text, style).catch(() => null);
    if (!res?.ok) return { error: `Azure emoci „${style}“ u tohoto hlasu odmítl (${res ? `${res.status} ${(await res.text()).slice(0, 160)}` : 'neodpovídá'}).` };
    const data = await res.arrayBuffer();
    if (data.byteLength < 1000) return { error: `Azure u emoce „${style}“ vrátil prázdnou nahrávku.` };
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO clips VALUES (?, ?)', id, data);
    this.ctx.storage.sql.exec('INSERT INTO usage VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET chars = chars + excluded.chars', new Date().toISOString().slice(0, 10), text.length);
    return { data };
  }
  /** Jedna věta ukázky pro správce. Nahrává se stejně jako ve hře, takže když se hlas pustí do hry, je už hotová. */
  async sample(voice: string, text: string, style: 'zive' | 'naplno'): Promise<{ data: ArrayBuffer } | { error: string }> {
    const id = clipId({ ...this.env, ELEVENLABS_STYLE: style }, voice, text), hit = this.ctx.storage.sql.exec<{ mp3: ArrayBuffer }>('SELECT mp3 FROM clips WHERE id = ?', id).toArray()[0];
    if (hit) return { data: hit.mp3 };
    if (!voice.startsWith('el:')) { const data = await this.clip(voice, text, true); return data ? { data } : { error: 'Hlas z Azure teď neodpovídá.' }; }
    if (!this.env.ELEVENLABS_API_KEY) return { error: 'V Cloudflare chybí klíč ELEVENLABS_API_KEY.' };
    const res = await this.eleven(voice.slice(3), text, style).catch(() => null);
    if (!res?.ok) return { error: await elevenError(res) };
    const data = await res.arrayBuffer();
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO clips VALUES (?, ?)', id, data);
    return { data };
  }

  /** Kolik znaků nových nahrávek se koupilo v posledních dnech. */
  usage() {
    const sql = this.ctx.storage.sql;
    return { limit: Number(this.env.TTS_DAILY_CHARS || 15000), today: new Date().toISOString().slice(0, 10), days: sql.exec<{ day: string; chars: number }>('SELECT day, chars FROM usage ORDER BY day DESC LIMIT 14').toArray(), clips: sql.exec<{ n: number }>('SELECT count(*) AS n FROM clips').toArray()[0]!.n };
  }

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS clips (id TEXT PRIMARY KEY, mp3 BLOB NOT NULL)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, chars INTEGER NOT NULL)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS usage_el (day TEXT PRIMARY KEY, chars INTEGER NOT NULL)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS job (id INTEGER PRIMARY KEY, state TEXT NOT NULL)');
  }

  async get(text: string, want: string, buy: boolean): Promise<{ data: ArrayBuffer; voice: string } | null> {
    const list = await voices(this.env);
    const main = list.find((v) => v.id === want) ?? list[0], first = main?.id;
    if (!first) return null;
    // Když zvolený hlas zrovna nejde, zkusí se záložní od Azure: žena za ženu, muž za muže, aby seděl k postavě ve studiu.
    const spare = list.find((v) => v.id.startsWith('az:') && !!v.her === !!main?.her)?.id, last = list.find((v) => v.id === (main?.her ? 'az:cs-CZ-VlastaNeural' : 'az:cs-CZ-AntoninNeural'))?.id;
    for (const voice of new Set([first, spare, last])) {
      if (!voice) continue;
      const data = await this.clip(voice, text, buy);
      if (data) return { data, voice };
    }
    return null;
  }

  private clip(voice: string, text: string, buy: boolean): Promise<ArrayBuffer | null> {
    const id = this.id(voice, text);
    const hit = this.ctx.storage.sql.exec<{ mp3: ArrayBuffer }>('SELECT mp3 FROM clips WHERE id = ?', id).toArray()[0];
    if (hit) return Promise.resolve(hit.mp3);
    let job = this.pending.get(id);
    if (!job && !buy) return Promise.resolve(null);
    if (!job) {
      job = this.make(id, voice, text).catch((err) => { console.error('TTS', err); return null; }).finally(() => this.pending.delete(id));
      this.pending.set(id, job);
    }
    return job;
  }

  private async make(id: string, voice: string, text: string): Promise<ArrayBuffer | null> {
    const day = new Date().toISOString().slice(0, 10);
    const sql = this.ctx.storage.sql;
    const el = voice.startsWith('el:'), cost = el ? perform(text, this.env.ELEVENLABS_STYLE !== 'zive').length : text.length;
    // Karel je dražší, proto má vlastní strop. Když dojde nebo účet odmítá, mluví rovnou záložní hlas.
    if (el && (Date.now() < this.elRest || (sql.exec<{ chars: number }>('SELECT chars FROM usage_el WHERE day = ?', day).toArray()[0]?.chars ?? 0) + cost > Number(this.env.ELEVENLABS_DAILY_CHARS || 50000))) return null;
    const spent = sql.exec<{ chars: number }>('SELECT chars FROM usage WHERE day = ?', day).toArray()[0]?.chars ?? 0;
    if (!el && spent + text.length > Number(this.env.TTS_DAILY_CHARS || 15000)) { this.empty = day; console.warn('Denní limit znaků je vyčerpaný.'); return null; }
    const name = voice.slice(3);
    if (voice.startsWith('gm:') && Date.now() < this.rest) return null; // Google hlásí vyčerpaný limit, chvíli se nezkouší
    const began = Date.now(), order = () => (voice.startsWith('gm:') ? this.gemini(name, text) : voice.startsWith('el:') ? this.eleven(name, text) : this.azure(name, text));
    let res = await order();
    // Přechodnou chybu (přetížená služba) hned zkusíme znovu, ať větu nemusí říkat náhradní hlas.
    if (!res.ok && (el || voice.startsWith('az:')) && (res.status === 429 || res.status >= 500) && Date.now() - began < 2500) { await res.body?.cancel(); await new Promise((ok) => setTimeout(ok, 300)); res = await order(); }
    if (res.status === 429 && voice.startsWith('gm:')) this.rest = Date.now() + 60_000;
    if (el && [401, 402, 403, 404].includes(res.status)) this.elRest = Date.now() + 600_000;
    if (!res.ok) { console.error('TTS', voice, res.status, (await res.text()).slice(0, 300)); return null; }
    sql.exec(`INSERT INTO ${el ? 'usage_el' : 'usage'} VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET chars = chars + excluded.chars`, day, cost);
    const mp3 = await res.arrayBuffer();
    if (mp3.byteLength < 1000) return null;
    if (mp3.byteLength < 1_900_000) sql.exec('INSERT OR REPLACE INTO clips VALUES (?, ?)', id, mp3);
    // Nahrávky od Googlu jsou nekomprimované, proto se drží jen posledních pár tisíc.
    if (voice.startsWith('gm:') && Math.random() < 0.05) sql.exec("DELETE FROM clips WHERE id IN (SELECT id FROM clips WHERE id LIKE 'g1|%' ORDER BY rowid DESC LIMIT -1 OFFSET 2500)");
    return mp3;
  }

  // ---------- namluvení dopředu ----------
  private load(): Job | null {
    const r = this.ctx.storage.sql.exec<{ state: string }>('SELECT state FROM job WHERE id = 1').toArray()[0];
    return r ? (JSON.parse(r.state) as Job) : null;
  }
  private save(j: Job) { this.ctx.storage.sql.exec('INSERT OR REPLACE INTO job VALUES (1, ?)', JSON.stringify(j)); }
  private has(id: string) { return this.ctx.storage.sql.exec('SELECT 1 FROM clips WHERE id = ?', id).toArray().length > 0; }
  private id(voice: string, text: string) { return clipId(this.env, voice, text); }
  private async list(origin: string): Promise<string[]> {
    if (!this.texts) {
      const res = await this.env.ASSETS.fetch(`${origin}/otazky.json`);
      if (!res.ok) throw new Error('Nepodařilo se načíst otázky.');
      this.texts = script((await res.json()) as BankFile);
    }
    return this.texts;
  }

  async batch(password: string, action: string, voice: string, origin: string): Promise<Job | { error: string } | { none: true }> {
    this.misses = this.misses.filter((t) => Date.now() - t < 600_000);
    if (this.misses.length >= 10) return { error: 'Příliš mnoho pokusů. Zkus to za deset minut.' };
    if (!(await same(password, this.env.ADMIN_PASSWORD ?? ''))) { this.misses.push(Date.now()); return { error: 'Heslo nesedí.' }; }
    let j = this.load();
    if (action === 'start') {
      if (!AZURE_VOICES.some((v) => v.id === voice)) return { error: 'Dopředu se dá namluvit jen hlas z Azure.' };
      if (!this.env.AZURE_SPEECH_KEY) return { error: 'V Cloudflare chybí klíč AZURE_SPEECH_KEY.' };
      this.texts = null;
      const texts = await this.list(origin), sum = texts.reduce((n, t) => n + t.length, 0), left = texts.filter((t) => !this.has(this.id(voice, t)));
      const leftChars = left.reduce((n, t) => n + t.length, 0);
      const resume = j && j.voice === voice && j.chars === sum ? j : null;
      // Napoprvé jen vzorek: teprve po něm je vidět skutečná rychlost a že zvuk sedí.
      j = { voice, origin, on: true, at: 0, total: texts.length, chars: sum, done: texts.length - left.length, doneChars: sum - leftChars, bought: resume?.bought ?? 0, boughtChars: resume?.boughtChars ?? 0, ms: resume?.ms ?? 0, stopAt: resume && resume.bought >= SAMPLE ? 0 : SAMPLE, day: resume?.day ?? '', today: resume?.today ?? 0, bad: 0, note: '', price: price(voice) };
      this.save(j);
      await this.ctx.storage.setAlarm(Date.now() + 50);
    } else if (action === 'stop' && j) {
      j.on = false; j.note = 'Pozastaveno.'; this.save(j);
    }
    if (!j) return { none: true };
    // Pojistka: kdyby se budík po výpadku ztratil, otevření panelu práci zase rozjede.
    if (j.on && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 50);
    return j;
  }

  async alarm() {
    const j = this.load();
    if (!j?.on) return;
    const stop = (note: string) => { const now = this.load(); if (now) { now.on = false; now.note = note; this.save(now); } };
    const day = new Date().toISOString().slice(0, 10);
    if (j.day !== day) { j.day = day; j.today = 0; }
    // Bezplatný Cloudflare dovolí 100 000 zápisů denně a po vyčerpání by nešly ani místnosti. Proto velká rezerva.
    if (j.today >= CLIPS_PER_DAY) { j.note = 'Dnešní díl je hotový, pokračuje se samo po půlnoci.'; this.save(j); await this.ctx.storage.setAlarm(Date.parse(`${day}T00:00:00Z`) + 86_400_000 + 120_000); return; }
    if (this.ctx.storage.sql.databaseSize > 900_000_000) return stop('Úložiště na Cloudflare je skoro plné, dál se nenahrává.');
    let texts: string[];
    try { texts = await this.list(j.origin); } catch { return stop('Nepodařilo se načíst otázky.'); }

    const todo: string[] = [], quota = Math.min(PER_ALARM, j.stopAt ? j.stopAt - j.bought : PER_ALARM);
    let at = j.at;
    while (at < texts.length && todo.length < quota) { const t = texts[at++]!; if (!this.has(this.id(j.voice, t))) todo.push(t); }
    const t0 = Date.now(), name = j.voice.slice(3);
    let made = 0, chars = 0, bad = 0, status = 0;
    const work = [...todo];
    const one = async () => {
      for (let t = work.shift(); t !== undefined && status === 0; t = work.shift()) {
        const res = await this.azure(name, t).catch(() => null);
        if (res && (res.status === 401 || res.status === 403 || res.status === 429)) { await res.body?.cancel(); status = res.status; return; }
        const mp3 = res?.ok ? await res.arrayBuffer().catch(() => null) : (await res?.body?.cancel(), null);
        if (!mp3 || mp3.byteLength < 1000 || mp3.byteLength > 1_900_000) { bad++; continue; }
        this.ctx.storage.sql.exec('INSERT OR REPLACE INTO clips VALUES (?, ?)', this.id(j.voice, t), mp3);
        made++; chars += t.length;
      }
    };
    await Promise.all(Array.from({ length: 5 }, one));

    // Mezitím mohl někdo práci zastavit, proto se vypínač čte znovu.
    j.on = this.load()?.on ?? false;
    j.bought += made; j.boughtChars += chars; j.today += made; j.done += made; j.doneChars += chars; j.ms += Date.now() - t0;
    j.bad = made ? 0 : j.bad + 1;
    // Po odmítnutí se dávka zkusí znovu od začátku; hotové věty se přeskočí zadarmo.
    if (!status) j.at = at;
    if (j.on) j.note = '';
    const end = !status && at >= texts.length;
    if (status === 401 || status === 403) { j.on = false; j.note = 'Azure odmítl klíč. Buď nesedí klíč či oblast, nebo skončil kredit.'; }
    else if (end) { j.on = false; j.note = j.done >= j.total ? 'Všechno je namluvené.' : `Hotovo, jen ${j.total - j.done} vět se nepovedlo. Spusť to znovu a doplní se.`; }
    else if (todo.length && j.bad >= 5) { j.on = false; j.note = status === 429 ? 'Azure hlásí příliš mnoho požadavků. Zkus to později.' : 'Azure opakovaně nevrátil nahrávku. Zkus to později.'; }
    else if (j.stopAt && j.bought >= j.stopAt) { j.on = false; j.stopAt = 0; j.note = 'Vzorek je hotový. Když zní dobře, pokračuj.'; }
    this.save(j);
    if (j.on) await this.ctx.storage.setAlarm(Date.now() + (status === 429 ? 30_000 : 300));
  }

  /** Gemini TTS: styl jde zvlášť od textu, vrací se WAV. */
  private async gemini(voice: string, text: string): Promise<Response> {
    const e = this.env;
    const res = await fetch(`${e.GEMINI_TEST_URL ?? 'https://generativelanguage.googleapis.com'}/v1beta/interactions`, {
      method: 'POST',
      headers: { 'x-goog-api-key': e.GEMINI_API_KEY!, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: e.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts',
        input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: `${HOST_STYLE}. ${ACTING[toneOf(text)]}` }] }] }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice }] },
      }),
    });
    if (!res.ok) return res;
    const d = (await res.json()) as { steps?: { type?: string; content?: { type?: string; data?: string }[] }[] };
    const b64 = (d.steps ?? []).filter((x) => x.type === 'model_output').flatMap((x) => x.content ?? []).filter((x) => x.type === 'audio' && x.data).at(-1)?.data;
    return b64 ? new Response(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))) : new Response('bez zvuku', { status: 502 });
  }
  private async eleven(voice: string, text: string, style = this.env.ELEVENLABS_STYLE) {
    const e = this.env, model = e.ELEVENLABS_MODEL ?? 'eleven_v4', plays = /v[34]/.test(model), full = style !== 'zive';
    const ask = (settings: boolean) => fetch(`${elevenUrl(e)}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': e.ELEVENLABS_API_KEY!.trim(), 'content-type': 'application/json' },
      // Nízká stabilita pustí hlas dál od klidné předlohy, ze které vznikl. Bez ní zní i pokyn „nadšeně“ jako čtení.
      body: JSON.stringify({ text: plays ? perform(text, full) : text, model_id: model, ...(plays ? { language_code: 'cs' } : {}), ...(plays && settings ? { voice_settings: { stability: full ? 0 : 0.5 } } : {}) }),
    });
    const res = await ask(true);
    return res.status === 400 || res.status === 422 ? ask(false) : res;
  }
  private azure(voice: string, text: string, style = '') {
    const e = this.env;
    const esc = text.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
    // Nové hlasy MAI si tempo a důraz řídí samy, starším pomůže živější tempo.
    const body = style ? `<mstts:express-as style="${style}">${esc}</mstts:express-as>` : voice.includes('MAI-') ? esc : `<prosody rate="+7%" pitch="${text.endsWith('!') ? '+4%' : '+0%'}">${esc}</prosody>`;
    return fetch(`${e.AZURE_TEST_URL ?? `https://${e.AZURE_SPEECH_REGION}.tts.speech.microsoft.com`}/cognitiveservices/v1`, {
      method: 'POST',
      headers: { 'Ocp-Apim-Subscription-Key': e.AZURE_SPEECH_KEY!, 'content-type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'user-agent': 'bzum' },
      body: `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis"${style ? ' xmlns:mstts="http://www.w3.org/2001/mstts"' : ''} xml:lang="cs-CZ"><voice name="${voice}">${body}</voice></speak>`,
    });
  }
}
