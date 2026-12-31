// Mobilní ovladač. Ukazuje, co mu televize poslala, a vrací jen klepnutí hráče.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { LinkStatus, PlayerLink } from '../net/link.ts';
import { AVATARS, BUZZERS, FLAGS, FX, MAX_PLAYERS, type Fx, type PhoneScreen, type PhoneView, type Target } from '../game/types.ts';
import { points } from '../game/lines.ts';
import { playBuzz, SAMPLES, sounds } from '../audio/sounds.ts';
import { unlockAudio } from '../audio/ctx.ts';
import { audioStuck, setLoud as setPageLoud } from '../audio/ctx.ts';
import { Media } from './Media.tsx';
import { Sorted } from './Sorted.tsx';
import { AgePick, Crew, LimitPick, OpenSwitch } from './Public.tsx';
import { type HostVoice, browserHush, browserSpeak, czechVoice, unlockSpeech } from '../audio/speaker.ts';
import { FarSound } from '../audio/far.ts';
import { CrosshairArt, useAim } from './Marks.tsx';
import { Masked } from './Masked.tsx';
import { Stage } from './Stage.tsx';
import { PhoneStudio, useStudio, useStudioArt } from './PhoneStudio.tsx';
import { TalkBar, TalkButton } from './Talk.tsx';
import { emptyDraft, Feedback, Stars } from './Feedback.tsx';
import { Bots } from './Bots.tsx';
import { Roll, Shower } from './Sparkle.tsx';
import { rude } from '../game/rude.ts';
import { Avatar } from './Avatar.tsx';
import { Effects } from './effects.tsx';
import { RoundSettings } from './RoundSettings.tsx';
import { FxIcon, LETTERS, store, useLeft } from './common.tsx';

export interface Me { name: string; avatar: number; buzz: number }
type P<K extends PhoneScreen['k']> = Extract<PhoneScreen, { k: K }>;

/** Hráč, který vede hru bez televize: stará se i o zvuk, pozvánku a konec. */
export interface Solo { code: string; voice: HostVoice; /** Otevřít po přihlášení výběr soupeřů. */ bots: boolean; onLeave: () => void }

export function Phone({ link, who, solo, initial, onView, demo }: { link: PlayerLink; solo?: Solo; /** Čím se mobil prokáže, když si říká o nahrávku hlasu. */ who?: { code: string; pid: string }; initial?: Me; onView?: (v: PhoneView) => void; demo?: boolean }) {
  const [view, setView] = useState<PhoneView | null>(null);
  const [status, setStatus] = useState<LinkStatus>(demo || solo ? 'online' : 'connecting');
  const [offset, setOffset] = useState(0);
  const [edit, setEdit] = useState(false);
  const [rounds, setRounds] = useState(false);
  const [bots, setBots] = useState(!!solo?.bots);
  const [voices, setVoices] = useState(false);
  const [crew, setCrew] = useState(false);
  const [wants, setRemote] = useState(() => (demo ? false : store.get<boolean>('remote') ?? false) || new URLSearchParams(location.search).has('verejna'));
  const remote = wants || !!view?.noTv;
  const [loud, setLoud] = useState(() => store.get<boolean>('loud') ?? true);
  const [draft, setDraft] = useState(emptyDraft);
  const [rating, setRating] = useState(false);
  // Hodnotí se jen jednou pro každé zařízení, ne po každé hře.
  const [rated, setRated] = useState(false), [judged, setJudged] = useState(() => !demo && !!store.get<boolean>('hodnoceno'));
  const [studio, setStudio] = useStudio();
  const artReady = useStudioArt(studio && !!view?.stage, !!view?.stage?.her);
  const [stuck, setStuck] = useState(false);
  // Pořadatel je dlouho pryč, třeba jen zavřel okno. Ať tu nikdo nečeká naprázdno.
  const [away, setAway] = useState(false);
  useEffect(() => { setAway(false); if (status !== 'nohost' || solo) return; const t = setTimeout(() => setAway(true), 20_000); return () => clearTimeout(t); }, [status]);
  useEffect(() => { if (demo) return; const i = setInterval(() => setStuck(audioStuck()), 1000); return () => clearInterval(i); }, []);
  const sound = useRef<FarSound | null>(null);
  const [shake, setShake] = useState(0);
  const seen = useRef(onView);
  seen.current = onView;
  const first = useRef<Me>(initial ?? store.get<Me>('me') ?? { name: '', avatar: Math.floor(Math.random() * AVATARS.length), buzz: 0 });

  useEffect(() => {
    link.onStatus = setStatus;
    link.onMsg = (m) => {
      if (m.t === 'view') { setView(m.v); setOffset(Date.now() - m.now); seen.current?.(m.v); }
      if (m.t === 'vibe') { if (!demo) navigator.vibrate?.(m.p); if (Math.max(...m.p) >= 200) setShake((x) => x + 1); }
      if (m.t === 'say') void browserSpeak(m.text).then(() => link.send({ t: 'said', id: m.id }));
      if (m.t === 'hush') browserHush();
      if (m.t === 'cue') sound.current?.cue(m.c);
    };
    if (demo || solo) link.send({ t: 'hello' });
  }, [link]);
  useEffect(() => {
    if (!who) return;
    const s = (sound.current = new FarSound(who));
    return () => { s.close(); sound.current = null; };
  }, [who]);
  useEffect(() => { if (solo) { solo.voice.mute = !loud; setPageLoud(loud); } }, [solo, loud]);
  useKeys(!demo);
  useEffect(() => { sound.current?.set(remote && loud); }, [remote, loud, who]);
  useEffect(() => { if (status !== 'online') sound.current?.stop(); }, [status]);
  // Po návratu z výpadku připomeň televizi, jestli umíme mluvit česky.
  useEffect(() => { if (status === 'online' && view?.me && !demo) link.send({ t: 'hello', canSpeak: !!czechVoice(), remote: wants }); }, [status, !!view?.me]);

  const left = useLeft(view?.timer ?? null, view?.paused, offset);
  if (view?.screen.k === 'over') return <div className="phone over"><p className="logo">Bzum!</p><Avatar kind={first.current.avatar} face="radost" size={150} /><Note title="Hra skončila" text="Pořadatel hru ukončil. Díky, že jste hráli!" /><a className="btn red" href="/">Zpět na hlavní stránku</a></div>;
  if (status === 'noroom') return <div className="phone"><Note title="Místnost neexistuje" text="Zkontroluj číslo, nebo si řekni o nové." /><a className="btn" href="/">Zadat jiné číslo</a></div>;
  if (status === 'replaced') return <div className="phone"><Note title="Hraješ v jiném okně" text="Ovladač je otevřený na druhé záložce." /><button className="btn" onClick={() => location.reload()}>Hrát tady</button></div>;
  if (!view) return <div className="phone"><Note title={status === 'nohost' ? 'Hra je odpojená' : 'Připojuji…'} text={status === 'nohost' ? 'Čekám, až se vrátí.' : ''} />{away && <a className="btn ghost" href="/">Zpět na hlavní stránku</a>}</div>;

  const { screen: s, me } = view;
  const far = (on: boolean) => { setRemote(on); if (!demo) store.set('remote', on); link.send({ t: 'hello', remote: on }); };
  const joining = s.k === 'join' || (edit && s.k === 'lobby');
  // Když hráč zrovna nic nemačká, patří displej dění ve studiu.
  const passive = ['wait', 'result', 'end'].includes(s.k) || (s.k === 'buzzer' && s.locked) || ((s.k === 'guess' || s.k === 'order') && s.done);
  // Studio s kamerou: velké, když se jen kouká, a úzký pruh, když se odpovídá. V lobby a při pauze není.
  const waiting = s.k === 'answer' && s.picked !== null && view.stage?.scene.k === 'question';
  const cam = studio && artReady && view.stage && me && view.running && !view.paused && !joining && !(rating && s.k === 'end') ? view.stage : null, big = passive || waiting;
  const shot = view.stage?.scene.k === 'question' ? view.stage.scene : null, room = solo?.code ?? who?.code;
  const asked = cam && 'q' in cam.scene ? cam.scene.q : '', line = cam && cam.say && !(asked && cam.say.startsWith(asked)) ? cam.say : '';
  return (
    <div className={`phone ${cam ? `withcam ${big ? 'bigcam' : ''}` : ''} k-${s.k} ${view.stage ? `far ${passive ? 'watching' : ''}` : ''} ${'ok' in s ? (s.ok ? 'good' : 'bad') : ''}`}>
      <div key={shake} className={`phone-in ${shake ? 'shake' : ''}`}>
        {me && !joining && (
          <header>
            <Avatar kind={me.avatar} size={38} /><b>{me.name}{view.running && room && <small>místnost {room}{view.round && <><br />{view.round[0]}. kolo z {view.round[1]}</>}</small>}</b>
            <span>{view.running ? <Roll n={me.score} /> : points(me.score)}</span>
            {view.chat && !view.paused && <TalkButton view={view} link={link} closed={view.running && !passive && !waiting ? `${s.k}${'id' in s ? s.id : ''}` : ''} />}
            {passive && !view.paused && view.running && view.flag && <Flag key={view.flag.id} f={view.flag} onSend={(id, why) => link.send({ t: 'flag', id, why })} />}
            {remote && !demo && <button className="loudbtn" aria-pressed={loud} aria-label="Zvuk v mobilu" onClick={() => { store.set('loud', !loud); setLoud(!loud); }}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />{loud ? <path d="M16 8.5q3 3.5 0 7M18.500 5.500q6 6.500 0 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /> : <path d="M16 9.500l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}</svg></button>}
            {view.running && !view.noTv && <button className="farbtn" aria-pressed={remote} aria-label="Ukazovat hru na mobilu" onClick={() => far(!remote)}>{remote ? 'Bez TV' : 'S TV'}</button>}
          </header>
        )}
        {cam && <PhoneStudio v={cam} me={me!.seat} strip={!big} line={line} level={() => (solo ? solo.voice.level() : 0.35 + 0.35 * Math.sin(performance.now() / 70) * Math.sin(performance.now() / 190))} />}
        {view.stage?.talk && me && !joining && <TalkBar talk={view.stage.talk} players={view.stage.players} all={!cam || ['lobby', 'scores', 'podium', 'intro'].includes(view.stage.scene.k)} />}
        {stuck && remote && loud && <button className="wakeup" onClick={() => unlockAudio()}>Telefon zastavil zvuk. Klepni a pustí se znovu.</button>}
        {status !== 'online' && <p className="lost">{status === 'nohost' ? view.noTv ? 'Čekám na hráče, který hru vede…' : 'Televize se připojuje…' : 'Obnovuji spojení…'}</p>}
        {away && <a className="btn ghost away" href="/">Nečekat a jít na hlavní stránku</a>}
        {view.screen.k === 'result' && view.screen.ok && <Shower key={view.screen.title + view.screen.text} />}
        {left && !view.paused && <div className={`ptimer ${left.sec <= 5 ? 'hot' : ''}`}><i style={{ transform: `scaleX(${left.part})` }} /></div>}
        {view.paused ? <div className="pausebox"><Note title="Pauza" text="Hra za chvíli pokračuje." />{view.crew && view.crew.length > 0 && <Crew list={view.crew} onKick={(seat) => link.send({ t: 'kick', seat })} />}{view.open !== null && !demo && <OpenSwitch on={view.open} stay={!!view.stay} running onChange={(on, stay) => link.send({ t: 'open', on, stay })} />}</div> : joining ? (
          <Join me={me ?? first.current} taken={view.taken} full={s.k === 'join' && s.full} max={s.k === 'join' ? s.max : MAX_PLAYERS} known={!!me} demo={demo} onJoin={(m) => {
            if (!demo) store.set('me', m);
            first.current = m;
            unlockAudio(); if (!demo) unlockSpeech();
            link.send({ t: 'hello', ...m, canSpeak: !demo && !!czechVoice(), remote: wants });
            // Android načítá seznam hlasů až po chvíli.
            if (!demo) setTimeout(() => { if (czechVoice()) link.send({ t: 'hello', canSpeak: true }); }, 2500);
            setEdit(false);
          }} />
        ) : rating && view.rate && (s.k === 'end' || s.k === 'lobby') ? (
          <Feedback rounds={view.rate.rounds} d={draft} onChange={setDraft} onClose={() => setRating(false)} onSend={() => { link.send({ t: 'rate', id: view.rate!.id, ...draft }); setRated(true); setJudged(true); if (!demo) store.set('hodnoceno', true); setDraft(emptyDraft); setRating(false); }} />
        ) : voices && solo && s.k === 'lobby' ? (
          <VoicePick studio={studio} onStudio={setStudio} voice={solo.voice} onDone={() => setVoices(false)} />
        ) : crew && view.crew && s.k === 'lobby' ? (
          <div className="roundsheet"><h2>Hráči ve studiu</h2><Crew list={view.crew} onKick={(seat) => link.send({ t: 'kick', seat })} /><button className="btn red" onClick={() => setCrew(false)}>Hotovo</button></div>
        ) : bots && view.bots ? (
          <div className="roundsheet"><h2>Počítačoví soupeři</h2><Bots list={view.bots} full={view.taken.length + 1 >= (view.limit?.max ?? MAX_PLAYERS)} onAdd={(add) => link.send({ t: 'bot', add })} onRemove={(remove) => link.send({ t: 'bot', remove })} /><button className="btn red" onClick={() => setBots(false)}>Hotovo</button></div>
        ) : rounds && view.counts ? (
          <div className="roundsheet"><h2>Počty otázek</h2><RoundSettings counts={view.counts} onChange={(counts) => link.send({ t: 'counts', counts })} /><button className="btn red" onClick={() => setRounds(false)}>Hotovo</button></div>
        ) : cam && waiting && s.k === 'answer' ? (
          <div className="pads sent"><h2 className="q">{s.q}</h2>{shot?.media && <Media m={shot.media} shown={false} on={shot.open} />}<div className={`pad c${s.picked} picked`}><b>{LETTERS[s.picked!]}</b><span>{s.opts[s.picked!]}</span></div>{cam.scene.k === 'question' && <p>Odpověděli {cam.scene.answered.length} z {cam.players.filter((p) => p.connected && !(cam.scene.k === 'question' && cam.scene.bench?.includes(p.seat))).length}</p>}</div>
        ) : <>{s.k === 'answer' && shot?.media && <Media m={shot.media} shown={false} on={shot.open} />}<Screen studio={studio} onStudio={setStudio} key={'id' in s ? `${s.k}${s.id}` : s.k} s={s} link={link} view={view} remote={remote} solo={solo} onVoices={() => setVoices(true)} onRemote={far} onEdit={() => setEdit(true)} onRounds={() => setRounds(true)} onBots={() => setBots(true)} onCrew={() => setCrew(true)} demo={demo} /></>}
        {me && !view.paused && !joining && !rating && (s.k === 'end' || (s.k === 'lobby' && !rounds && !bots && !voices && !crew)) && (view.rate && !judged
          ? <div className="ratebox"><p>{s.k === 'end' ? 'Jak se ti hra líbila?' : 'Jak se ti líbila poslední hra?'}</p><Stars value={draft.stars} onPick={(stars) => { setDraft({ ...draft, stars }); setRating(true); }} /></div>
          : rated && s.k === 'end' ? <p className="ratebox thanks">Díky za zpětnou vazbu!</p> : null)}
        {view.stage && me && !view.paused && !joining && !(rating && view.rate && s.k === 'end') && !(s.k === 'lobby' && (rounds || bots || voices || crew)) && !(cam && !passive) && <Stage v={view.stage} me={me.seat} full={passive} studio={!!cam} />}
        {view.chief && me && !joining && !((rounds || bots || voices || crew) && view.counts) && <Chief view={view} link={link} />}
        {solo && (view.paused || s.k === 'end') && <button className="btn ghost quit" onClick={solo.onLeave}>{s.k === 'end' ? 'Zpět na hlavní stránku' : 'Ukončit hru'}</button>}
        {!solo && !demo && me && s.k === 'end' && !(rating && view.rate) && <a className="btn ghost quit" href="/">Zpět na hlavní stránku</a>}
      </div>
    </div>
  );
}

function Note({ title, text }: { title: string; text: string }) { return <div className="note"><h2>{title}</h2><p>{text}</p></div>; }

function Join({ me, taken, full, max, known, onJoin, demo }: { max: number; me: Me; taken: number[]; full: boolean; known: boolean; onJoin: (m: Me) => void; demo?: boolean }) {
  const [m, setM] = useState<Me>({ name: me.name, avatar: me.avatar, buzz: me.buzz });
  const free = AVATARS.map((_, i) => i).filter((i) => !taken.includes(i));
  const avatar = taken.includes(m.avatar) ? (free[0] ?? 0) : m.avatar;
  const [refused, setRefused] = useState<string | null>(null);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { const r = row.current, b = r?.children[avatar] as HTMLElement | undefined; if (r && b) r.scrollLeft = b.offsetLeft - r.offsetLeft - (r.clientWidth - b.offsetWidth) / 2; }, [avatar, full]);
  if (full) return <Note title="Studio je plné" text={`Míst je v téhle hře ${max} a všechna jsou obsazená.`} />;
  const move = (d: number) => setM({ ...m, avatar: free[(free.indexOf(avatar) + d + free.length) % free.length]! });
  const ok = m.name.trim().length > 0;
  return (
    <form className="joinform" onSubmit={(e) => { e.preventDefault(); if (!ok) return; if (rude(m.name)) return setRefused(m.name); onJoin({ ...m, name: m.name.trim(), avatar }); }}>
      <div className="pickav">
        <button type="button" aria-label="Předchozí kostým" onClick={() => move(-1)}>‹</button>
        <div><Avatar kind={avatar} face="radost" /><b>{AVATARS[avatar]}</b></div>
        <button type="button" aria-label="Další kostým" onClick={() => move(1)}>›</button>
      </div>
      <div className="wardrobe" ref={row} role="group" aria-label="Všechny kostýmy">{AVATARS.map((a, i) => <button type="button" key={a} aria-label={taken.includes(i) ? `${a}, obsazeno` : a} aria-pressed={i === avatar} disabled={taken.includes(i)} onClick={() => setM({ ...m, avatar: i })}><Avatar kind={i} /></button>)}</div>
      <label>Jméno<input value={m.name} maxLength={12} autoComplete="off" enterKeyHint="done" onChange={(e) => setM({ ...m, name: e.target.value })} /></label>
      {refused !== null && refused === m.name && <p className="badname" role="alert">Tahle přezdívka neprojde, je vulgární. Vyber si prosím jinou.</p>}
      <fieldset><legend>Zvuk bzučáku</legend>
        {BUZZERS.map((b, i) => <button type="button" key={b} aria-pressed={m.buzz === i} onClick={() => { unlockAudio(); playBuzz(i); if (!demo) navigator.vibrate?.(30); setM({ ...m, buzz: i }); }}>{b}</button>)}
      </fieldset>
      <button className="btn red" disabled={!ok}>{known ? 'Uložit' : 'Do studia'}</button>
      {!known && !demo && <p className="privacy">Přezdívka, body a odpovědi se uloží do statistik provozovatele. Ten se může na hru i podívat jako divák.</p>}
    </form>
  );
}

/** Na počítači: mezerník je bzučák, 1 až 4 nebo A až D jsou tlačítka. Podle polohy klávesy, čísla tak jdou i na české klávesnici. */
function useKeys(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      const n = e.code.match(/^(?:Digit|Numpad)([1-4])$/), l = e.code.match(/^Key([A-D])$/);
      const el = e.code === 'Space' ? document.querySelector<HTMLElement>('.bigdome') : n || l ? document.querySelectorAll<HTMLElement>('.pads .pad')[n ? +n[1]! - 1 : l![1]!.charCodeAt(0) - 65] : null;
      if (el) { e.preventDefault(); el.click(); }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [on]);
}

type Asked = NonNullable<PhoneView['flag']>;
/** Praporek nahoře vedle bodů, daleko od odpovědí. Formulář se otevře jen klepnutím na něj a s další otázkou sám zmizí. */
let reported = 0;
function Flag({ f, onSend }: { f: Asked; onSend: (id: number, why: number) => void }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(reported === f.id);
  const send = (i: number) => { reported = f.id; onSend(f.id, i); setDone(true); setTimeout(() => setOpen(false), 1600); };
  return (
    <>
      <button className="flagbtn" aria-label="Nahlásit chybu v otázce" aria-expanded={open} disabled={done} onClick={() => setOpen(!open)}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 21V4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /><path d="M7 4h12l-3 4.500 3 4.500H7z" fill="currentColor" /></svg></button>
      {open && <div className="flagbox">
        {done ? <p>Díky, chyba je nahlášená.</p> : <>
          <p>Co je na otázce špatně?<br /><b>{f.q}</b><br />Správně: {f.right}</p>
          {FLAGS.map((t, i) => <button key={t} onClick={() => send(i)}>{t}</button>)}
          <button className="no" onClick={() => setOpen(false)}>Zpět</button>
        </>}
      </div>}
    </>
  );
}

function StudioSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return <button className="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}><span><b>Studio v mobilu</b><small>{on ? 'Uvidíš moderátora i soupeře. Na pomalém telefonu to vypni.' : 'Jen text a tlačítka, šetří data a baterii.'}</small></span><i /></button>;
}
function VoicePick({ voice, onDone, studio, onStudio }: { studio: boolean; onStudio: (on: boolean) => void; voice: HostVoice; onDone: () => void }) {
  const [, redraw] = useState(0);
  const pick = (f: () => void) => { f(); voice.cancel(); void voice.speak('Dobrý večer, dámy a pánové! Vítejte u kvízu.'); redraw((x) => x + 1); };
  return (
    <div className="roundsheet"><StudioSwitch on={studio} onChange={onStudio} /><h2>Hlas moderátora</h2>
      <div className="vlist">
        {voice.hasCloud && voice.voices.map((v) => <button key={v.id} aria-pressed={voice.mode !== 'off' && voice.source() === 'cloud' && voice.voice === v.id} onClick={() => pick(() => { voice.mode = 'auto'; voice.setVoice(v.id); store.set('voice', v.id); })}>{v.name}</button>)}
        {czechVoice() && <button aria-pressed={voice.source() === 'browser'} onClick={() => pick(() => { voice.mode = 'browser'; })}>Hlas prohlížeče</button>}
        <button aria-pressed={voice.source() === 'off'} onClick={() => pick(() => { voice.mode = 'off'; })}>Jen titulky</button>
      </div>
      <h2>Publikum a efekty</h2>
      <div className="vlist three">{SAMPLES.map(([k, t]) => <button key={k} onClick={() => sounds.play(k)}>{t}</button>)}</div>
      <button className="btn red" onClick={onDone}>Hotovo</button>
    </div>
  );
}

/** Kód pro spoluhráče, když číslo neukazuje televize. */
function Invite({ code }: { code: string }) {
  const [sent, setSent] = useState(false);
  const url = `${location.origin}/${code}`;
  const share = async () => {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Bzum!', text: `Pojď si zahrát kvíz Bzum! Číslo místnosti je ${code}.`, url });
      else { await navigator.clipboard.writeText(url); setSent(true); setTimeout(() => setSent(false), 2500); }
    } catch { /* hráč sdílení zavřel */ }
  };
  return <div className="invite"><span><small>Číslo místnosti pro ostatní</small><b>{code}</b></span><button onClick={() => void share()}>{sent ? 'Zkopírováno' : 'Pozvat hráče'}</button></div>;
}

/** Dortová bitva: terč běhá po soupeřích, hráč ho zastaví. */
function Aim({ s, link, me }: { me?: number; s: P<'aim'>; link: PlayerLink }) {
  const [stop, setStop] = useState<number | null>(null), lit = useAim(s.targets.map((t) => t.seat), stop);
  const go = () => { if (stop !== null) return; setStop(lit); link.send({ t: 'target', seat: lit }); };
  return (
    <div className="aim">
      <h2>Zastav terč!</h2>
      <ul className={s.targets.length > 4 ? 'many' : ''}>{s.targets.map((t) => <li key={t.seat} className={lit === t.seat ? 'lit' : ''}><Avatar kind={t.avatar} />{lit === t.seat && <CrosshairArt />}<b>{t.seat === me ? 'Ty!' : t.name}</b>{t.score !== undefined && <small>{t.score.toLocaleString('cs-CZ')}</small>}</li>)}</ul>
      <Dome label="Hodit dort" onPress={go} />
    </div>
  );
}

function Dome({ onPress, label }: { onPress: () => void; label: string }) {
  return <button className="bigdome" onPointerDown={() => { navigator.vibrate?.(40); onPress(); }} onClick={(e) => { if (!e.detail) onPress(); }} aria-label={label}><i /></button>;
}

function Screen({ s, link, view, remote, solo, onVoices, onRemote, onEdit, onRounds, onBots, onCrew, demo, studio, onStudio }: { studio: boolean; onStudio: (on: boolean) => void; onCrew: () => void; demo?: boolean; s: PhoneScreen; link: PlayerLink; view: PhoneView; remote: boolean; solo?: Solo; onVoices: () => void; onRemote: (on: boolean) => void; onEdit: () => void; onRounds: () => void; onBots: () => void }) {
  switch (s.k) {
    case 'join': case 'watch': case 'over': return null;
    case 'lobby': return (
      <div className={`plobby ${solo ? 'solobby' : ''}`}>
        <Dome label="Zabzučet" onPress={() => link.send({ t: 'buzz' })} />
        <p>Zkus si bzučák.{view.noTv ? '' : ` Ozve se ${remote ? 'v mobilu i ' : ''}na televizi.`}<span className="keys"> Na klávesnici je to mezerník, odpovědi jsou 1 až 4.</span></p>
        {solo && <Invite code={solo.code} />}
        {view.counts && <AgePick age={view.counts.age} ages={view.ages} onChange={(age) => link.send({ t: 'counts', counts: { ...view.counts!, age } })} />}
        {view.open !== null && !demo && !view.counts?.age && <OpenSwitch on={view.open} stay={!!view.stay} running={false} onChange={(on, stay) => link.send({ t: 'open', on, stay })} />}
        {view.limit && !demo && <LimitPick {...view.limit} onChange={(max) => link.send({ t: 'limit', max })} />}
        {!view.noTv && <button className="switch" role="switch" aria-checked={remote} onClick={() => onRemote(!remote)}><span><b>Hraju na dálku</b><small>Otázky, pořadí i zvuk budeš mít v mobilu.</small></span><i /></button>}
        {!solo && !demo && remote && <StudioSwitch on={studio} onChange={onStudio} />}
        <div className="lobbybtns">
        <button className="btn ghost" onClick={onEdit}>{solo ? 'Kostým a jméno' : 'Změnit kostým nebo jméno'}</button>
        {view.counts && <button className="btn ghost" onClick={onRounds}>Nastavit kola</button>}
        {view.crew && view.crew.length > 0 && <button className="btn ghost" onClick={onCrew}>{`Hráči: ${view.crew.length + 1}`}</button>}
        {view.bots && <button className="btn ghost" onClick={onBots}>{view.bots.length ? `Soupeři: ${view.bots.length}` : solo ? 'Přidat soupeře' : 'Přidat počítačového soupeře'}</button>}
        {solo && <button className="btn ghost" onClick={onVoices}>Zvuk a obraz</button>}
        {solo && <button className="btn ghost" onClick={solo.onLeave}>Zpět na úvod</button>}
        </div>
      </div>
    );
    case 'wait': return <Note title={s.title} text={view.stage ? (s.text === 'Sleduj televizi.' || ('q' in view.stage.scene && s.text === view.stage.scene.q) || view.stage.scene.k === 'intro' ? '' : s.text.replace('Správná odpověď je na televizi.', 'Správnou odpověď vidíš níž.')) : s.text} />;
    case 'vote': return <Vote s={s} link={link} />;
    case 'answer': return <Answer s={s} link={link} />;
    case 'target': return <div className="targets"><h2>{s.title}</h2><Targets list={s.targets} onPick={(seat) => link.send({ t: 'target', seat })} /></div>;
    case 'aim': return <Aim s={s} link={link} me={view.me?.seat} />;
    case 'buzzer': return <Buzz s={s} link={link} />;
    case 'bet': return <Bet s={s} link={link} />;
    case 'guess': return <Guess s={s} link={link} />;
    case 'sabotage': return <SabotagePick s={s} link={link} />;
    case 'order': return <OrderPick s={s} link={link} />;
    case 'result': return s.sorted ? <div className="result withsort"><h2>{s.title}</h2><p>{s.text}</p><Sorted {...s.sorted} /></div> : <div className="result"><h2>{s.title}</h2><p>{s.text}</p></div>;
    case 'end': return (
      <div className="result end">
        {view.me && <Avatar kind={view.me.avatar} face={s.place <= 3 ? 'radost' : 'ok'} />}
        <h2>{s.place}. místo</h2>{s.awards.map((a) => <p key={a} className="medal">{a}</p>)}
      </div>
    );
  }
}

function Vote({ s, link }: { s: P<'vote'>; link: PlayerLink }) {
  const [joker, setJoker] = useState(false);
  return (
    <div className="pads">
      <h2><small className="nextup">Další kolo: <b>{s.round}</b></small>{joker ? 'Které téma vnutíš?' : 'Vyber téma'}</h2>
      {s.cats.map((c, i) => <button key={c.id} className={`pad c${i} ${s.picked === i ? 'picked' : ''}`} onClick={() => { navigator.vibrate?.(30); link.send({ t: joker ? 'joker' : 'vote', cat: i }); }}><span>{c.name}</span></button>)}
      {s.joker && <button className="btn gold" aria-pressed={joker} onClick={() => setJoker(!joker)}>{joker ? 'Schovat žolíka' : 'Použít zlatého žolíka'}</button>}
    </div>
  );
}

function Answer({ s, link }: { s: P<'answer'>; link: PlayerLink }) {
  const [mine, setMine] = useState<number | null>(null);
  const t0 = useRef(performance.now());
  const down = useRef<{ x: number; y: number } | null>(null);
  const picked = mine ?? s.picked;
  const dark = s.fx.includes('tma'), bad = s.bad ?? [];
  const send = (i: number) => {
    if (picked !== null || bad.includes(i)) return;
    setMine(i);
    navigator.vibrate?.(45);
    link.send({ t: 'answer', id: s.id, i, ms: Math.round(performance.now() - t0.current) });
  };
  // Ve tmě prst zároveň svítí, takže platí až krátké klepnutí bez tažení.
  const press = (i: number) => dark
    ? { onPointerDown: (e: PointerEvent) => { down.current = { x: e.clientX, y: e.clientY }; }, onClick: (e: React.MouseEvent) => { const d = down.current; if (!e.detail || !d || Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) send(i); } }
    : { onPointerDown: () => send(i), onClick: () => send(i) };
  return (
    <div className="pads answer">
      <h2 className="q">{s.bomb && <b>Držíš bombu! </b>}{s.q}</h2>
      <Effects fx={picked === null ? s.fx : []}>
        {s.opts.map((o, i) => <button key={i} disabled={bad.includes(i)} aria-label={bad.includes(i) ? `${o}, špatná odpověď` : undefined} className={`pad c${i} ${bad.includes(i) ? 'bad' : picked === i ? 'picked' : picked !== null ? 'dim' : ''}`} {...press(i)}><b>{LETTERS[i]}</b><span>{o.includes('_') ? <Masked q={o} /> : o}</span></button>)}
      </Effects>
    </div>
  );
}

function Buzz({ s, link }: { s: P<'buzzer'>; link: PlayerLink }) {
  const t0 = useRef(performance.now());
  const [sent, setSent] = useState(false);
  // Postřeh: nová možnost, nová šance.
  useEffect(() => { t0.current = performance.now(); setSent(false); }, [s.show]);
  if (s.locked) return <Note title="Tentokrát pauza" text="Špatná odpověď tě z téhle otázky vyřadila." />;
  return (
    <div className="plobby">
      <h2 className="q">{s.q}</h2>
      {s.show && <p className="flashopt" key={s.show}>{s.show}</p>}
      {s.opts && <ul className="sopts peek">{s.opts.map((o, i) => <li key={i} className={`c${i} ${s.bad?.includes(i) ? 'bad' : ''}`}><b>{LETTERS[i]}</b><span>{o}</span></li>)}</ul>}
      <Dome label="Zabzučet" onPress={() => { if (!sent) { setSent(true); link.send({ t: 'press', id: s.id, ms: Math.round(performance.now() - t0.current) }); } }} />
      <p>{sent ? 'Bzuk!' : s.show ? 'Zabzuč, až naskočí správná odpověď.' : `${s.open ? 'Víš to? Zabzuč a vyber odpověď.' : 'Víš to? Zabzuč. Možnosti jsou zatím schované.'}${s.worth ? ` Hraje se o ${s.worth} bodů.` : ''}`}</p>
    </div>
  );
}

function Bet({ s, link }: { s: P<'bet'>; link: PlayerLink }) {
  return (
    <div className="pads">
      <h2>{s.cat}: kolik vsadíš?</h2>
      {s.amounts.map((a, i) => <button key={a} className={`pad c${[2, 3, 1, 0][i]}`} onClick={() => { navigator.vibrate?.(30); link.send({ t: 'bet', amount: a }); }}><span>{points(a)}</span></button>)}
    </div>
  );
}

function Guess({ s, link }: { s: P<'guess'>; link: PlayerLink }) {
  const [v, setV] = useState(() => Math.round((s.min + s.max) / 2 / s.step) * s.step);
  const [typed, setTyped] = useState<string | null>(null), box = useRef<HTMLInputElement>(null);
  if (s.done) return <Note title="Odesláno" text="Čeká se na ostatní." />;
  const year = s.unit === '';
  const move = (d: number) => setV((x) => Math.max(s.min, Math.min(s.max, x + d)));
  // Přesně se dá trefit vždycky: tlačítka jdou až na nejmenší dílek a na číslo se dá klepnout a napsat ho.
  const wide = s.max - s.min, jumps = [s.step, s.step * 10, s.step * 100].filter((d) => d === s.step || d * 4 <= wide);
  const take = () => { const x = typed === null ? NaN : parseInt(typed, 10); const y = Number.isFinite(x) ? Math.max(s.min, Math.min(s.max, x)) : v; setTyped(null); setV(y); return y; };
  return (
    <div className="gpick">
      <h2 className="q">{s.q}</h2>
      <div className="gnum">
        <input ref={box} type="text" inputMode="numeric" aria-label="Napiš číslo" value={typed ?? (year ? String(v) : v.toLocaleString('cs-CZ'))} style={{ width: `${Math.max(3, (typed ?? (year ? String(v) : v.toLocaleString('cs-CZ'))).length) * 0.72 + 0.6}em` }}
          onFocus={() => setTyped('')} onChange={(e) => setTyped(e.target.value.replace(/\D/g, '').slice(0, 12))} onBlur={take} onKeyDown={(e) => { if (e.key === 'Enter') box.current?.blur(); }} />
        <small>{s.unit}</small>
      </div>
      <p className="ghint">Klepni na číslo a můžeš ho napsat přesně.</p>
      <input type="range" aria-label="Tvůj tip" min={s.min} max={s.max} step={s.step} value={v} onChange={(e) => { setTyped(null); setV(+e.target.value); }} />
      {[-1, 1].map((k) => <div className="nudge" key={k}>{jumps.map((d) => <button key={d} onClick={() => move(k * d)}>{k > 0 ? '+' : '−'}{d.toLocaleString('cs-CZ')}</button>)}</div>)}
      <button className="btn red" onClick={() => link.send({ t: 'guess', id: s.id, value: take() })}>Odeslat tip</button>
    </div>
  );
}

function Targets({ list, onPick }: { list: Target[]; onPick: (seat: number) => void }) {
  return <div className={`tgrid ${list.length > 6 ? 'many' : ''}`}>{list.map((t) => <button key={t.seat} onClick={() => { navigator.vibrate?.(30); onPick(t.seat); }}><Avatar kind={t.avatar} /><span>{t.name}{t.score !== undefined && <small>{points(t.score)}</small>}</span></button>)}</div>;
}

function SabotagePick({ s, link }: { s: P<'sabotage'>; link: PlayerLink }) {
  const [fx, setFx] = useState<Fx | null>(null);
  if (fx) return <div className="targets"><h2>{FX[fx].name}: pro koho?</h2><Targets list={s.targets} onPick={(seat) => link.send({ t: 'sabotage', fx, seat })} /><button className="btn ghost" onClick={() => setFx(null)}>Zpět</button></div>;
  return (
    <div className="targets">
      <h2>Čím někomu zavaříš?</h2>
      <div className="fxpick">{(Object.keys(FX) as Fx[]).map((f) => <button key={f} disabled={!s.fx.includes(f)} onClick={() => setFx(f)}><FxIcon fx={f} size={56} /><span>{FX[f].name}</span></button>)}</div>
      <button className="btn ghost" onClick={() => link.send({ t: 'sabotage', fx: null, seat: 0 })}>Tentokrát nikomu</button>
    </div>
  );
}

function OrderPick({ s, link }: { s: P<'order'>; link: PlayerLink }) {
  const [order, setOrder] = useState<number[]>([]);
  if (s.done) return <Note title="Odesláno" text="Čeká se na ostatní." />;
  const tap = (i: number) => { navigator.vibrate?.(25); setOrder(order.includes(i) ? order.filter((x) => x !== i) : [...order, i]); };
  return (
    <div className="pads orderpick">
      <h2 className="q">{s.q}</h2>
      {s.items.map((t, i) => <button key={t} className={`pad cream ${order.includes(i) ? 'picked' : ''}`} onClick={() => tap(i)}><b>{order.includes(i) ? order.indexOf(i) + 1 : ''}</b><span>{t}</span></button>)}
      <button className="btn red" disabled={order.length < 4} onClick={() => link.send({ t: 'order', id: s.id, order })}>{order.length < 4 ? 'Klepej ve správném pořadí' : 'Odeslat'}</button>
    </div>
  );
}

/** První hráč má na mobilu i řízení hry, takže na televizi není potřeba myš. */
function Chief({ view, link }: { view: PhoneView; link: PlayerLink }) {
  const k = view.screen.k;
  const cmd = (c: 'start' | 'skip' | 'pause' | 'again') => () => link.send({ t: 'chief', cmd: c });
  if (k === 'lobby') return <footer><button className="btn red" disabled={!view.canStart} onClick={cmd('start')}>{view.canStart ? 'Spustit hru' : 'Přidej soupeře nebo počkej na hráče'}</button></footer>;
  if (k === 'end') return <footer><button className="btn red" onClick={cmd('again')}>Hrát znovu</button></footer>;
  if (view.paused) return <footer><button className="btn red" onClick={cmd('pause')}>Pokračovat</button></footer>;
  if (k === 'wait' || k === 'result') return <footer className="two"><button className="btn ghost" onClick={cmd('skip')}>Přeskočit řeč</button><button className="btn ghost" onClick={cmd('pause')}>Pauza</button></footer>;
  return null;
}
