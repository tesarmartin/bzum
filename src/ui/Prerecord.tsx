// Namluvit všechno dopředu: jednou se nahraje celá banka a další hry už skoro nic nestojí. Práce běží na serveru.
import { useEffect, useRef, useState } from 'react';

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
