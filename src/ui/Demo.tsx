// Demo na jedné obrazovce: TV nahoře, dva mobily dole, dva počítačoví soupeři.
import { useEffect, useMemo, useState } from 'react';
import { createHost } from './host.ts';
import { Studio } from './Studio.tsx';
import { Tv } from './Tv.tsx';
import { Phone } from './Phone.tsx';
import { Fit } from './common.tsx';
import { Bot } from '../net/bot.ts';
import { LocalHub } from '../net/link.ts';
import { ROUNDS, type Step } from '../game/rounds.ts';
import { loadBank, type BankData } from '../game/bank.ts';
import { unlockAudio } from '../audio/ctx.ts';

const PARTS: [Step, string][] = [...ROUNDS.map((r): [Step, string] => [r.id, r.name]), ['podium', 'Vyhlášení']];

export function Demo({ onLeave }: { onLeave?: () => void }) {
  const [on, setOn] = useState(false);
  const [data, setData] = useState<BankData | null>(null);
  useEffect(() => { void loadBank().then(setData); }, []);
  if (!on || !data) return (
    <div className="home lt-main"><Studio crowd={false} /><div className="home-in">
      <h1 className="logo">Bzum!</h1>
      <p>Demo na jedné obrazovce. Nahoře poběží televize, dole budou dva mobily, které ovládáš ty. Další dva soupeře hraje počítač.</p>
      <button className="btn red" disabled={!data} onClick={() => { unlockAudio(); setOn(true); }}>{data ? 'Spustit demo' : 'Načítám otázky…'}</button>
      {data && <p>V bance je {data.q.length.toLocaleString('cs-CZ')} otázek, témat: {data.topics.length}.</p>}
      <p className="hint">Zapni si zvuk. Moderátor mluví česky, pokud má tvůj prohlížeč český hlas, jinak běží titulky.</p>
      {onLeave && <button className="btn ghost" onClick={onLeave}>Zpět</button>}
    </div></div>
  );
  return <DemoGame data={data} onLeave={onLeave} />;
}

function DemoGame({ onLeave, data }: { onLeave?: () => void; data: BankData }) {
  const kit = useMemo(() => {
    const hub = new LocalHub();
    const host = createHost(hub, { data });
    const phones = ['demo-1', 'demo-2'].map((id) => hub.phone(id));
    const pilots = phones.map((l) => new Bot(l, host.game.peekCorrect, 0.7));
    const bots = [['Žofka', 5, 4, 0.65], ['Robert', 6, 3, 0.5]].map(([name, avatar, buzz, skill], i) => {
      const link = hub.phone(`bot-${i}`);
      const bot = new Bot(link, host.game.peekCorrect, skill as number, i ? 1.1 : 0.9);
      link.onMsg = (m) => { if (m.t === 'view') bot.see(m.v); };
      return { link, bot, hello: () => link.send({ t: 'hello', name: name as string, avatar: avatar as number, buzz: buzz as number }) };
    });
    return { host, phones, pilots, bots };
  }, []);
  const [auto, setAuto] = useState([false, false]);
  const [count, setCount] = useState(0);
  useEffect(() => {
    void kit.host.game.openLobby();
    const t = kit.bots.map((b, i) => setTimeout(b.hello, 5000 + i * 2200));
    const off = kit.host.game.subscribe(() => setCount(kit.host.game.online().length));
    return () => { t.forEach(clearTimeout); off(); kit.bots.forEach((b) => b.bot.stop()); kit.pilots.forEach((b) => b.stop()); kit.host.stop(); };
  }, [kit]);
  const jump = (s: Step) => { kit.bots.forEach((b) => { if (kit.host.game.state.players.length < 4) b.hello(); }); kit.host.game.jump(s); };

  return (
    <div className="demo">
      <nav>
        <b>Demo</b><span>Přeskočit na:</span>
        {PARTS.map(([s, name]) => <button key={s} disabled={count < 2} onClick={() => jump(s)}>{name}</button>)}
        {onLeave && <button onClick={onLeave}>Ukončit demo</button>}
      </nav>
      <div className="demo-tv"><Tv host={kit.host} demo /></div>
      <div className="demo-phones">
        {kit.phones.map((link, i) => (
          <div key={i} className="demo-phone">
            <Fit w={360} h={600}><Phone link={link} demo initial={i ? { name: 'Jana', avatar: 7, buzz: 1 } : { name: 'Petr', avatar: 0, buzz: 2 }} onView={(v) => { if (auto[i]) kit.pilots[i]!.see(v); }} /></Fit>
            <label><input type="checkbox" checked={auto[i]} onChange={(e) => { setAuto(auto.map((a, k) => (k === i ? e.target.checked : a))); if (!e.target.checked) kit.pilots[i]!.stop(); }} /> Hraje sám</label>
          </div>
        ))}
      </div>
    </div>
  );
}
