import { useEffect, useMemo, useState } from 'react';
import { createHost, type Host } from './host.ts';
import { Studio } from './Studio.tsx';
import { Tv } from './Tv.tsx';
import { Phone } from './Phone.tsx';
import { Demo } from './Demo.tsx';
import { store, useAwake } from './common.tsx';
import { createRoom, RemoteHost, remotePhone, type Room } from '../net/link.ts';
import type { Snapshot } from '../game/engine.ts';
import { unlockAudio } from '../audio/ctx.ts';
import { loadBank } from '../game/bank.ts';
import type { Counts } from '../game/rounds.ts';

interface Saved { room: Room; snap: Snapshot | null; at: number }

export function App() {
  const code = location.pathname.match(/^\/(\d{4})\/?$/)?.[1];
  const [mode, setMode] = useState<'home' | 'demo' | 'tv'>(location.pathname === '/demo' ? 'demo' : 'home');
  const [saved, setSaved] = useState<Saved | null>(null);
  if (import.meta.env.VITE_DEMO_ONLY) return <Demo />;
  if (code) return <RemotePhone code={code} />;
  if (mode === 'demo') return <Demo onLeave={() => setMode('home')} />;
  if (mode === 'tv' && saved) return <TvHost saved={saved} onLeave={() => { store.set('tv', null); setMode('home'); }} />;
  return <Home onDemo={() => setMode('demo')} onTv={(s) => { setSaved(s); setMode('tv'); }} />;
}

function Home({ onTv, onDemo }: { onTv: (s: Saved) => void; onDemo: () => void }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [bank, setBank] = useState<{ q: unknown[]; topics: unknown[] } | null>(null);
  // Banku potřebuje jen televize, mobily ji zbytečně nestahují.
  useEffect(() => { if (window.innerWidth > 700) void loadBank().then(setBank); }, []);
  const old = useMemo(() => { const s = store.get<Saved>('tv'); return s && Date.now() - s.at < 2 * 3600_000 ? s : null; }, []);
  const open = async () => {
    unlockAudio();
    setBusy(true); setErr('');
    try { const s = { room: await createRoom(), snap: null, at: Date.now() }; store.set('tv', s); onTv(s); }
    catch { setErr('Místnost se nepodařilo založit. Zkontroluj připojení k internetu a zkus to znovu.'); setBusy(false); }
  };
  return (
    <div className="home lt-main"><Studio crowd={false} /><div className="home-in">
      <h1 className="logo">Bzum!</h1>
      <p>Kvízová show pro 1 až 12 lidí, chybějící soupeře zahraje počítač. Otázky běží na televizi, bzučák má každý ve svém mobilu.</p>
      <div className="home-cols">
        <form onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(code)) { unlockAudio(); location.href = `/${code}`; } }}>
          <h2>Mám mobil</h2>
          <label>Číslo místnosti z televize<input value={code} inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="1234" autoComplete="off" onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></label>
          <button className="btn red" disabled={code.length < 4}>Připojit se</button>
        </form>
        <div>
          <h2>Jsem u televize</h2>
          {old && <button className="btn gold" onClick={() => { unlockAudio(); onTv(old); }}>Pokračovat ve hře {old.room.code}</button>}
          <button className="btn cream" disabled={busy} onClick={() => void open()}>{busy ? 'Zakládám…' : 'Založit novou hru'}</button>
          <button className="btn ghost" onClick={onDemo}>Spustit demo</button>
        </div>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <p className="hint">{bank ? `V bance je ${bank.q.length.toLocaleString('cs-CZ')} otázek, témat: ${bank.topics.length}.` : ' '}</p>
    </div></div>
  );
}

function TvHost({ saved, onLeave }: { saved: Saved; onLeave: () => void }) {
  useAwake();
  const [host, setHost] = useState<Host | null>(null);
  const [net, setNet] = useState<'ok' | 'lost' | 'gone'>('ok');
  useEffect(() => {
    const { room, snap } = saved;
    const link = new RemoteHost(room, (up, c) => setNet(up ? 'ok' : c === 4001 || c === 4003 || c === 4004 ? 'gone' : 'lost'));
    let h: Host | null = null, gone = false;
    void loadBank().then(async (data) => {
      if (gone) return;
      h = createHost(link, { data, counts: store.get<Counts>('counts') ?? undefined, onCounts: (c) => store.set('counts', c),
      snapshot: snap, usedQuestions: store.get<string[]>('used') ?? [],
      onSnapshot: (s) => store.set('tv', { room, snap: s, at: Date.now() } satisfies Saved),
      onHistory: (keys) => store.set('used', keys),
    });
      const host = h;
      host.voice.voice = store.get<string>('voice') ?? '';
      await host.voice.connect(room);
      if (gone) return;
      setHost(host);
      if (!snap) return host.game.openLobby();
      // Po obnovení stránky dej mobilům chvilku, aby se znovu ohlásily.
      setTimeout(() => host.game.resume(), 1500);
    });
    return () => { gone = true; if (h) h.stop(); else link.close(); };
  }, [saved]);
  if (net === 'gone') return <div className="home"><div className="home-in"><h1>Tahle místnost už skončila</h1><button className="btn red" onClick={onLeave}>Založit novou</button></div></div>;
  if (!host) return <div className="home"><div className="home-in"><h1>Rozsvěcím studio…</h1></div></div>;
  return <><div className="full"><Tv host={host} code={saved.room.code} onLeave={onLeave} /></div>{net === 'lost' && <p className="netlost" role="alert">Vypadl internet, připojuji znovu…</p>}</>;
}

function RemotePhone({ code }: { code: string }) {
  useAwake();
  const link = useMemo(() => {
    let pid = store.get<string>('pid');
    if (!pid) { pid = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('pid', pid); }
    return { code, pid, line: remotePhone(code, pid) };
  }, [code]);
  return <div className="full"><Phone link={link.line} who={link} /></div>;
}
