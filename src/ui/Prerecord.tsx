// Namluvit všechno dopředu: jednou se nahraje celá banka a další hry už skoro nic nestojí. Práce běží na serveru.
import { useEffect, useRef, useState } from 'react';
import { SAMPLE } from '../game/sample.ts';
import { AZURE_STYLE, perform, toneOf } from '../game/tone.ts';

interface Job { voice: string; on: boolean; total: number; chars: number; done: number; doneChars: number; bought: number; boughtChars: number; ms: number; note: string; price: number }
const n = (x: number) => Math.round(x).toLocaleString('cs-CZ');
const usd = (chars: number, price: number) => ((chars * price) / 1e6).toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Voice = { id: string; name: string };
/** Ukázku smí objednat jen založená místnost, stejně jako hlas ve hře. */
let room: Promise<{ code: string; key: string }> | null = null;
const getRoom = () => (room ??= fetch('/api/rooms', { method: 'POST' }).then((r) => (r.ok ? r.json() : Promise.reject())).catch((e) => { room = null; throw e; }));

interface Use { limit: number; today: string; days: { day: string; chars: number }[]; clips: number }
/** Kolik z denního limitu nových nahrávek už je pryč. */
export function VoiceUse({ pass }: { pass: string }) {
  const [u, setU] = useState<Use | null>(null), [err, setErr] = useState('');
  useEffect(() => {
    let on = true;
    fetch('/api/statistiky', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pass, action: 'voice' }) }).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: Use) => { if (on) setU(d); }, () => { if (on) setErr('Údaje o limitu se nepodařilo načíst.'); });
    return () => { on = false; };
  }, [pass]);
  if (!u) return <section><h2>Denní limit hlasu</h2><p className={err ? 'err' : ''}>{err || 'Načítám…'}</p></section>;
  const used = u.days.find((d) => d.day === u.today)?.chars ?? 0, part = u.limit ? used / u.limit : 0, before = u.days.filter((d) => d.day !== u.today && d.chars > 0).slice(0, 7);
  const zero = new Date(`${u.today}T00:00:00Z`); zero.setUTCDate(zero.getUTCDate() + 1);
  return (
    <section className="voiceuse"><h2>Denní limit hlasu</h2>
      <div className={`meter ${part > 0.8 ? 'full' : ''}`}><i style={{ width: `${Math.min(100, part * 100)}%` }} /></div>
      <p><b>Dnes {n(used)} z {n(u.limit)} znaků, {part > 0 && part < 0.01 ? 'méně než 1' : n(part * 100)} %.</b> {part >= 0.99 ? 'Limit je vyčerpaný, nové věty se do obnovení nenamluví.' : `Zbývá ${n(u.limit - used)}.`} Obnoví se v {zero.toLocaleTimeString('cs-CZ', { hour: 'numeric', minute: '2-digit' })}.</p>
      <p>Počítají se jen věty, které se namlouvají poprvé. Uložených nahrávek je {n(u.clips)} a ty se přehrávají zdarma.</p>
      {before.length > 0 && <dl className="usedays">{before.map((d) => <div key={d.day}><dt>{new Date(`${d.day}T12:00:00Z`).toLocaleDateString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric' })}</dt><dd>{n(d.chars)} znaků</dd></div>)}</dl>}
    </section>
  );
}

const post = (body: object) => fetch('/api/statistiky', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
/** Porovnání: stejné věty ze hry řekne hlas z ElevenLabs a dnešní Grant. */
export function VoiceTest({ pass }: { pass: string }) {
  const [info, setInfo] = useState<{ key: boolean; live: boolean; voices: { id: string; name: string }[]; error?: string } | null>(null);
  const [voice, setVoice] = useState(''), [at, setAt] = useState<{ who: string; i: number } | null>(null), [err, setErr] = useState('');
  const [style, setStyle] = useState<'naplno' | 'zive'>('naplno'), run = useRef(0), sound = useRef<HTMLAudioElement | null>(null), clips = useRef(new Map<string, string>());
  useEffect(() => {
    let on = true;
    void post({ password: pass, action: 'eleven' }).then((r) => r.json()).then((d) => { if (on && d.voices) { setInfo(d); setVoice(d.voices[0]?.id ?? ''); } }).catch(() => {});
    return () => { on = false; run.current++; sound.current?.pause(); };
  }, [pass]);
  const stop = () => { run.current++; sound.current?.pause(); setAt(null); };
  const load = async (who: string, i: number) => {
    const key = `${who}|${who === 'azure' ? '' : style}|${i}`, hit = clips.current.get(key);
    if (hit) return hit;
    const r = await post({ password: pass, action: 'sample', kind: who, sort: style, text: String(i) });
    if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Ukázku se nepodařilo načíst.');
    const url = URL.createObjectURL(await r.blob()); clips.current.set(key, url); return url;
  };
  const play = async (who: string, from: number, to: number) => {
    stop(); setErr('');
    // iPhone pustí zvuk jen z klepnutí, proto se pro celou ukázku používá jeden přehrávač.
    const me = run.current, a = (sound.current ??= new Audio());
    a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='; void a.play().catch(() => {});
    try {
      for (let i = from; i <= to; i++) {
        setAt({ who, i });
        const url = await load(who, i); if (me !== run.current) return;
        if (i < to) void load(who, i + 1).catch(() => {});
        await new Promise<void>((ok, no) => { a.onended = () => ok(); a.onpause = () => { if (me !== run.current) ok(); }; a.onerror = () => no(new Error('Nahrávka nejde přehrát.')); a.src = url; a.play().catch(no); });
        if (me !== run.current) return;
        await new Promise((ok) => setTimeout(ok, 350)); if (me !== run.current) return;
      }
      setAt(null);
    } catch (e) { if (me === run.current) { setErr((e as Error).message); setAt(null); } }
  };
  if (!info) return null;
  const last = SAMPLE.length - 1, size = SAMPLE.reduce((s, t) => s + perform(t, style === 'naplno').length, 0);
  return (
    <section className="voicetest"><h2>Ukázka hlasů z ElevenLabs</h2>
      {!info.key ? <p>Klíč z ElevenLabs zatím není nastavený. V Cloudflare ho přidej jako Secret <b>ELEVENLABS_API_KEY</b>. Do hry se tím nic nepustí.</p> : info.error ? <p className="err" role="alert">{info.error}</p> : !info.voices.length ? <p>Na účtu nejsou žádné hlasy. V ElevenLabs si je přidej do My Voices.</p> : <>
        <p>{info.live ? 'Ve hře je na výběr Karel, výchozí je Grant.' : 'Hráči pořád slyší Granta, tohle je jen pro tebe.'} Celá ukázka stojí asi {n(size)} znaků z tvého účtu, ale jen poprvé. Každý hlas a projev se platí zvlášť.</p>
        <div className="pickvoice"><label>Hlas<select value={voice} onChange={(e) => { stop(); setErr(''); setVoice(e.target.value); }}>{info.voices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label></div>
        <div className="seg">{([['naplno', 'Naplno'], ['zive', 'Živě']] as const).map(([k, t]) => <button key={k} aria-pressed={style === k} onClick={() => { stop(); setErr(''); setStyle(k); }}>{t}</button>)}</div>
        <div className="tests"><button onClick={() => void play(voice, 0, last)}>Přehrát ElevenLabs</button><button onClick={() => void play('azure', 0, last)}>Přehrát Granta</button><button onClick={stop} disabled={!at}>Zastavit</button></div>
        <ol>{SAMPLE.map((t, i) => <li key={t} className={at?.i === i ? 'on' : ''}><span>{t}</span><button aria-label={`ElevenLabs: ${t}`} aria-pressed={at?.i === i && at.who !== 'azure'} onClick={() => void play(voice, i, i)}>Nový</button><button aria-label={`Grant: ${t}`} aria-pressed={at?.i === i && at.who === 'azure'} onClick={() => void play('azure', i, i)}>Grant</button></li>)}</ol>
      </>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}

const MOOD: Record<string, string> = { excited: 'nadšeně', joyful: 'radostně', whispering: 'šeptem', curious: 'zvědavě', happy: 'vesele', sad: 'smutně', friendlycheerful: 'přátelsky' };
/** Zkouška, jestli jde emoce nařídit. Slyší ji jen správce, do hry nic nepouští. */
export function EmotionTest({ pass }: { pass: string }) {
  const [at, setAt] = useState<{ who: string; i: number } | null>(null), [err, setErr] = useState(''), run = useRef(0), sound = useRef<HTMLAudioElement | null>(null);
  const stop = () => { run.current++; sound.current?.pause(); setAt(null); };
  useEffect(() => () => { run.current++; sound.current?.pause(); }, []);
  const play = async (who: string, i: number) => {
    stop(); setErr(''); setAt({ who, i });
    // iPhone pustí zvuk jen z klepnutí, proto se přehrávač rozběhne hned a nahrávka se doplní.
    const me = run.current, a = (sound.current ??= new Audio());
    a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='; void a.play().catch(() => {});
    try {
      const r = await post({ password: pass, action: 'sample', kind: who, text: String(i) });
      if (me !== run.current) return;
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Ukázku se nepodařilo načíst.');
      a.onended = () => { if (me === run.current && a.ended) setAt(null); }; a.src = URL.createObjectURL(await r.blob()); await a.play();
    } catch (e) { if (me === run.current) { setErr((e as Error).message); setAt(null); } }
  };
  const WHO = [['azure', 'Dnes'], ['emo-grant', 'S emocí'], ['emo-ethan', 'Ethan']] as const;
  return (
    <section className="voicetest emotest"><h2>Zkouška emocí</h2>
      <p>Porovnej u každé věty Granta, jak mluví dnes, a Granta s nařízenou emocí. Ethan emoce umí určitě, ale česky mluví jako cizinec. Hráči z toho nic neslyší. Celá zkouška vyjde do dvou korun, a to jen poprvé.</p>
      <ol>{SAMPLE.map((t, i) => <li key={t} className={at?.i === i ? 'on' : ''}><span>{t}<small>{MOOD[AZURE_STYLE[toneOf(t)]]}</small></span><div>{WHO.map(([k, name]) => <button key={k} aria-label={`${name}: ${t}`} aria-pressed={at?.i === i && at.who === k} onClick={() => void play(k, i)}>{name}</button>)}</div></li>)}</ol>
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}

/** Namluvení celé banky dopředu. Je na stránce statistik, aby nepřekáželo ve hře. */
export function Prerecord({ pass }: { pass: string }) {
  const [voices, setVoices] = useState<Voice[] | null>(null);
  const [voice, setVoice] = useState('');
  const [job, setJob] = useState<Job | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const live = useRef(true), sound = useRef<HTMLAudioElement | null>(null);
  const ask = async (action: 'status' | 'start' | 'stop') => {
    setBusy(true);
    try {
      const res = await fetch('/api/namluvit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pass, action, voice }) });
      const d = (await res.json()) as Job & { error?: string; none?: boolean };
      if (!live.current) return null;
      if (d.error) { setErr(d.error); return null; }
      setErr(''); const j = d.none ? null : d; setJob(j); return j;
    } catch { if (live.current) setErr('Server neodpovídá, zkus to znovu.'); return null; } finally { if (live.current) setBusy(false); }
  };
  useEffect(() => {
    live.current = true;
    void (async () => {
      const c = (await fetch('/api/config').then((r) => r.json()).catch(() => ({}))) as { voices?: Voice[] };
      const list = (c.voices ?? []).filter((v) => v.id.startsWith('az:')), j = await ask('status');
      if (!live.current) return;
      setVoices(list); setVoice(list.find((v) => v.id === j?.voice)?.id ?? list[0]?.id ?? '');
    })();
    return () => { live.current = false; sound.current?.pause(); };
  }, []);
  useEffect(() => {
    if (!job?.on) return;
    const t = setInterval(() => void ask('status'), 4000);
    return () => clearInterval(t);
  }, [job?.on, voice]);
  const sample = async () => {
    sound.current?.pause(); setPlaying(true);
    try {
      const res = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(await getRoom()), voice, text: 'Dobrý večer, dámy a pánové! Vítejte u kvízu. Kdo má dneska rychlejší prsty než ostatní?' }) });
      if (!res.ok || res.headers.get('x-voice') !== voice) throw new Error();
      const a = (sound.current = new Audio(URL.createObjectURL(await res.blob())));
      setErr(''); await a.play();
    } catch { if (live.current) setErr('Tenhle hlas teď nejde přehrát.'); } finally { if (live.current) setPlaying(false); }
  };
  const mine = job && job.voice === voice ? job : null, left = mine ? mine.chars - mine.doneChars : 0, all = !!mine && mine.done >= mine.total;
  const pace = mine && mine.boughtChars ? (mine.ms + mine.bought * 8) / mine.boughtChars : 0, nameOf = (id: string) => voices?.find((v) => v.id === id)?.name.split(',')[0] ?? 'jiný hlas';
  return (
    <section className="prerec"><h2>Namluvit hlas dopředu</h2>
      <p>Nahraje všechny otázky a hlášky najednou, takže moderátor ve hře nečeká. S nejlepším hlasem to celé vyjde zhruba na 25 $ z kreditu na Azure. Jiný hlas znamená nové nahrávání a novou platbu.</p>
      {!voices ? <p>Načítám hlasy…</p> : !voices.length ? <p>Dopředu se dají namluvit jen hlasy z Azure a ten teď není připojený.</p> : <>
        <div className="pickvoice">
          <label>Hlas<select value={voice} onChange={(e) => { sound.current?.pause(); setVoice(e.target.value); setErr(''); }}>{voices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
          <button onClick={() => void sample()} disabled={playing}>{playing ? 'Připravuji…' : 'Přehrát ukázku'}</button>
        </div>
        {mine ? (
          <>
            <div className="meter"><i style={{ width: `${(mine.doneChars / mine.chars) * 100}%` }} /></div>
            <p>Namluveno {n(mine.done)} z {n(mine.total)} vět. Zatím to stálo asi {usd(mine.boughtChars, mine.price)} $.{!all && ` Zbývá asi ${usd(left, mine.price)} $${pace ? ` a ${left * pace < 5_400_000 ? `${n(Math.max(1, (left * pace) / 60000))} minut` : `${((left * pace) / 3_600_000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} hodin`}` : ''}.`}</p>
            {mine.note && <p className="note">{mine.note}</p>}
          </>
        ) : <p>Nejdřív se namluví vzorek sta vět, nejvýš za 0,20 $, a pak se to samo zastaví.</p>}
        {job && !mine && job.on && <p className="note">Právě se nahrává {nameOf(job.voice)}. Spuštěním tohohle hlasu se to zastaví.</p>}
        {mine?.on ? <button disabled={busy} onClick={() => void ask('stop')}>Pozastavit</button> : !all && <button onClick={() => void ask('start')} disabled={busy}>{mine ? 'Pokračovat' : 'Namluvit vzorek'}</button>}
        {mine?.on && <p>Běží to na serveru, stránku můžeš klidně zavřít.</p>}
      </>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
