// Úvodní stránka: kdo přijde poprvé, podle obrázku a jedné věty pozná, kterou hru chce a co k ní potřebuje.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import phoneShot from '../assets/mobil.webp';
import tvShot from '../assets/tv.webp';
import soloAsk from '../assets/sam-otazka.webp';
import soloWin from '../assets/sam-vyhra.webp';
import farHost from '../assets/dalka-moderatorka.webp';
import farRival from '../assets/dalka-souperi.webp';
import farFinal from '../assets/dalka-final.webp';
import { unlockAudio } from '../audio/ctx.ts';
import { createRoom } from '../net/link.ts';
import { usePresence } from '../net/visit.ts';
import { useLive, type GameCard } from '../net/board.ts';
import { plural } from '../game/lines.ts';
import { useFresh } from './Safe.tsx';
import { store } from './common.tsx';
import { Studio } from './Studio.tsx';
import { Idea } from './Idea.tsx';
import { Operator, Support } from './Support.tsx';
import type { Saved } from './App.tsx';

type Kind = 'tv' | 'bots' | 'far';

export function Home({ onTv, onDemo }: { onTv: (s: Saved) => void; onDemo: () => void }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState<Kind | null>(null);
  const [onPhone, setOnPhone] = useState(false);
  const live = useLive();
  usePresence(); useFresh();
  const input = useRef<HTMLInputElement>(null);
  const old = useMemo(() => { const s = store.get<Saved>('tv'); return s && Date.now() - s.at < 2 * 3600_000 ? s : null; }, []);
  const open = async (kind: Kind) => {
    unlockAudio();
    setBusy(kind); setErr('');
    try { const s: Saved = { room: await createRoom(), snap: null, at: Date.now(), solo: kind !== 'tv', bots: kind === 'bots' }; store.set('tv', s); onTv(s); }
    catch { setErr('Místnost se nepodařilo založit. Zkontroluj připojení k internetu a zkus to znovu.'); setBusy(null); }
  };
  // Televizi z telefonu nikdo nechce, nováček by se tu ale snadno přehmátl.
  const small = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
  const label = (kind: Kind, text: string) => (busy === kind ? 'Zakládám…' : text);
  return (
    <div className="home">
      <p className="devnote"><b>Hra je ve vývoji a může obsahovat chyby.</b> Špatnou otázku můžeš nahlásit přímo při hře.</p>
      <header className="lt-main"><Studio />
        <div className="home-top">
          <div><p className="logo">Bzum!</p><h1>Kvízová show do obýváku, na chatu i na dálku</h1>{live && <p className={`live ${live.running ? 'on' : ''}`}><i />{live.running ? `Právě běží ${plural(live.running, 'hra', 'hry', 'her')}` : 'Teď zrovna žádná hra neběží'}</p>}<div className="topbtns"><Support /><Idea /></div></div>
          <form onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(code)) { unlockAudio(); /* bez záznamu v historii, ať tah od kraje displeje nevrátí hráče na úvod */ location.replace(`/${code}`); } else { setErr('Číslo místnosti má čtyři číslice.'); input.current?.focus(); } }}>
            <label htmlFor="kod">Máš číslo místnosti? Připoj se</label>
            <div><input id="kod" ref={input} value={code} inputMode="numeric" maxLength={4} placeholder="1234" autoComplete="off" onChange={(e) => { setErr(''); setCode(e.target.value.replace(/\D/g, '')); }} /><button>Připojit</button></div>
          </form>
        </div>
      </header>
      <main>
        {err && <p className="err" role="alert">{err}</p>}
        {old && <div className="resume"><p><b>Máš rozehranou hru {old.room.code}.</b> Můžeš v ní pokračovat.</p><button className="btn gold" onClick={() => { unlockAudio(); onTv(old); }}>Pokračovat ve hře</button></div>}
        {live && live.open.length > 0 && <section className="open"><h2>Přidej se k veřejné hře</h2><ul>{live.open.map((g) => <Open key={g.code} g={g} />)}</ul></section>}
        <h2>Založ novou hru</h2>
        <div className="ways">
          <Way kind="tv" title="Spolu u televize" text="Hru spusť na televizi nebo notebooku. Pak každý mobilem naskenuje kód z obrazovky a odpovídá na něm." need="Potřebujete: televizi nebo notebook a mobil pro každého" advice="Nejplynuleji hra běží z notebooku připojeného k televizi přes HDMI."
            art={<><img className="shot-tv" src={tvShot} alt="Televize s otázkou a čtyřmi odpověďmi" /><img className="shot-phone" src={phoneShot} alt="Mobil hráče s tlačítky A až D" /></>}>
            {onPhone
              ? <div className="ontv"><p>Tuhle stránku otevři na televizi nebo notebooku:</p><b>{location.host}</b><button onClick={() => void open('tv')} disabled={!!busy}>{label('tv', 'Založit přesto tady')}</button></div>
              : <button disabled={!!busy} onClick={() => (small ? setOnPhone(true) : void open('tv'))}>{label('tv', 'Založit hru na televizi')}</button>}
          </Way>
          <Way kind="bots" title="Sám proti počítači" text="Vybereš si soupeře od Začátečníka po Génia a hned hraješ." need="Potřebuješ: jen tenhle mobil nebo počítač"
            art={<><img className="shot-mob" src={soloAsk} alt="Mobil se studiem nahoře a čtyřmi odpověďmi pod ním" /><img className="shot-mob" src={soloWin} alt="Postava hráče jásá po správné odpovědi" /></>}>
            <button disabled={!!busy} onClick={() => void open('bots')}>{label('bots', 'Hrát hned')}</button>
          </Way>
          <Way kind="far" title="Na dálku s kamarády" text="Pošleš odkaz a každý hraje u sebe. Televize není potřeba." need="Potřebujete: každý svůj mobil nebo počítač"
            art={<><img className="shot-mob" src={farRival} alt="Mobil ukazuje soupeře ve studiu" /><img className="shot-mob" src={farHost} alt="Moderátorka mluví z mobilu" /><img className="shot-mob" src={farFinal} alt="Všichni hráči ve finále na mobilu" /></>}>
            <button disabled={!!busy} onClick={() => void open('far')}>{label('far', 'Založit hru na dálku')}</button>
          </Way>
        </div>
        <section>
          <h2>Jak se hraje</h2>
          <ol className="how">
            <li><b>1</b><span>Vyberete si kostým a moderátor vás přivítá ve studiu.</span></li>
            <li><b>2</b><span>Čeká vás obvykle 10 kol. Házíte dorty, kradete body nebo si předáváte bombu.</span></li>
            <li><b>3</b><span>O vítězi rozhodne finálový sprint. Celé to trvá asi 25 minut.</span></li>
            <li className="kids"><b>+</b><span>Hrajete s dětmi? Před začátkem přepněte na otázky pro 6 až 9 nebo 10 až 13 let.</span></li>
          </ol>
          <div className="homebtns"><a className="btn" href="/navod">Podrobný návod</a><Support /></div>
        </section>
        <footer><button onClick={onDemo}>Podívat se na ukázku hry</button><Operator /><p>Bez instalace a registrace. Přezdívky, body a odpovědi se ukládají do soukromých statistik provozovatele, přezdívky se po 90 dnech mažou. Kontakt z formuláře na nápady slouží jen k odpovědi. Zprávy z chatu se nikam neukládají. Návštěvy webu se jen sčítají, bez cookies. Když hru zveřejníš, uvidí každý na téhle stránce tvou přezdívku a počet hráčů. Provozovatel se může na hru podívat jako divák.</p></footer>
      </main>
    </div>
  );
}

function Open({ g }: { g: GameCard }) {
  const free = plural(g.room, 'volné místo', 'volná místa', 'volných míst');
  return <li><div><h3>Hru vede {g.name}</h3><p>{plural(g.people, 'hráč', 'hráči', 'hráčů')}, {free}</p>{g.running && <p className="mid">Už se hraje, {g.round}. kolo z {g.rounds}. Začneš se stejně body jako poslední.</p>}</div><button className="btn gold" onClick={() => { unlockAudio(); location.href = `/${g.code}?verejna`; }}>Připojit se</button></li>;
}

function Way({ kind, title, text, need, advice, art, children }: { kind: Kind; title: string; text: string; need: string; advice?: string; art: ReactNode; children: ReactNode }) {
  return <section className={`way ${kind}`}><div className="art">{art}</div><div className="body"><h3>{title}</h3><p>{text}</p><p className="need">{need}</p>{advice && <p className="advice"><b>Doporučujeme:</b> {advice}</p>}{children}</div></section>;
}
