// Namluvit všechno dopředu: jednou se nahraje celá banka a další hry už skoro nic nestojí. Práce běží na serveru.
import { useEffect, useRef, useState } from 'react';

interface Job { voice: string; on: boolean; total: number; chars: number; done: number; doneChars: number; bought: number; boughtChars: number; ms: number; note: string; price: number }
const n = (x: number) => Math.round(x).toLocaleString('cs-CZ');
const usd = (chars: number, price: number) => ((chars * price) / 1e6).toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function Prerecord({ voice, name }: { voice: string; name: string }) {
  const [pass, setPass] = useState('');
  const [job, setJob] = useState<Job | null>(null);
  const [inside, setInside] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const ask = async (action: 'status' | 'start' | 'stop') => {
    setBusy(true);
    try {
      const res = await fetch('/api/namluvit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pass, action, voice }) });
      const d = (await res.json()) as Job & { error?: string; none?: boolean };
      if (!live.current) return;
      if (d.error) { setErr(d.error); return; }
      setErr(''); setInside(true); setJob(d.none ? null : d);
    } catch { if (live.current) setErr('Server neodpovídá, zkus to znovu.'); } finally { if (live.current) setBusy(false); }
  };
  useEffect(() => {
    if (!job?.on) return;
    const t = setInterval(() => void ask('status'), 4000);
    return () => clearInterval(t);
  }, [job?.on]);
  if (!voice.startsWith('az:')) return null;
  const mine = job && job.voice === voice ? job : null, left = mine ? mine.chars - mine.doneChars : 0, all = !!mine && mine.done >= mine.total;
  const pace = mine && mine.boughtChars ? (mine.ms + mine.bought * 8) / mine.boughtChars : 0;
  return (
    <div className="prerec">
      <h3>Namluvit všechno dopředu</h3>
      {!inside ? (
        <form onSubmit={(e) => { e.preventDefault(); void ask('status'); }}>
          <p>Nahraje celou banku najednou, další hry pak skoro nic nestojí. Zadej heslo správce, které máš v Cloudflare jako ADMIN_PASSWORD.</p>
          <input type="password" value={pass} autoComplete="off" aria-label="Heslo správce" placeholder="Heslo správce" onChange={(e) => setPass(e.target.value)} />
          <button disabled={!pass || busy}>Odemknout</button>
        </form>
      ) : (
        <>
          {mine ? (
            <>
              <div className="meter"><i style={{ width: `${(mine.doneChars / mine.chars) * 100}%` }} /></div>
              <p>Namluveno {n(mine.done)} z {n(mine.total)} vět. Zatím to stálo asi {usd(mine.boughtChars, mine.price)} $.{!all && ` Zbývá asi ${usd(left, mine.price)} $${pace ? ` a ${left * pace < 5_400_000 ? `${n(Math.max(1, (left * pace) / 60000))} minut` : `${((left * pace) / 3_600_000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} hodin`}` : ''}.`}</p>
              {mine.note && <p className="note">{mine.note}</p>}
            </>
          ) : <p>Hlas {name} zatím nahraný není. Nejdřív se namluví vzorek sta vět, nejvýš za 0,20 $, a pak se to zastaví.</p>}
          {job && !mine && job.on && <p className="note">Právě se nahrává jiný hlas. Spuštěním tohohle se ten první zastaví.</p>}
          {mine?.on ? <button disabled={busy} onClick={() => void ask('stop')}>Pozastavit</button> : !all && <button onClick={() => void ask('start')} disabled={busy}>{mine ? 'Pokračovat' : 'Namluvit vzorek'}</button>}
          {mine?.on && <p>Běží to na serveru, televizi můžeš klidně zavřít.</p>}
        </>
      )}
      {err && <p className="note" role="alert">{err}</p>}
    </div>
  );
}
