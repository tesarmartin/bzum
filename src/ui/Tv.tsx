// Televizní obrazovka 1920 × 1080. Jen kreslí stav hry, žádná pravidla tu nejsou.
import type { Tried } from '../game/types.ts';
import { Fragment, useEffect, useSyncExternalStore, useState, type ReactNode } from 'react';
import type { Host } from './host.ts';
import { FX, REACTIONS, TRACK, type GameState, type Player, type Scene } from '../game/types.ts';
import { Avatar } from './Avatar.tsx';
import { Masked } from './Masked.tsx';
import { CrosshairArt, Marks, useAim } from './Marks.tsx';
import { Media } from './Media.tsx';
import { AgePick, Crew, LimitPick, OpenSwitch } from './Public.tsx';
import { Bots } from './Bots.tsx';
import { botLevel } from '../game/bots.ts';
import { Show, usePropsReady } from './Show.tsx';
import { onStage, shotFor } from './shots.ts';
import { asset, lightFor, Studio } from './Studio.tsx';
import { Roll } from './Sparkle.tsx';
import { cheers } from './poses.ts';
import { Verdict, Fit, FxIcon, LETTERS, store, useLeft } from './common.tsx';
import { RoundSettings } from './RoundSettings.tsx';
import { minutes, roundsIn } from '../game/rounds.ts';
import { plural } from '../game/lines.ts';
import { Qr } from './Qr.tsx';
import { czechVoice, type VoiceMode } from '../audio/speaker.ts';
import { nextTrack, SAMPLES, sounds } from '../audio/sounds.ts';
import { setFxVolume, setMusicVolume, setSfxVolume, setVoiceVolume } from '../audio/ctx.ts';

type S<K extends Scene['k']> = Extract<Scene, { k: K }>;
const num = (n: number) => n.toLocaleString('cs-CZ');
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n));

export function Tv({ host, code, onLeave, demo }: { host: Host; code?: string; onLeave?: () => void; demo?: 'one' | 'two' }) {
  const s = useSyncExternalStore(host.game.subscribe, host.game.getState);
  const { scene, say } = s;
  const [calm, setCalm] = useCalm();
  const ready = usePropsReady(host.voice.her);
  // Text otázky už je na obrazovce, bublina by ho jen opakovala.
  const bubble = say.text && !('q' in scene && scene.q && say.text.startsWith(scene.q));
  return (
    <Fit w={1920} h={1080} className="tv">
      <div className={`studio d3 ${onStage(scene) ? 'q3' : ''} ${calm || demo === 'one' ? 'calm' : ''} lt-${lightFor(scene)} sc-${scene.k} ${scene.k === 'bomb' && scene.phase === 'boom' ? 'quake' : ''}`}>
        <Studio view={onStage(scene) ? 'quiz' : 'panel'} light={lightFor(scene)} beams={!calm} party={!calm && cheers(s)} />
        {ready && <Show s={s} level={levelOf(host)} her={host.voice.her} />}
        <Bug host={host} scene={scene} code={code} />
        {bubble && <div className={`bubble ${say.talking ? '' : 'quiet'} ${say.text.length > 75 ? 'long' : ''}`}>{say.text}</div>}
        {scene.k === 'intro' && <div className="stinger" key={`st${scene.title}`}><i /><i /><i /></div>}
        <main className="main" key={scene.k === 'question' ? `q${scene.id}` : scene.k}>
          {scene.k === 'lobby' && <Lobby s={s} code={code} host={host} />}
          {scene.k === 'intro' && <div className="intro" key={scene.title}><h1>{scene.title}</h1><ul>{scene.rules.map((r) => <li key={r}>{r}</li>)}</ul></div>}
          {scene.k === 'vote' && <Vote s={s} v={scene} />}
          {scene.k === 'question' && <Question s={s} q={scene} />}
          {scene.k === 'bomb' && <Bomb s={s} b={scene} />}
          {scene.k === 'buzzer' && <Buzzer s={s} b={scene} />}
          {scene.k === 'bet' && <Bet s={s} b={scene} />}
          {scene.k === 'steal' && <Steal s={s} x={scene} />}
          {scene.k === 'pie' && <Pie s={s} x={scene} />}
          {scene.k === 'dare' && <Dare s={s} d={scene} />}
          {scene.k === 'hunt' && <Hunt s={s} h={scene} />}
          {scene.k === 'guess' && <Guess s={s} g={scene} />}
          {scene.k === 'sabotage' && <Sabotage s={s} x={scene} />}
          {scene.k === 'order' && <Order s={s} o={scene} />}
          {scene.k === 'scores' && <Scores s={s} x={scene} />}
          {scene.k === 'podium' && <Podium ask={!demo} s={s} p={scene} />}
        </main>
        {scene.k === 'lobby' && <LobbyTags s={s} host={host} />}
        <Controls host={host} s={s} onLeave={onLeave} demo={demo} calm={calm} setCalm={setCalm} />
        <Hurry s={s} />
        {scene.k === 'bomb' && scene.phase === 'boom' && <div className="whiteout" key={`w${scene.id}`} />}
        {s.paused && <div className="paused"><h1>Pauza</h1><p>Pokračovat můžete tlačítkem nahoře nebo z mobilu prvního hráče.</p></div>}
      </div>
    </Fit>
  );
}
/** Posledních pět vteřin okraje obrazu červeně tepou. */
function Hurry({ s }: { s: GameState }) {
  const left = useLeft(s.timer, s.paused);
  return left && left.sec <= 5 && left.sec > 0 && !s.paused ? <div className="hurry" aria-hidden="true" /> : null;
}
/** Na slabší televizi se pohyb světel sám vypne, aby hra běžela plynule. Volba se dá kdykoli změnit. */
function useCalm(): [boolean, (v: boolean) => void] {
  const [calm, set] = useState(() => store.get<boolean>('calm') ?? false);
  useEffect(() => {
    if (store.get<boolean>('calm') !== null) return;
    let n = 0, raf = 0, from = 0;
    const count = (t: number) => {
      if (!from) from = t;
      n++;
      if (t - from < 4000) raf = requestAnimationFrame(count);
      else if (document.visibilityState === 'visible' && n / 4 < 20) set(true);
    };
    const wait = setTimeout(() => { raf = requestAnimationFrame(count); }, 1500);
    return () => { clearTimeout(wait); cancelAnimationFrame(raf); };
  }, []);
  return [calm, (v) => { set(v); store.set('calm', v); }];
}
const levels = new WeakMap<Host, () => number>();
const levelOf = (h: Host) => { let f = levels.get(h); if (!f) levels.set(h, (f = () => h.voice.level())); return f; };

/** Logo pořadu a ukazatel, kolikáté kolo běží. */
function Bug({ host, scene, code }: { host: Host; scene: Scene; code?: string }) {
  const { show, step } = host.game;
  const rounds = show.filter((x) => x !== 'vote' && x !== 'podium');
  const at = show.slice(0, step + 1).filter((x) => x !== 'vote' && x !== 'podium').length + (show[step] === 'vote' ? 1 : 0);
  if (scene.k === 'lobby') return null;
  return (
    <div className="bug"><b>Bzum!</b>{scene.k === 'podium' ? <span>Vyhlášení</span> : step >= 0 && <><span>{at}. kolo z {rounds.length}</span><i>{rounds.map((r, i) => <u key={r} className={i + 1 < at ? 'past' : i + 1 === at ? 'now' : ''} />)}</i></>}{code && <em>Vrátit se do hry: {location.host}, místnost <strong>{code}</strong></em>}</div>
  );
}

// ---------- lobby ----------
function Lobby({ s, code, host }: { s: GameState; code?: string; host: Host }) {
  const url = code ? `${location.origin}/${code}` : '';
  const n = s.players.filter((p) => p.connected).length, ready = host.game.canStart();
  const [bots, setBots] = useState(false);
  const crew = s.players.flatMap((p) => { const l = botLevel(p.pid); return l ? [{ seat: p.seat, name: p.name, avatar: p.avatar, level: l.name }] : []; });
  return (
    <div className={`lobby ${s.players.length > 6 ? 'many' : ''}`}>
      <div className="mast"><h1 className="logo">Bzum!</h1><AgePick age={host.game.age} ages={host.game.ages().map((a) => a.id)} onChange={(age) => host.game.setCounts({ ...host.game.counts, age })} /></div>
      <div className="front">
      {code ? (
        <div className="join">
          <Qr text={url} />
          <div>
            <p>Naskenuj kód mobilem, nebo otevři</p>
            <p className="site" style={location.host.length > 20 ? { fontSize: 25 } : undefined}>{location.host}</p>
            <p>a zadej číslo místnosti</p>
            <p className="code">{code}</p>
          </div>
        </div>
      ) : <div className="join plain"><p className="site">Demo na jedné obrazovce</p><p>Dole máš ovladač jako na mobilu. Vyber kostým, klepni na „Do studia“ a spusť hru. Soupeře hraje počítač.</p></div>}
      <div className="launch">
      <button className="go" disabled={!ready} onClick={() => host.game.start()}>{ready ? 'Spustit hru' : n - crew.length < 1 ? 'Připoj se mobilem' : 'Čekáme na soupeře'}</button>
      <button className="addbot" aria-expanded={bots} onClick={() => setBots(!bots)}>{crew.length ? `Počítačoví soupeři: ${crew.length}` : 'Přidat počítačového soupeře'}</button>
      {bots && <div className="sheet botsheet"><h3>Počítačoví soupeři</h3><Bots list={crew} full={s.players.length >= host.game.limit} onAdd={(l) => host.game.addBot(l)} onRemove={(x) => host.game.kick(x)} /><button aria-pressed onClick={() => setBots(false)}>Hotovo</button></div>}
      {code && <LimitPick max={host.game.limit} min={host.game.leastSeats()} onChange={(n) => host.game.setLimit(n)} />}
      {code && !host.game.age && <OpenSwitch on={host.game.open} ready={!!host.game.chief()} stay={host.game.stay} running={false} onChange={(on, stay) => host.game.setOpen(on, stay)} />}
      <p className="length">{plural(roundsIn(host.game.counts), 'kolo', 'kola', 'kol')}, asi {plural(minutes(host.game.counts), 'minuta', 'minuty', 'minut')}</p>
      </div>
      </div>
    </div>
  );
}

/** Jmenovky pod hráči na pódiu. Klepnutím se hráč odebere. */
function LobbyTags({ s, host }: { s: GameState; host: Host }) {
  const spots = shotFor(s.scene, s.players.length).spots;
  return <div className="tags3">{s.players.map((p, i) => { const at = spots[i]!, l = botLevel(p.pid); return (
    <button key={p.seat} className={p.connected ? '' : 'off'} title={`Odebrat hráče ${p.name}`} style={{ left: at.x, width: at.s * 0.98, fontSize: Math.min(26, at.s * 0.17, (at.s * 1.5) / Math.max(p.name.length, 4)) }} onClick={() => host.game.kick(p.seat)}><span>{p.name}</span>{l && <small>{l.name}</small>}</button>); })}</div>;
}

// ---------- hlasování ----------
function Vote({ s, v }: { s: GameState; v: S<'vote'> }) {
  return (
    <div className="vote">
      <Bar title={<><span className="nextup">{v.round}</span> O čem budeme hrát?</>} s={s} />
      <div className="cats">
        {v.cats.map((c, i) => (
          <div key={c.id} className={`cat c${i} ${v.win === null ? '' : v.win === i ? 'win' : 'lose'}`}>
            <h2>{c.name}</h2>
            <div className="faces">{s.players.filter((p) => v.votes[p.seat] === i).map((p) => <Avatar key={p.seat} kind={p.avatar} />)}</div>
            {v.win === i && v.joker && <span className="joker-tag">Zlatý žolík: {who(s, v.joker).name}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
const who = (s: GameState, seat: number): Player => s.players.find((p) => p.seat === seat)!;

function Bar({ title, s, right }: { title: ReactNode; s: GameState; right?: ReactNode }) {
  const left = useLeft(s.timer, s.paused);
  return (
    <div className="bar">
      <span className="bar-title">{title}</span>{right}
      {left && <span className={`clock ${left.sec <= 5 ? 'hot' : ''}`}><i style={{ transform: `scaleX(${left.part})` }} /><b>{left.sec}</b></span>}
    </div>
  );
}

// ---------- otázka ----------
const size = (q: string, from = 60) => `ask ${q.length > from + 35 ? 'xlong' : q.length > from ? 'long' : ''}`;
function Question({ s, q }: { s: GameState; q: S<'question'> }) {
  const r = q.reveal;
  const secret = q.mode === 'sabotage' && !r;
  const visible = q.open || !!r || q.answered.length > 0;
  return (
    <div className={`question ${q.mode}`}>
      {q.mode === 'race' && <Track s={s} q={q} />}
      <Bar title={`${q.cat}, otázka ${q.no}${q.mode === 'race' || q.mode === 'boil' ? '' : ` z ${q.of}`}`} s={s} />
      <h2 className={size(q.note ? q.q + q.note : q.q)}>{q.note ? <><s>{q.q}</s><strong className="claim">{q.note}</strong></> : q.q}</h2>
      {q.media && <Media m={q.media} shown={!!r} on={q.open} />}
      {secret ? (
        <div className="victims">
          {Object.entries(q.fx).map(([seat, list]) => <div key={seat}><Avatar kind={who(s, +seat).avatar} face="smutek" /><span>{who(s, +seat).name}</span>{list.map((f) => <FxIcon key={f} fx={f} size={64} />)}</div>)}
          <p>Možnosti vidíte jen na mobilu</p>
        </div>
      ) : (
        <Options opts={q.opts} visible={visible} correct={r?.correct ?? null} picks={r ? s.players.map((p) => ({ p, i: r.out[p.seat]?.i ?? null })) : []} mute={r ? s.players.filter((p) => p.connected && r.out[p.seat]?.i === null) : []} />
      )}
    </div>
  );
}
interface Said { p: Player; i: number | null }
/** Hráči z pokusů a z právě vyhodnocené odpovědi, každý jednou. */
const said = (s: GameState, tried: Tried[] = [], seat: number | null, i: number | null): Said[] => [...tried.filter((t) => t.seat !== seat || i === null).map((t) => ({ p: who(s, t.seat), i: t.i as number | null })), ...(seat !== null && i !== null ? [{ p: who(s, seat), i }] : [])];
/** Po vyhodnocení je správná odpověď zelená s fajfkou, vybraná špatná červená s křížkem a u každé stojí, kdo ji dal. */
function Options({ bad = [], opts, visible, correct, picks, mute = [] }: { bad?: number[]; opts: string[]; visible: boolean; correct: number | null; picks: Said[]; /** Kdo nestihl odpovědět. */ mute?: Player[] }) {
  return (
    <div className={`opts ${visible ? 'on' : ''} ${correct !== null ? 'judged' : ''} ${opts.some((o) => o.length > 42) ? 'tiny' : opts.some((o) => o.length > 21) ? 'small' : ''}`}>
      {opts.map((o, i) => {
        const mine = picks.filter((x) => x.i === i), win = correct === i, miss = !win && (bad.includes(i) || mine.length > 0) && (correct !== null || bad.includes(i) || picks.length > 0);
        return (
          <div key={i} className={`opt c${i} ${win ? 'win' : miss ? 'miss' : correct !== null ? 'lose' : ''} ${mine.length ? 'has' : ''}`}>
            <b>{win || miss ? <Verdict ok={win} /> : LETTERS[i]}</b>
            <span>{o.includes('_') ? <Masked q={o} /> : o}{mine.length > 0 && <Names list={mine.map((x) => x.p)} ok={win} />}</span>
          </div>
        );
      })}
      {mute.length > 0 && <p className="mute">Bez odpovědi: {mute.map((p) => p.name).join(', ')}</p>}
    </div>
  );
}
function Names({ list, ok }: { list: Player[]; ok: boolean }) {
  if (list.length > 3) return <small className="said crowded">{list.map((p) => p.name).join(', ')}</small>;
  return <small className="said">{list.map((p) => <em key={p.seat}><Avatar kind={p.avatar} face={ok ? 'radost' : 'smutek'} />{p.name}</em>)}</small>;
}

function Track({ s, q }: { s: GameState; q: S<'question'> }) {
  const h = Math.min(84, 372 / s.players.length);
  return (
    <div className="track" style={{ gridAutoRows: h }}>
      {[0, 50, 100, 150, 200].map((m) => <i key={m} className="mark" style={{ left: 64 + (m / TRACK) * 1200 }}><small>{m} m</small></i>)}
      <i className="finish" style={{ left: 64 + 1200 }} />
      {s.players.map((p) => {
        const d = q.reveal?.out[p.seat]?.delta;
        return (
          <div key={p.seat} className={`lane ${p.connected ? '' : 'off'}`}>
            <div className="runner" style={{ transform: `translateX(${(Math.min(p.pos, TRACK + 8) / TRACK) * 1200}px)` }}>
              <Avatar kind={p.avatar} face={d === undefined ? 'ok' : d > 0 ? 'radost' : 'smutek'} size={h * 0.98} />
              <span style={{ fontSize: Math.min(26, h * 0.5) }}>{p.name}{d ? <em className={d > 0 ? 'up' : 'down'}>{signed(d)} m</em> : null}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------- bomba ----------
function BombArt({ heat }: { heat: number }) {
  return (
    <svg viewBox="0 0 300 320" className="bomb-art" style={{ animationDuration: `${0.9 - heat * 0.72}s` }} aria-hidden="true">
      <path d="M190 74q20-60 66-34" fill="none" stroke="#d9b77a" strokeWidth="12" strokeLinecap="round" />
      <g className="spark"><path d="M258 6l8 22 24-6-16 20 18 16-25 0-3 25-13-21-23 11 11-23-20-14 24-4z" fill="#ffd21f" /><circle cx="258" cy="42" r="12" fill="#fff" /></g>
      <path d="M150 66l44-14 16 40-44 18z" fill="#3a4a4f" /><circle cx="140" cy="190" r="118" fill="#10282d" />
      <circle cx="140" cy="190" r="118" fill="#e5263a" opacity={heat * 0.75} /><path d="M66 150q18-46 62-52" fill="none" stroke="#fff" strokeWidth="16" strokeLinecap="round" opacity=".45" />
    </svg>
  );
}
function Bomb({ s, b }: { s: GameState; b: S<'bomb'> }) {
  const h = who(s, b.holder);
  const boom = b.phase === 'boom';
  const on = s.players.filter((p) => p.connected);
  const next = on.find((p) => p.seat > h.seat) ?? on[0];
  return (
    <div className="bomb">
      <Bar title={boom ? 'Bum!' : `Bombu drží ${h.name}`} s={s} right={<small>bomba {b.no} z {b.of}{!boom && next && next.seat !== h.seat ? `, další je ${next.name}` : ''}</small>} />
      <div className="bomb-row">
        <div className="holder" key={h.seat}>
          <Avatar kind={h.avatar} face={boom || b.phase === 'wrong' ? 'smutek' : 'ok'} />
          {boom ? <svg className="blast" viewBox="0 0 400 400" aria-hidden="true"><path d="M200 0l38 92 92-52-32 98 102 22-92 48 66 82-104-14-4 124-66-92-66 92-4-124-104 14 66-82L0 160l102-22L70 40l92 52z" fill="#ff8a1f" /><path d="M200 78l24 62 60-28-20 64 66 16-60 30 40 54-66-8-4 74-40-58-40 58-4-74-66 8 40-54-60-30 66-16-20-64 60 28z" fill="#ffd21f" /></svg> : <BombArt heat={b.heat} />}
        </div>
        {b.phase === 'ready' || boom ? <h2 className="ask">{boom ? `${h.name} přichází až o 400 bodů` : 'Doutnák hoří…'}</h2>
          : <h2 className={size(b.q, 44)}>{b.q}</h2>}
      </div>
      {b.opts.length > 0 && !boom && <Options opts={b.opts} visible correct={b.correct} picks={said(s, [], b.holder, b.picked)} />}
    </div>
  );
}

// ---------- souboj bzučáků ----------
function Buzzer({ s, b }: { s: GameState; b: S<'buzzer'> }) {
  const h = b.holder ? who(s, b.holder) : null;
  const title = b.phase === 'listen' ? (b.out.length ? `Kdo to ví líp? Hraje se o ${b.worth}` : 'Kdo zabzučí první?') : b.phase === 'answer' ? `Odpovídá ${h!.name}` : b.phase === 'right' ? `${h!.name} bere ${b.worth} bodů` : b.phase === 'wrong' ? `${h!.name} se plete` : 'Nikdo to nedal';
  return (
    <div className="question buzzer">
      <Bar title={title} s={s} right={<small>{b.cat}, otázka {b.no} z {b.of}</small>} />
      <h2 className={size(b.q)}>{b.q}</h2>
      {b.phase === 'listen' && !b.open ? <div className="stagebuzz"><i className="domebig" /></div> : (
        <div className="duel">{h && <Avatar kind={h.avatar} face={b.phase === 'wrong' ? 'smutek' : b.phase === 'right' ? 'radost' : 'ok'} />}<Options opts={b.opts} bad={b.bad} visible correct={b.phase === 'wrong' ? null : b.correct} picks={said(s, b.tried, b.holder, b.picked)} /></div>
      )}
    </div>
  );
}

// ---------- dorty, předávání, postřeh a odkrývačka ----------
function Pie({ s, x }: { s: GameState; x: S<'pie'> }) {
  const a = who(s, x.thrower), v = x.victim !== null ? who(s, x.victim) : null, lit = useAim(x.order, x.stop);
  const title = !v ? (x.stop === null ? `${a.name} zastavuje terč` : 'Letí!') : !x.landed ? 'Letí!' : x.out ? `${v.name} končí v bitvě` : v.seat === a.seat ? 'Vlastní gól!' : 'Zásah!';
  return (
    <div className="pie">
      <Bar title={title} s={s} />
      {!v && (
        <div className="gallery">
          <div className="hand"><Avatar kind={a.avatar} face="radost" /><img className="cake" src={asset('rekvizity/dort.webp')} alt="" /></div>
          <ul className={x.order.length > 4 ? 'many' : ''}>{x.order.map((seat) => { const p = who(s, seat); return <li key={seat} className={lit === seat ? (x.stop !== null ? 'lit locked' : 'lit') : ''}><Avatar kind={p.avatar} face={lit === seat ? 'smutek' : 'ok'} />{lit === seat && <CrosshairArt />}<b>{p.name}</b><small>{num(p.score)}</small></li>; })}</ul>
        </div>
      )}
    </div>
  );
}
function Dare({ s, d }: { s: GameState; d: S<'dare'> }) {
  const a = who(s, d.chooser), t = d.target ? who(s, d.target) : null, done = d.phase === 'right' || d.phase === 'wrong';
  const title = !t ? `${a.name} vybírá, kdo odpoví` : d.phase === 'answer' ? `Odpovídá ${t.name}` : d.phase === 'right' ? `${t.name} bere 300 bodů` : t.seat === a.seat ? `${t.name} se plete` : `${t.name} se plete, ${a.name} bere 200`;
  return (
    <div className="question dare">
      <Bar title={title} s={s} right={<small>{d.cat}, otázka {d.no} z {d.of}</small>} />
      <h2 className={size(d.q)}>{d.q}</h2>
      {!t ? (
        <div className="handover"><div><Avatar kind={a.avatar} face="radost" /><b>{a.name}</b></div><svg viewBox="0 0 220 80" aria-hidden="true"><path d="M8 40h176M150 10l40 30-40 30" fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" /></svg><div className="crowdpick">{s.players.filter((p) => p.connected && p.seat !== a.seat).map((p) => <Avatar key={p.seat} kind={p.avatar} />)}</div></div>
      ) : <div className="duel"><Avatar kind={t.avatar} face={d.phase === 'right' ? 'radost' : done ? 'smutek' : 'ok'} /><Options opts={d.opts} visible correct={d.correct} picks={said(s, [], d.target, d.picked)} mute={done && d.picked === null ? [t] : []} /></div>}
    </div>
  );
}
function Hunt({ s, h }: { s: GameState; h: S<'hunt'> }) {
  const p = h.holder ? who(s, h.holder) : null, snap = h.mode === 'snap';
  const title = h.phase === 'ready' ? 'Připravte prsty' : h.phase === 'listen' ? (snap ? 'Bzuč na správnou odpověď' : `Teď za ${h.worth} bodů`) : h.phase === 'answer' ? `Odpovídá ${p!.name}` : h.phase === 'right' ? `${p!.name} bere ${h.worth} bodů` : h.phase === 'wrong' ? snap ? `Špatně! ${p!.name} se plete` : `${p!.name} se plete` : snap ? 'Nikdo to nedal, správně bylo' : 'Nikdo to nedal';
  const face = p && <Avatar kind={p.avatar} face={h.phase === 'wrong' ? 'smutek' : h.phase === 'right' ? 'radost' : 'ok'} />;
  return (
    <div className={`question hunt ${h.mode}`}>
      <Bar title={title} s={s} right={<small>{h.cat}, otázka {h.no} z {h.of}</small>} />
      <h2 className={size(h.q)}>{h.q}</h2>
      {h.opts.length > 0 ? <div className={p ? 'duel' : ''}>{face}<Options opts={h.opts} bad={h.bad} visible correct={h.phase === 'wrong' ? null : h.correct} picks={said(s, h.tried, h.holder, h.picked)} /></div>
        : snap && h.show ? <div className={`flashcard ${h.phase === 'wrong' ? 'miss' : ''}`} key={h.show}>{h.phase === 'wrong' && <Verdict ok={false} />}<b>{h.show}</b>{h.phase === 'wrong' && p && <Names list={[p]} ok={false} />}</div> : null}
    </div>
  );
}

// ---------- sázky a zlodějna ----------
function Bet({ s, b }: { s: GameState; b: S<'bet'> }) {
  return <div className="bet"><Bar title={`Sázka ${b.no} z ${b.of}`} s={s} /><div className="slip"><p>Příští otázka bude z tématu</p><h1>{b.cat}</h1><p>Vsaď na mobilu, kolik si troufneš.</p></div></div>;
}
function Steal({ s, x }: { s: GameState; x: S<'steal'> }) {
  const a = who(s, x.thief), v = x.victim ? who(s, x.victim) : null;
  return (
    <div className="steal">
      <Bar title={v ? 'Přepadení!' : `${a.name} vybírá oběť`} s={s} />
      <div className="heist">
        <div><Avatar kind={a.avatar} face="radost" /><b>{a.name}</b></div>
        <h1>{v ? `${num(x.amount)} bodů` : 'Koho okrást?'}</h1>
        <div>{v ? <><Avatar kind={v.avatar} face="smutek" /><b>{v.name}</b></> : <i className="unknown">?</i>}</div>
      </div>
    </div>
  );
}

// ---------- tipni číslo ----------
function Guess({ s, g }: { s: GameState; g: S<'guess'> }) {
  const r = g.reveal, year = g.unit === '';
  const show = (n: number) => (year ? String(n) : num(n));
  const at = (n: number) => `${((n - g.min) / (g.max - g.min)) * 100}%`;
  const tips = r ? s.players.flatMap((p) => { const o = r.out[p.seat]; return o && o.value !== null ? [{ p, o, v: o.value }] : []; }).sort((a, b) => a.o.place - b.o.place) : [];
  return (
    <div className="guess">
      <Bar title={`Tipni číslo, otázka ${g.no} z ${g.of}`} s={s} />
      <h2 className={size(g.q)}>{g.q}</h2>
      {r ? <p className="exact">{show(r.value)} {g.unit}</p> : <p className="hintline">Nastav svůj tip na mobilu. Nejbližší bere nejvíc.</p>}
      <div className="axis"><span>{show(g.min)}</span><i />{r && <b className="pin right" style={{ left: at(r.value) }} />}{tips.map(({ p, v }) => <span key={p.seat} className="pin" style={{ left: at(v) }}><Avatar kind={p.avatar} /></span>)}<span>{show(g.max)} {g.unit}</span></div>
      {r && <ol className={`tips ${tips.length > 6 ? 'many' : ''}`}>{tips.map(({ p, o, v }) => <li key={p.seat} className={o.place === 1 ? 'best' : ''}><b>{o.place}.</b><span>{p.name}</span><strong>{show(v)}</strong><small>{o.delta ? `+${o.delta}` : ''}</small></li>)}</ol>}
    </div>
  );
}

// ---------- sabotáže ----------
function Sabotage({ s, x }: { s: GameState; x: S<'sabotage'> }) {
  return (
    <div className="sabotage">
      <Bar title={x.list ? 'Tohle se právě chystá' : 'Komu zavaříš mobil?'} s={s} />
      {!x.list ? (
        <div className="fxs">{(Object.keys(FX) as (keyof typeof FX)[]).map((f) => <div key={f}><FxIcon fx={f} size={130} /><h3>{FX[f].name}</h3><p>{FX[f].hint}</p></div>)}</div>
      ) : (
        <ul className={`attacks ${x.list.length > 6 ? 'many' : ''}`}>
          {x.list.map((a, i) => <li key={i}><Avatar kind={who(s, a.from).avatar} face="radost" /><b>{who(s, a.from).name}</b><FxIcon fx={a.fx} size={64} /><b>{who(s, a.to).name}</b><Avatar kind={who(s, a.to).avatar} face="smutek" /></li>)}
          {!x.list.length && <li>Dneska nikdo nikomu neškodí.</li>}
        </ul>
      )}
    </div>
  );
}

// ---------- seřaď to ----------
function Order({ s, o }: { s: GameState; o: S<'order'> }) {
  return (
    <div className="order">
      <Bar title={o.of > 1 ? `Seřaď to, ${o.no}. zadání` : 'Seřaď to'} s={s} />
      <h2 className={size(o.q)}>{o.q}</h2>
      <ol className={o.reveal ? 'done' : ''}>
        {(o.reveal ? o.reveal.items : o.items.map((x) => [x, ''] as [string, string])).map(([t, note], i) => <li key={t} style={{ animationDelay: `${i * 0.35}s` }}>{o.reveal && <b>{i + 1}</b>}<span>{t}</span>{note && <small>{note}</small>}</li>)}
      </ol>
      {o.reveal && <ul className="hits">{s.players.filter((p) => o.reveal!.out[p.seat]).sort((a, b) => o.reveal!.out[b.seat]!.hits - o.reveal!.out[a.seat]!.hits).map((p) => { const n = o.reveal!.out[p.seat]!.hits; return <li key={p.seat} className={n === 4 ? 'all' : n ? '' : 'none'}><Avatar kind={p.avatar} face={n === 4 ? 'radost' : n ? 'ok' : 'smutek'} />{p.name}<b>{n} ze 4</b></li>; })}</ul>}
    </div>
  );
}

// ---------- pořadí a vyhlášení ----------
function Scores({ s, x }: { s: GameState; x: S<'scores'> }) {
  const top = Math.max(1, x.rows[0]?.score ?? 1);
  return (
    <div className={`scores ${x.rows.length > 7 ? 'many' : ''}`}>
      <h1>{x.title}</h1>
      <ol>
        {x.rows.map((r, i) => {
          const p = who(s, r.seat);
          return (
            <li key={r.seat} style={{ animationDelay: `${(x.rows.length - i) * 0.09}s` }}>
              <b>{i + 1}</b><Avatar kind={p.avatar} face={i === 0 ? 'radost' : 'ok'} />
              <div className="bar-fill"><i style={{ width: `${(r.score / top) * 100}%`, ['--was' as string]: r.score ? Math.max(0, Math.min(1, (r.score - r.delta) / r.score)) : 1, animationDelay: `${(x.rows.length - i) * 0.09 + 0.25}s` }} /><span>{p.name}</span></div>
              <strong><Roll n={r.score} from={r.score - r.delta} wait={(x.rows.length - i) * 90 + 250} /></strong><small className={r.delta < 0 ? 'down' : 'up'}>{r.delta ? signed(r.delta) : ''}</small>
              <small className={r.move < 0 ? 'down' : 'up'}>{r.move ? `${r.move > 0 ? '▲' : '▼'} ${Math.abs(r.move)}` : ''}</small>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
function Podium({ s, p, ask }: { s: GameState; p: S<'podium'>; /** Připomenout hráčům zpětnou vazbu. */ ask: boolean }) {
  const all = Math.min(3, p.order.length);
  const won = p.shown >= all;
  return (
    <div className={`podium ${p.awardsShown ? 'with-awards' : ''}`}>
      {won && <div className="confetti">{Array.from({ length: 70 }, (_, i) => <i key={i} className={`c${i % 4}`} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.13) % 3.5}s`, animationDuration: `${2.8 + (i % 7) * 0.35}s` }} />)}</div>}
      <div className="steps">
        {[2, 1, 3].filter((x) => x <= all).map((place) => {
          const seat = p.order[place - 1]!;
          const on = all - place < p.shown;
          return <div key={place} className={`step p${place} ${on ? 'on' : ''}`}>{on && <><Avatar kind={who(s, seat).avatar} face={all - place + 1 === p.shown ? 'radost' : 'ok'} /><span>{who(s, seat).name}</span></>}<div><b>{place}</b></div></div>;
        })}
      </div>
      {p.awardsShown > 0 && ask && <p className="asktv">Na mobilu nám můžeš říct, jak se ti hra líbila.</p>}
      {p.awardsShown > 0 && (
        <ul className="awards">
          {p.awards.slice(0, p.awardsShown).map((a) => <li key={a.title}><Avatar kind={who(s, a.seat).avatar} /><div><h3>{a.title}</h3><p><b>{who(s, a.seat).name}</b>, {a.why}</p></div></li>)}
        </ul>
      )}
    </div>
  );
}

// ---------- ovládání na TV ----------
const MODES: [VoiceMode, string][] = [['auto', 'automaticky'], ['cloud', 'studiový (AI)'], ['browser', 'z prohlížeče'], ['phone', 'z mobilu'], ['off', 'jen titulky']];
function Controls({ host, s, onLeave, demo, calm, setCalm }: { host: Host; s: GameState; onLeave?: () => void; demo?: 'one' | 'two'; calm: boolean; setCalm: (v: boolean) => void }) {
  const [rounds, setRounds] = useState(false);
  const [open, setOpen] = useState(false);
  const [crew, setCrew] = useState(false);
  const [sfx, setSfx] = useState(true);
  const [tune, setTune] = useState(() => store.get<number>('hudba') ?? 1);
  useEffect(() => setMusicVolume(tune), [tune]);
  const [fxv, setFxv] = useState(() => store.get<number>('efekty') ?? 1), [talkv, setTalkv] = useState(() => store.get<number>('moderator') ?? 1);
  useEffect(() => setFxVolume(fxv), [fxv]);
  useEffect(() => setVoiceVolume(talkv), [talkv]);
  const [, redraw] = useState(0);
  const { voice, game } = host;
  const src = voice.source();
  const now = src === 'cloud' ? `Mluví studiový hlas: ${voice.voices.find((v) => v.id === voice.voice)?.name ?? 'AI'}.` : src === 'phone' ? `Mluví mobil: ${game.online().find((p) => p.canSpeak && !p.remote)?.name}.` : src === 'browser' ? (czechVoice() ? `Mluví hlas ${czechVoice()!.name}.` : 'Prohlížeč nemá český hlas, čtení může znít cize.') : voice.mode === 'off' ? 'Hlas je vypnutý, běží titulky.' : 'Tady žádný český hlas není. Běží titulky, dokud se nepřipojí mobil, který česky umí.';
  return (
    <div className="controls">
      {game.running && s.scene.k !== 'podium' && <button onClick={() => game.pause(!s.paused)}>{s.paused ? 'Pokračovat' : 'Pauza'}</button>}
      {s.say.talking && !s.paused && <button onClick={() => game.skip()}>Přeskočit řeč</button>}
      {s.scene.k === 'podium' && <button onClick={() => game.toLobby()}>Hrát znovu</button>}
      {!game.running && <button aria-expanded={rounds} onClick={() => { setRounds(!rounds); setOpen(false); }}>Nastavit kola</button>}
      {game.running && !demo && <button aria-expanded={crew} onClick={() => { setCrew(!crew); setOpen(false); }}>Hráči</button>}
      <button aria-expanded={open} onClick={() => { setOpen(!open); setRounds(false); setCrew(false); }}>Zvuk a hlas</button>
      {!demo && <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>Celá obrazovka</button>}
      {onLeave && <button onClick={onLeave}>{s.scene.k === 'podium' ? 'Zpět na hlavní stránku' : 'Ukončit'}</button>}
      {rounds && !game.running && <div className="sheet"><h3>Počty otázek v kolech</h3><RoundSettings counts={game.counts} onChange={(c) => game.setCounts(c)} /></div>}
      {crew && game.running && <div className="sheet"><h3>Hráči ve hře</h3><Crew list={game.people()} onKick={(x) => game.kick(x)} />{!game.age && <OpenSwitch on={game.open} ready={!!game.chief()} stay={game.stay} running onChange={(on, stay) => game.setOpen(on, stay)} />}</div>}
      {open && (
        <div className="sheet">
          <h3>Hlas moderátora</h3><p>{now}</p>{voice.trouble && <p className="trouble">{voice.trouble}</p>}
          {MODES.map(([m, label]) => <button key={m} aria-pressed={voice.mode === m} disabled={(m === 'cloud' && !voice.hasCloud) || (m === 'phone' && !voice.hasPhone())} onClick={() => { voice.mode = m; voice.cancel(); game.emit(); void voice.speak('Zkouška mikrofonu. Raz, dva, tři.'); redraw((x) => x + 1); }}>{label}</button>)}
          {voice.voices.length > 1 && src === 'cloud' && <><h3>Kdo moderuje</h3><div className="voices">{voice.voices.map((v) => <button key={v.id} aria-pressed={voice.voice === v.id} onClick={() => { voice.setVoice(v.id); store.set('voice', v.id); game.emit(); void voice.speak('Dobrý večer, dámy a pánové! Vítejte u kvízu. Kdo má dneska rychlejší prsty než ostatní?'); redraw((x) => x + 1); }}>{v.name}</button>)}</div></>}
          {!game.running && <><h3>Vyzkoušet publikum a efekty</h3>{SAMPLES.map(([k, t]) => <button key={k} onClick={() => sounds.play(k)}>{t}</button>)}</>}
          {([['Hlasitost moderátora', talkv, setTalkv, 'moderator', [0.6, 1, 1.4]], ['Hlasitost hudby', tune, setTune, 'hudba', [0, 0.5, 1, 1.5]], ['Hlasitost efektů a publika', fxv, setFxv, 'efekty', [0, 0.5, 1, 1.4]]] as const).map(([label, now, set, key, steps]) => <Fragment key={key}><h3>{label}</h3>{steps.map((v) => <button key={v} aria-pressed={now === v} onClick={() => { set(v); store.set(key, v); }}>{v === 0 ? 'vypnout' : v < 1 ? 'potichu' : v === 1 ? 'normálně' : 'nahlas'}</button>)}</Fragment>)}
          <button onClick={nextTrack}>Další skladba</button>
          <h3>Všechny zvuky</h3>
          <button aria-pressed={sfx} onClick={() => { setSfxVolume(!sfx); setSfx(!sfx); }}>{sfx ? 'zapnuté' : 'vypnuté'}</button>
          <h3>Pohyb světel ve studiu</h3>
          <button aria-pressed={!calm} onClick={() => setCalm(!calm)}>{calm ? 'vypnutý' : 'zapnutý'}</button>
        </div>
      )}
    </div>
  );
}
