import { Home } from './Home.tsx';
import { useEffect, useMemo, useState } from 'react';
import { createHost, type Host } from './host.ts';
import { Studio } from './Studio.tsx';
import { Tv } from './Tv.tsx';
import { Statistics } from './Statistics.tsx';
import { Guide } from './Guide.tsx';
import { Phone } from './Phone.tsx';
import { Demo } from './Demo.tsx';
import { store, useAwake } from './common.tsx';
import { createRoom, LOCAL, RemoteHost, remotePhone, WithLocal, type Room } from '../net/link.ts';
import type { Snapshot } from '../game/engine.ts';
import { useRecorded } from '../audio/speaker.ts';
import { audio, unlockAudio } from '../audio/ctx.ts';
import type { GameStat } from '../game/stats.ts';
import { loadBank } from '../game/bank.ts';
import { announce } from '../net/board.ts';
import type { Counts } from '../game/rounds.ts';

export interface Saved { /** Hra bez televize. */ solo?: boolean; /** Po výběru kostýmu rovnou nabídnout soupeře od počítače. */ bots?: boolean; room: Room; snap: Snapshot | null; at: number }

/** Telefon stránku někdy sám zavře a načte znovu (málo paměti, delší chvíle na pozadí). Kdo hru vede, se do ní vrátí rovnou, ne na úvod. */
function comeBack(): Saved | null {
  try {
    const code = sessionStorage.getItem('bzum:hraje'), s = store.get<Saved>('tv');
    if (!code || location.pathname !== '/' || s?.room.code !== code || Date.now() - s.at > 2 * 3600_000) return null;
    const falls = [...(JSON.parse(sessionStorage.getItem('bzum:pady') ?? '[]') as number[]).filter((t) => Date.now() - t < 5 * 60_000), Date.now()];
    sessionStorage.setItem('bzum:pady', JSON.stringify(falls));
    // Když padá pořád dokola, ať se dá aspoň dostat na úvod. Podruhé už se hraje bez studia, které zabírá nejvíc paměti.
    if (falls.length > 3) { sessionStorage.removeItem('bzum:hraje'); return null; }
    if (falls.length > 1 && s.solo) sessionStorage.setItem('bzum:lehce', '1');
    unlockAudio();
    return { ...s, bots: false };
  } catch { return null; }
}
const playing = (code: string | null) => { try { if (code) sessionStorage.setItem('bzum:hraje', code); else sessionStorage.removeItem('bzum:hraje'); } catch { /* bez úložiště zůstane tlačítko na úvodu */ } };

export function App() {
  const code = location.pathname.match(/^\/(\d{4})\/?$/)?.[1];
  const [back] = useState(comeBack);
  const [mode, setMode] = useState<'home' | 'demo' | 'tv'>(back ? 'tv' : location.pathname === '/demo' ? 'demo' : 'home');
  // Ukázka má vlastní adresu, takže ji neztratí ani nové načtení stránky a tlačítko Zpět vede na úvod.
  useEffect(() => { const back = () => setMode(location.pathname === '/demo' ? 'demo' : 'home'); window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back); }, []);
  const [saved, setSaved] = useState<Saved | null>(back);
  if (import.meta.env.VITE_DEMO_ONLY) return <Demo />;
  if (/^\/statistiky\/?$/.test(location.pathname)) return <Statistics />;
  if (/^\/navod\/?$/.test(location.pathname)) return <Guide />;
  if (code) return <RemotePhone code={code} />;
  if (mode === 'demo') return <Demo onLeave={() => { history.replaceState(null, '', '/'); setMode('home'); }} />;
  if (mode === 'tv' && saved) return <TvHost saved={saved} onLeave={() => { store.set('tv', null); playing(null); setMode('home'); }} />;
  return <Home onDemo={() => { history.pushState(null, '', '/demo'); setMode('demo'); }} onTv={(s) => { setSaved(s); setMode('tv'); }} />;
}

function TvHost({ saved, onLeave: home }: { saved: Saved; onLeave: () => void }) {
  useAwake();
  const [host, setHost] = useState<Host | null>(null);
  const onLeave = () => { host?.game.finish(); home(); };
  const [seat, setSeat] = useState<WithLocal | null>(null);
  const [state, setState] = useState<'ok' | 'lost' | 'gone'>('ok');
  useEffect(() => {
    const { room, snap, solo } = saved;
    playing(room.code);
    const net = new RemoteHost(room, (up, c) => setState(up ? 'ok' : c === 4001 || c === 4003 || c === 4004 ? 'gone' : 'lost'));
    const link = solo ? new WithLocal(net) : net;
    let h: Host | null = null, gone = false, quiet = () => {};
    void Promise.all([loadBank(), snap ? [] : played(room)]).then(async ([data, before]) => {
      if (gone) return;
      h = createHost(link, { noTv: solo, data, counts: store.get<Counts>('counts') ?? undefined, onCounts: (c) => store.set('counts', c), limit: store.get<number>('limit') ?? undefined, onLimit: (n) => store.set('limit', n),
      snapshot: snap, usedQuestions: [...before, ...(store.get<string[]>('used') ?? [])],
      onSnapshot: (s) => store.set('tv', { solo, room, snap: s, at: Date.now() } satisfies Saved),
      onStat: report(room),
      onRate: (r) => void fetch('/api/stat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...room, rating: r.pid === LOCAL ? { ...r, pid: deviceId() } : r }) }).catch(() => {}),
      onFlag: (flag) => void fetch('/api/stat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...room, flag }) }).catch(() => {}),
      onHistory: (keys) => store.set('used', keys),
    });
      const host = h;
      net.replay();
      host.voice.voice = store.get<string>('voice') ?? '';
      await host.voice.connect(room);
      if (gone) return;
      setHost(host);
      quiet = announce(host.game, room);
      if (link instanceof WithLocal) setSeat(link);
      if (!snap) return host.game.openLobby();
      // Po obnovení stránky dej mobilům chvilku, aby se znovu ohlásily.
      setTimeout(() => host.game.resume(), 1500);
    });
    return () => { gone = true; quiet(); if (h) h.stop(); else link.close(); };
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
  const solo = useMemo(() => host && { code: saved.room.code, voice: host.voice, bots: !!saved.bots && !saved.snap, onLeave }, [host]);
  if (state === 'gone') return <div className="notice lt-main"><div><h1>Tahle místnost už skončila</h1><button className="btn red" onClick={onLeave}>Zpět na úvod</button></div></div>;
  if (!host) return <div className="notice lt-main"><div><h1>Rozsvěcím studio…</h1></div></div>;
  const lost = state === 'lost' && <p className="netlost" role="alert">Vypadl internet, připojuji znovu…</p>;
  if (saved.solo) return <><div className="full">{seat && solo && <Phone link={seat.me} solo={solo} />}</div>{lost}</>;
  return <><div className="full"><Tv host={host} code={saved.room.code} onLeave={onLeave} /></div>{lost}</>;
}

/** Otázky odehrané na ostatních zařízeních. Když server neodpoví hned, hraje se bez nich. */
function played(room: Room): Promise<string[]> {
  const ask = fetch('/api/odehrane', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(room) }).then((r) => (r.ok ? (r.json() as Promise<{ keys?: string[] }>) : null)).then((d) => (Array.isArray(d?.keys) ? d.keys : []));
  return Promise.race([ask, new Promise<string[]>((ok) => setTimeout(() => ok([]), 3000))]).catch(() => []);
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
