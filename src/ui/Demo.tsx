// Demo na jedné obrazovce: TV nahoře, dva mobily dole, dva počítačoví soupeři.
import { useEffect, useMemo, useState } from 'react';
import { createHost, type Host } from './host.ts';
import { unlockSpeech } from '../audio/speaker.ts';
import { Studio } from './Studio.tsx';
import { store } from './common.tsx';
import { Tv } from './Tv.tsx';
import { Phone } from './Phone.tsx';
import { Fit } from './common.tsx';
import { Bot } from '../net/bot.ts';
import { LocalHub } from '../net/link.ts';
import { ROUNDS, type Step } from '../game/rounds.ts';
import type { Snapshot } from '../game/engine.ts';
import { loadBank, type BankData } from '../game/bank.ts';
import { unlockAudio } from '../audio/ctx.ts';

const PARTS: [Step, string][] = [...ROUNDS.map((r): [Step, string] => [r.id, r.name]), ['podium', 'Vyhlášení']];

/** Rozehraná ukázka přežije nové načtení stránky. Telefon ji totiž umí při nedostatku paměti načíst sám od sebe. */
const kept = {
  get(): Snapshot | null { try { const s = JSON.parse(sessionStorage.getItem('bzum-demo') ?? 'null') as Snapshot | null; return s && Date.now() - s.at < 3600_000 ? s : null; } catch { return null; } },
  set(s: Snapshot | null) { try { s ? sessionStorage.setItem('bzum-demo', JSON.stringify(s)) : sessionStorage.removeItem('bzum-demo'); } catch { /* soukromé okno */ } },
};
/** Ukázka mluví stejným hlasem jako hra. Nahrávky vydává server jen místnosti, tak si ji potichu založí. Když to nejde, mluví prohlížeč. */
async function connectVoice(host: Host) {
  host.voice.voice = store.get<string>('voice') ?? '';
  if (import.meta.env.VITE_DEMO_ONLY) return;
  const slow = new Promise<null>((ok) => setTimeout(() => ok(null), 5000));
  const room = await Promise.race([fetch('/api/rooms', { method: 'POST' }).then((r) => (r.ok ? (r.json() as Promise<{ code: string; key: string }>) : null)).catch(() => null), slow]);
  if (room) await Promise.race([host.voice.connect(room), slow]);
}
/** Na telefonu je místo jen na televizi a jeden ovladač, druhého hráče vede počítač. */
const isSmall = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

export function Demo({ onLeave }: { onLeave?: () => void }) {
  const [on, setOn] = useState(() => !!kept.get());
  const [data, setData] = useState<BankData | null>(null);
  // Hlas telefonu se musí odemknout klepnutím, ale jen když nejsou nahrávky ze serveru.
  const [recorded, setRecorded] = useState<boolean | null>(import.meta.env.VITE_DEMO_ONLY ? false : null);
  useEffect(() => { void loadBank().then(setData); if (!import.meta.env.VITE_DEMO_ONLY) void fetch('/api/config').then((r) => r.json()).then((c: { tts?: boolean }) => setRecorded(c.tts === true)).catch(() => setRecorded(false)); }, []);
  if (!on || !data) return (
    <div className="notice demo-intro lt-main"><Studio /><div>
      <h1 className="logo">Bzum!</h1>
      <p>Demo na jedné obrazovce. {isSmall() ? 'Nahoře poběží televize, dole budeš mít svůj ovladač. Soupeře hraje počítač.' : 'Nahoře poběží televize, dole budou dva mobily, které ovládáš ty. Další dva soupeře hraje počítač.'}</p>
      <button className="btn red" disabled={!data} onClick={() => { unlockAudio(); if (recorded === false) unlockSpeech(); setOn(true); }}>{data ? 'Spustit demo' : 'Načítám otázky…'}</button>
      {data && <p>V bance je {data.q.length.toLocaleString('cs-CZ')} otázek, témat: {data.topics.length}.</p>}
      <p className="hint">{recorded === false ? 'Zapni si zvuk. Moderátor mluví česky, pokud má tvůj prohlížeč český hlas, jinak běží titulky.' : 'Zapni si zvuk, hrou tě provede moderátor.'}</p>
      {onLeave && <button className="btn ghost" onClick={onLeave}>Zpět</button>}
    </div></div>
  );
  return <DemoGame data={data} onLeave={() => { kept.set(null); setOn(false); onLeave?.(); }} />;
}

function DemoGame({ onLeave, data }: { onLeave: () => void; data: BankData }) {
  const small = useMemo(isSmall, []);
  const kit = useMemo(() => {
    const snap = kept.get();
    const hub = new LocalHub();
    const host = createHost(hub, { data, snapshot: snap, onSnapshot: kept.set });
    const phones = ['demo-1', 'demo-2'].map((id) => hub.phone(id));
    const pilots = phones.map((l) => new Bot(l, host.game.peekCorrect, 0.7));
    const bots = [['Žofka', 5, 4, 0.65], ['Robert', 6, 3, 0.5], ...(small ? [['Jana', 7, 1, 0.55]] : [])].map(([name, avatar, buzz, skill], i) => {
      const link = hub.phone(`bot-${i}`);
      const bot = new Bot(link, host.game.peekCorrect, skill as number, i ? 1.1 : 0.9);
      link.onMsg = (m) => { if (m.t === 'view') bot.see(m.v); };
      return { link, bot, hello: () => link.send({ t: 'hello', name: name as string, avatar: avatar as number, buzz: buzz as number }) };
    });
    return { host, phones, pilots, bots, snap };
  }, []);
  const [auto, setAuto] = useState([false, false]);
  const [count, setCount] = useState(0), [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false;
    const t = kit.bots.map((b, i) => setTimeout(b.hello, kit.snap ? 0 : 5000 + i * 2200));
    void connectVoice(kit.host).then(() => {
      if (gone) return;
      setReady(true);
      if (kit.snap) t.push(setTimeout(() => kit.host.game.resume(), 1200)); else if (!kit.host.game.running) void kit.host.game.openLobby();
    });
    const off = kit.host.game.subscribe(() => setCount(kit.host.game.online().length));
    return () => { gone = true; t.forEach(clearTimeout); off(); kit.bots.forEach((b) => b.bot.stop()); kit.pilots.forEach((b) => b.stop()); kit.host.stop(); };
  }, [kit]);
  const jump = (s: Step) => { kit.bots.forEach((b) => { if (kit.host.game.state.players.length < 4) b.hello(); }); kit.host.game.jump(s); };

  if (!ready) return <div className="notice lt-main"><div><h1>Rozsvěcím studio…</h1></div></div>;
  return (
    <div className={`demo ${small ? 'one' : ''}`}>
      <nav>
        {small
          ? <select aria-label="Přeskočit na kolo" value="" disabled={count < 2} onChange={(e) => jump(e.target.value as Step)}><option value="" disabled>Přeskočit na kolo…</option>{PARTS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          : <><b>Demo</b><span>Přeskočit na:</span>{PARTS.map(([id, name]) => <button key={id} disabled={count < 2} onClick={() => jump(id)}>{name}</button>)}</>}
        <button onClick={onLeave}>{small ? 'Ukončit' : 'Ukončit demo'}</button>
      </nav>
      <div className="demo-tv"><Tv host={kit.host} demo={small ? 'one' : 'two'} /></div>
      <div className="demo-phones">
        {kit.phones.slice(0, small ? 1 : 2).map((link, i) => (
          <div key={i} className="demo-phone">
            <Fit w={small ? 390 : 360} h={small ? 570 : 600}><Phone link={link} demo initial={i ? { name: 'Jana', avatar: 7, buzz: 1 } : { name: 'Petr', avatar: 0, buzz: 2 }} onView={(v) => { if (auto[i]) kit.pilots[i]!.see(v); }} /></Fit>
            {!small && <label><input type="checkbox" checked={auto[i]} onChange={(e) => { setAuto(auto.map((a, k) => (k === i ? e.target.checked : a))); if (!e.target.checked) kit.pilots[i]!.stop(); }} /> Hraje sám</label>}
          </div>
        ))}
      </div>
    </div>
  );
}
