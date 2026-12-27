import { useEffect, useMemo, useState } from 'react';
import { createHost, type Host } from './host.ts';
import { Studio } from './Studio.tsx';
import { Tv } from './Tv.tsx';
import { Statistics } from './Statistics.tsx';
import { Phone } from './Phone.tsx';
import { Demo } from './Demo.tsx';
import { store, useAwake } from './common.tsx';
import { createRoom, LOCAL, RemoteHost, remotePhone, WithLocal, type Room } from '../net/link.ts';
import type { Snapshot } from '../game/engine.ts';
import { useRecorded } from '../audio/speaker.ts';
import { audio, unlockAudio } from '../audio/ctx.ts';
import type { GameStat } from '../game/stats.ts';
import { loadBank } from '../game/bank.ts';
import type { Counts } from '../game/rounds.ts';

interface Saved { /** Hra bez televize. */ solo?: boolean; room: Room; snap: Snapshot | null; at: number }

export function App() {
  const code = location.pathname.match(/^\/(\d{4})\/?$/)?.[1];
  const [mode, setMode] = useState<'home' | 'demo' | 'tv'>(location.pathname === '/demo' ? 'demo' : 'home');
  const [saved, setSaved] = useState<Saved | null>(null);
  if (import.meta.env.VITE_DEMO_ONLY) return <Demo />;
  if (/^\/statistiky\/?$/.test(location.pathname)) return <Statistics />;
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
  const open = async (solo: boolean) => {
    unlockAudio();
    setBusy(true); setErr('');
    try { const s = { room: await createRoom(), snap: null, at: Date.now(), solo }; store.set('tv', s); onTv(s); }
    catch { setErr('Místnost se nepodařilo založit. Zkontroluj připojení k internetu a zkus to znovu.'); setBusy(false); }
  };
  return (
    <div className="home lt-main"><Studio crowd={false} /><div className="home-in">
      <h1 className="logo">Bzum!</h1>
      <p>Kvízová show pro 1 až 12 lidí, chybějící soupeře zahraje počítač.</p>
      <div className="solo">
        <h2>Bez televize</h2>
        <p>Otázky i ovladač na jednom displeji, v mobilu i na počítači. Proti počítači, nebo s někým na dálku.</p>
        {old?.solo && <button className="btn gold" onClick={() => { unlockAudio(); onTv(old); }}>Pokračovat ve hře {old.room.code}</button>}
        <button className="btn red" disabled={busy} onClick={() => void open(true)}>{busy ? 'Zakládám…' : 'Hrát bez televize'}</button>
      </div>
      <div className="home-cols">
        <form onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(code)) { unlockAudio(); location.href = `/${code}`; } }}>
          <h2>Připojit se ke hře</h2>
          <label>Číslo místnosti<input value={code} inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="1234" autoComplete="off" onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></label>
          <button className="btn cream" disabled={code.length < 4}>Připojit se</button>
        </form>
        <div>
          <h2>Na televizi</h2>
          <p>Televize nebo notebook ukazuje studio, mobily jsou bzučáky.</p>
          {old && !old.solo && <button className="btn gold" onClick={() => { unlockAudio(); onTv(old); }}>Pokračovat ve hře {old.room.code}</button>}
          <button className="btn cream" disabled={busy} onClick={() => void open(false)}>{busy ? 'Zakládám…' : 'Založit novou hru'}</button>
          <button className="btn ghost" onClick={onDemo}>Spustit demo</button>
        </div>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <p className="hint">{bank ? `V bance je ${bank.q.length.toLocaleString('cs-CZ')} otázek, témat: ${bank.topics.length}. ` : ''}Hra si ukládá přezdívky, body a odpovědi pro soukromé statistiky provozovatele. Přezdívky se po 90 dnech mažou.</p>
    </div></div>
  );
}

function TvHost({ saved, onLeave }: { saved: Saved; onLeave: () => void }) {
  useAwake();
  const [host, setHost] = useState<Host | null>(null);
  const [seat, setSeat] = useState<WithLocal | null>(null);
  const [state, setState] = useState<'ok' | 'lost' | 'gone'>('ok');
  useEffect(() => {
    const { room, snap, solo } = saved;
    const net = new RemoteHost(room, (up, c) => setState(up ? 'ok' : c === 4001 || c === 4003 || c === 4004 ? 'gone' : 'lost'));
    const link = solo ? new WithLocal(net) : net;
    let h: Host | null = null, gone = false;
    void loadBank().then(async (data) => {
      if (gone) return;
      h = createHost(link, { noTv: solo, data, counts: store.get<Counts>('counts') ?? undefined, onCounts: (c) => store.set('counts', c),
      snapshot: snap, usedQuestions: store.get<string[]>('used') ?? [],
      onSnapshot: (s) => store.set('tv', { solo, room, snap: s, at: Date.now() } satisfies Saved),
      onStat: report(room),
      onFlag: (flag) => void fetch('/api/stat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...room, flag }) }).catch(() => {}),
      onHistory: (keys) => store.set('used', keys),
    });
      const host = h;
      net.replay();
      host.voice.voice = store.get<string>('voice') ?? '';
      await host.voice.connect(room);
      if (gone) return;
      setHost(host);
      if (link instanceof WithLocal) setSeat(link);
      if (!snap) return host.game.openLobby();
      // Po obnovení stránky dej mobilům chvilku, aby se znovu ohlásily.
      setTimeout(() => host.game.resume(), 1500);
    });
    return () => { gone = true; if (h) h.stop(); else link.close(); };
  }, [saved]);
  // Bez televize hru vede mobil. Když ho hráč odloží nebo přepne jinam, prohlížeč ji uspí, tak ať na něj počká.
  useEffect(() => {
    if (!saved.solo || !host) return;
    let mine = false;
    const look = () => {
      const g = host.game;
      if (document.visibilityState === 'hidden') { if (g.running && !g.state.paused) { mine = true; g.pause(true); } void audio().ctx.suspend(); }
      else { unlockAudio(); if (mine && g.state.paused) g.pause(false); mine = false; }
    };
    const touch = () => { if (audio().ctx.state !== 'running') unlockAudio(); };
    document.addEventListener('visibilitychange', look);
    for (const e of ['touchend', 'click']) document.addEventListener(e, touch, true);
    return () => { document.removeEventListener('visibilitychange', look); for (const e of ['touchend', 'click']) document.removeEventListener(e, touch, true); };
  }, [host, saved.solo]);
  const solo = useMemo(() => host && { code: saved.room.code, voice: host.voice, onLeave }, [host]);
  if (state === 'gone') return <div className="home"><div className="home-in"><h1>Tahle místnost už skončila</h1><button className="btn red" onClick={onLeave}>Založit novou</button></div></div>;
  if (!host) return <div className="home"><div className="home-in"><h1>Rozsvěcím studio…</h1></div></div>;
  const lost = state === 'lost' && <p className="netlost" role="alert">Vypadl internet, připojuji znovu…</p>;
  if (saved.solo) return <><div className="full">{seat && solo && <Phone link={seat.me} solo={solo} />}</div>{lost}</>;
  return <><div className="full"><Tv host={host} code={saved.room.code} onLeave={onLeave} /></div>{lost}</>;
}

/** Trvalý klíč tohoto zařízení. */
function deviceId(): string {
  let pid = store.get<string>('pid');
  if (!pid) { pid = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('pid', pid); }
  return pid;
}
/** Posílá odehraná kola do soukromých statistik. Co neodejde, zkusí se s dalším kolem; hru to nikdy nezdrží. */
function report(room: Room) {
  let queue: GameStat[] = [], busy = false;
  const flush = async () => {
    if (busy) return;
    busy = true;
    while (queue.length) {
      const ok = await fetch('/api/stat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...room, game: queue[0] }) }).then((r) => r.status < 500, () => false);
      if (!ok) break;
      queue.shift();
    }
    queue = queue.slice(-20); busy = false;
  };
  return (g: GameStat) => { queue.push({ ...g, people: g.people.map((p) => (p.pid === LOCAL ? { ...p, pid: deviceId() } : p)) }); void flush(); };
}

function RemotePhone({ code }: { code: string }) {
  useAwake();
  const link = useMemo(() => {
    const pid = deviceId();
    return { code, pid, line: remotePhone(code, pid) };
  }, [code]);
  useEffect(() => { void fetch('/api/config').then((r) => r.json()).then((c: { tts?: boolean }) => useRecorded(!!c.tts), () => {}); }, []);
  return <div className="full"><Phone link={link.line} who={link} /></div>;
}
