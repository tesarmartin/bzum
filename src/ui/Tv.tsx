// Televizní obrazovka 1920 × 1080. Jen kreslí stav hry, žádná pravidla tu nejsou.
import { useEffect, useSyncExternalStore, useState, type ReactNode } from 'react';
import type { Host } from './host.ts';
import { FX, TRACK, type GameState, type Player, type Scene } from '../game/types.ts';
import { Avatar } from './Avatar.tsx';
import { Masked } from './Masked.tsx';
import { CakeArt, CrosshairArt, Marks, SplatArt, useAim } from './Marks.tsx';
import { Bots } from './Bots.tsx';
import { botLevel } from '../game/bots.ts';
import { MAX_PLAYERS } from '../game/types.ts';
import { Prerecord } from './Prerecord.tsx';
import { Contestant, Legs, type Pose } from './Contestant.tsx';
import { lightFor, Studio } from './Studio.tsx';
import { Moderator } from './Moderator.tsx';
import { Fit, FxIcon, LETTERS, store, useLeft } from './common.tsx';
import { RoundSettings } from './RoundSettings.tsx';
import { minutes, roundsIn } from '../game/rounds.ts';
import { plural } from '../game/lines.ts';
import { Qr } from './Qr.tsx';
import { czechVoice, type VoiceMode } from '../audio/speaker.ts';
import { SAMPLES, sounds } from '../audio/sounds.ts';
import { setSfxVolume } from '../audio/ctx.ts';

type S<K extends Scene['k']> = Extract<Scene, { k: K }>;
const num = (n: number) => n.toLocaleString('cs-CZ');
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n));

export function Tv({ host, code, onLeave, demo }: { host: Host; code?: string; onLeave?: () => void; demo?: 'one' | 'two' }) {
  const s = useSyncExternalStore(host.game.subscribe, host.game.getState);
  const { scene, say } = s;
  const [calm, setCalm] = useCalm();
  // Text otázky už je na obrazovce, bublina by ho jen opakovala.
  const bubble = say.text && !('q' in scene && scene.q && say.text.startsWith(scene.q));
  return (
    <Fit w={1920} h={1080} className="tv">
      <div className={`studio ${calm || demo === 'one' ? 'calm' : ''} lt-${lightFor(scene)} sc-${scene.k} ${scene.k === 'bomb' && scene.phase === 'boom' ? 'quake' : ''}`}>
        <Studio crowd={['lobby', 'intro', 'podium'].includes(scene.k)} />
        <Bug host={host} scene={scene} />
        <div className={`host-spot `}><Moderator mood={say.mood} talking={say.talking} level={levelOf(host)} /></div>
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
        {!['lobby', 'scores', 'podium'].includes(scene.k) && <Desks s={s} />}
        <Controls host={host} s={s} onLeave={onLeave} demo={demo} calm={calm} setCalm={setCalm} />
        {s.paused && <div className="paused"><h1>Pauza</h1><p>Pokračovat můžete tlačítkem nahoře nebo z mobilu prvního hráče.</p></div>}
      </div>
    </Fit>
  );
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
function Bug({ host, scene }: { host: Host; scene: Scene }) {
  const { show, step } = host.game;
  const rounds = show.filter((x) => x !== 'vote' && x !== 'podium');
  const at = show.slice(0, step + 1).filter((x) => x !== 'vote' && x !== 'podium').length + (show[step] === 'vote' ? 1 : 0);
  if (scene.k === 'lobby') return null;
  return (
    <div className="bug"><b>Bzum!</b>{scene.k === 'podium' ? <span>Vyhlášení</span> : step >= 0 && <><span>{at}. kolo z {rounds.length}</span><i>{rounds.map((r, i) => <u key={r} className={i + 1 < at ? 'past' : i + 1 === at ? 'now' : ''} />)}</i></>}</div>
  );
}

// ---------- lobby ----------
function Lobby({ s, code, host }: { s: GameState; code?: string; host: Host }) {
  const url = code ? `${location.origin}/${code}` : '';
  const n = s.players.filter((p) => p.connected).length, ready = host.game.canStart();
  const [bots, setBots] = useState(false);
  const crew = s.players.flatMap((p) => { const l = botLevel(p.pid); return l ? [{ seat: p.seat, name: p.name, avatar: p.avatar, level: l.name }] : []; });
  return (
    <div className="lobby">
      <h1 className="logo">Bzum!</h1>
      <div className="front">
      {code ? (
        <div className="join">
          <Qr text={url} />
          <div>
            <p>Naskenuj kód mobilem, nebo otevři</p>
            <p className="site">{location.host}</p>
            <p>a zadej číslo místnosti</p>
            <p className="code">{code}</p>
          </div>
        </div>
      ) : <div className="join plain"><p className="site">Demo na jedné obrazovce</p><p>Dole máš ovladač jako na mobilu. Vyber kostým, klepni na „Do studia“ a spusť hru. Soupeře hraje počítač.</p></div>}
      <div className="launch">
      <button className="go" disabled={!ready} onClick={() => host.game.start()}>{ready ? 'Spustit hru' : n - crew.length < 1 ? 'Připoj se mobilem' : 'Čekáme na soupeře'}</button>
      <button className="addbot" aria-expanded={bots} onClick={() => setBots(!bots)}>{crew.length ? `Počítačoví soupeři: ${crew.length}` : 'Přidat počítačového soupeře'}</button>
      {bots && <div className="sheet botsheet"><h3>Počítačoví soupeři</h3><Bots list={crew} full={s.players.length >= MAX_PLAYERS} onAdd={(l) => host.game.addBot(l)} onRemove={(x) => host.game.kick(x)} /><button aria-pressed onClick={() => setBots(false)}>Hotovo</button></div>}
      <p className="length">{plural(roundsIn(host.game.counts), 'kolo', 'kola', 'kol')}, asi {plural(minutes(host.game.counts), 'minuta', 'minuty', 'minut')}</p>
      </div>
      </div>
      <div className="crowd">
        {s.players.map((p) => (
          <button key={p.seat} className={`guest ${p.connected ? '' : 'off'}`} title={`Odebrat hráče ${p.name}`} onClick={() => host.game.kick(p.seat)}>
            <Avatar kind={p.avatar} face="radost" /><span>{p.name}</span>{botLevel(p.pid) && <small>{botLevel(p.pid)!.name}</small>}
          </button>
        ))}
        {Array.from({ length: Math.max(0, 4 - s.players.length) }, (_, i) => <div key={`e${i}`} className="guest empty"><i /><span>volno</span></div>)}
      </div>
    </div>
  );
}

// ---------- hlasování ----------
function Vote({ s, v }: { s: GameState; v: S<'vote'> }) {
  return (
    <div className="vote">
      <Bar title="O čem budeme hrát?" s={s} />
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
      <Bar title={`${q.cat}, otázka ${q.no}${q.mode === 'race' ? '' : ` z ${q.of}`}`} s={s} />
      <h2 className={size(q.note ? q.q + q.note : q.q)}>{q.note ? <><s>{q.q}</s><strong className="claim">{q.note}</strong></> : q.q}</h2>
      {secret ? (
        <div className="victims">
          {Object.entries(q.fx).map(([seat, list]) => <div key={seat}><Avatar kind={who(s, +seat).avatar} face="smutek" /><span>{who(s, +seat).name}</span>{list.map((f) => <FxIcon key={f} fx={f} size={64} />)}</div>)}
          <p>Možnosti vidíte jen na mobilu</p>
        </div>
      ) : (
        <Options opts={q.opts} visible={visible} correct={r?.correct ?? null} picks={r ? s.players.map((p) => ({ p, i: r.out[p.seat]?.i ?? null })) : []} />
      )}
    </div>
  );
}
function Options({ opts, visible, correct, picks, picked }: { opts: string[]; visible: boolean; correct: number | null; picks: { p: Player; i: number | null }[]; picked?: number | null }) {
  return (
    <div className={`opts ${visible ? 'on' : ''} ${opts.some((o) => o.length > 42) ? 'tiny' : opts.some((o) => o.length > 21) ? 'small' : ''}`}>
      {opts.map((o, i) => (
        <div key={i} className={`opt c${i} ${correct === null ? '' : correct === i ? 'win' : 'lose'} ${picked === i ? 'picked' : ''}`}>
          <b>{LETTERS[i]}</b><span>{o.includes('_') ? <Masked q={o} /> : o}</span>
          <div className="faces">{picks.filter((x) => x.i === i).map(({ p }) => <Avatar key={p.seat} kind={p.avatar} face={correct === i ? 'radost' : 'smutek'} />)}</div>
        </div>
      ))}
    </div>
  );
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
      {b.opts.length > 0 && !boom && <Options opts={b.opts} visible correct={b.correct} picks={[]} picked={b.picked} />}
    </div>
  );
}

// ---------- souboj bzučáků ----------
function Buzzer({ s, b }: { s: GameState; b: S<'buzzer'> }) {
  const h = b.holder ? who(s, b.holder) : null;
  const title = b.phase === 'listen' ? 'Kdo zabzučí první?' : b.phase === 'answer' ? `Odpovídá ${h!.name}` : b.phase === 'right' ? `${h!.name} bere 400 bodů` : b.phase === 'wrong' ? `${h!.name} se plete` : 'Nikdo to nedal';
  return (
    <div className="question buzzer">
      <Bar title={title} s={s} right={<small>{b.cat}, otázka {b.no} z {b.of}</small>} />
      <h2 className={size(b.q)}>{b.q}</h2>
      {b.phase === 'listen' ? <div className="stagebuzz"><i className="domebig" /></div> : (
        <div className="duel">{h && <Avatar kind={h.avatar} face={b.phase === 'wrong' ? 'smutek' : b.phase === 'right' ? 'radost' : 'ok'} />}<Options opts={b.opts} visible correct={b.phase === 'wrong' ? null : b.correct} picks={[]} picked={b.picked} /></div>
      )}
    </div>
  );
}

// ---------- dorty, předávání, postřeh a odkrývačka ----------
function Pie({ s, x }: { s: GameState; x: S<'pie'> }) {
  const a = who(s, x.thrower), v = x.victim ? who(s, x.victim) : null, lit = useAim(x.order, x.stop);
  const title = !v ? (x.stop === null ? `${a.name} zastavuje terč` : 'Letí!') : x.out ? `${v.name} končí v bitvě` : 'Zásah!';
  return (
    <div className="pie">
      <Bar title={title} s={s} />
      {v ? (
        <div className="heist">
          <div><Avatar kind={a.avatar} face="radost" /><b>{a.name}</b></div>
          <div className="flight"><span className="throw"><CakeArt /></span></div>
          <div className="face"><Avatar kind={v.avatar} face="smutek" /><SplatArt /><b>{v.name}</b></div>
        </div>
      ) : (
        <div className="gallery">
          <div className="hand"><Avatar kind={a.avatar} face="radost" /><CakeArt /></div>
          <ul className={x.order.length > 5 ? 'many' : ''}>{x.order.map((seat) => { const p = who(s, seat); return <li key={seat} className={lit === seat ? (x.stop !== null ? 'lit locked' : 'lit') : ''}><Avatar kind={p.avatar} face={lit === seat ? 'smutek' : 'ok'} />{lit === seat && <CrosshairArt />}<b>{p.name}</b></li>; })}</ul>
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
      ) : <div className="duel"><Avatar kind={t.avatar} face={d.phase === 'right' ? 'radost' : done ? 'smutek' : 'ok'} /><Options opts={d.opts} visible correct={d.correct} picks={[]} picked={d.picked} /></div>}
    </div>
  );
}
function Hunt({ s, h }: { s: GameState; h: S<'hunt'> }) {
  const p = h.holder ? who(s, h.holder) : null, snap = h.mode === 'snap';
  const title = h.phase === 'ready' ? 'Připravte prsty' : h.phase === 'listen' ? (snap ? 'Bzuč na správnou odpověď' : `Teď za ${h.worth} bodů`) : h.phase === 'answer' ? `Odpovídá ${p!.name}` : h.phase === 'right' ? `${p!.name} bere ${h.worth} bodů` : h.phase === 'wrong' ? `${p!.name} se plete` : 'Nikdo to nedal';
  const face = p && <Avatar kind={p.avatar} face={h.phase === 'wrong' ? 'smutek' : h.phase === 'right' ? 'radost' : 'ok'} />;
  return (
    <div className={`question hunt ${h.mode}`}>
      <Bar title={title} s={s} right={<small>{h.cat}, otázka {h.no} z {h.of}</small>} />
      <h2 className={size(h.q)}>{h.q}</h2>
      {h.opts.length > 0 ? <div className={p ? 'duel' : ''}>{face}<Options opts={h.opts} visible correct={h.phase === 'wrong' ? null : h.correct} picks={[]} picked={h.picked} /></div>
        : snap && h.show ? <div className={`flashcard ${h.phase === 'wrong' ? 'miss' : ''}`} key={h.show}>{h.phase === 'wrong' && face}<b>{h.show}</b></div> : null}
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
    </div>
  );
}

// ---------- pulty hráčů ----------
function Desks({ s }: { s: GameState }) {
  const c = s.scene;
  const lit = new Set(c.k === 'question' ? c.answered : c.k === 'order' ? c.done : c.k === 'sabotage' ? c.ready : c.k === 'vote' ? Object.keys(c.votes).map(Number) : c.k === 'bomb' ? [c.holder] : c.k === 'buzzer' ? (c.holder ? [c.holder] : []) : c.k === 'bet' ? c.ready : c.k === 'guess' ? c.done : c.k === 'steal' ? [c.thief] : c.k === 'pie' ? [c.thrower] : c.k === 'dare' ? [c.target ?? c.chooser] : c.k === 'hunt' && c.holder ? [c.holder] : []);
  const gain = (seat: number): string | null => {
    if (c.k === 'question' && c.reveal && c.mode !== 'race') { const d = c.reveal.out[seat]?.delta; return d ? signed(d) : null; }
    if (c.k === 'guess' && c.reveal) { const d = c.reveal.out[seat]?.delta; return d ? signed(d) : null; }
    if (c.k === 'order' && c.reveal) { const d = c.reveal.out[seat]?.delta; return d ? signed(d) : null; }
    return null;
  };
  /** Co zrovna soutěžící dělá, podle scény. */
  const pose = (seat: number): Pose => {
    switch (c.k) {
      case 'question': { const o = c.reveal?.out[seat]; return c.reveal ? (o?.ok ? 'win' : 'lose') : c.answered.includes(seat) ? 'press' : 'think'; }
      case 'guess': { const o = c.reveal?.out[seat]; return c.reveal ? (o?.place === 1 ? 'win' : o?.delta ? 'idle' : 'lose') : c.done.includes(seat) ? 'press' : 'think'; }
      case 'order': { const o = c.reveal?.out[seat]; return c.reveal ? (o?.hits === 4 ? 'win' : o?.hits ? 'idle' : 'lose') : c.done.includes(seat) ? 'press' : 'think'; }
      case 'bomb': return c.phase === 'boom' ? (c.holder === seat ? 'lose' : 'win') : c.holder === seat ? 'shake' : 'idle';
      case 'buzzer': return c.holder === seat ? (c.phase === 'right' ? 'win' : c.phase === 'wrong' ? 'lose' : 'press') : c.out.includes(seat) ? 'lose' : c.phase === 'listen' ? 'think' : 'idle';
      case 'pie': return c.thrower === seat ? 'sly' : c.victim === seat ? 'lose' : 'idle';
      case 'dare': return c.phase === 'pick' ? (c.chooser === seat ? 'sly' : 'think') : c.target === seat ? (c.phase === 'answer' ? 'shake' : c.phase === 'right' ? 'win' : 'lose') : c.chooser === seat && c.phase === 'wrong' ? 'win' : 'idle';
      case 'hunt': return c.holder === seat ? (c.phase === 'right' ? 'win' : c.phase === 'wrong' ? 'lose' : 'press') : c.out.includes(seat) ? 'lose' : c.phase === 'listen' ? 'think' : 'idle';
      case 'steal': return c.thief === seat ? 'sly' : c.victim === seat ? 'lose' : 'idle';
      case 'sabotage': return c.list ? (c.list.some((x) => x.to === seat) ? 'lose' : c.list.some((x) => x.from === seat) ? 'sly' : 'idle') : c.ready.includes(seat) ? 'press' : 'think';
      case 'bet': return c.ready.includes(seat) ? 'press' : 'think';
      case 'vote': return c.joker === seat ? 'win' : seat in c.votes ? 'press' : 'idle';
      default: return 'idle';
    }
  };
  const race = c.k === 'question' && c.mode === 'race';
  return (
    <div className={`desks ${s.players.length > 8 ? 'tight' : ''}`} style={{ width: Math.min(1392, s.players.length * 248) }}>
      {c.k === 'bomb' && c.phase !== 'boom' && <div className="traveller" style={{ left: `${((s.players.findIndex((p) => p.seat === c.holder) + 0.5) / s.players.length) * 100}%` }}><BombArt heat={c.heat} /></div>}
      {s.players.map((p) => (
        <div key={p.seat} className={`desk ${lit.has(p.seat) ? 'lit' : ''} ${p.connected ? '' : 'off'}`}>
          {gain(p.seat) && <em>{gain(p.seat)}</em>}
          {s.marks && <Marks m={s.marks} seat={p.seat} />}
          <i className="cone" />
          {!race && <Contestant kind={p.avatar} seat={p.seat} pose={p.connected ? pose(p.seat) : 'idle'} />}
          {!race && <Legs kind={p.avatar} />}
          <div className="lectern">
            <div className="top"><i className="dome" /></div>
            <div className="plate"><span className={botLevel(p.pid) ? 'isbot' : ''}>{p.name}</span><b>{p.connected ? (race ? `${p.pos} m` : num(p.score)) : 'odpojen'}</b></div>
            <div className="post"><i /></div><div className="foot" />
          </div>
        </div>
      ))}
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
              <div className="bar-fill"><i style={{ width: `${(r.score / top) * 100}%` }} /><span>{p.name}</span></div>
              <strong>{num(r.score)}</strong><small className={r.delta < 0 ? 'down' : 'up'}>{r.delta ? signed(r.delta) : ''}</small>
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
          return <div key={place} className={`step p${place} ${on ? 'on' : ''}`}>{on && <><Avatar kind={who(s, seat).avatar} face="radost" /><span>{who(s, seat).name}</span></>}<div><b>{place}</b></div></div>;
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
  const [sfx, setSfx] = useState(true);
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
      <button aria-expanded={open} onClick={() => { setOpen(!open); setRounds(false); }}>Zvuk a hlas</button>
      {!demo && <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>Celá obrazovka</button>}
      {onLeave && <button onClick={onLeave}>Ukončit</button>}
      {rounds && !game.running && <div className="sheet"><h3>Počty otázek v kolech</h3><RoundSettings counts={game.counts} onChange={(c) => game.setCounts(c)} /></div>}
      {open && (
        <div className="sheet">
          <h3>Hlas moderátora</h3><p>{now}</p>{voice.trouble && <p className="trouble">{voice.trouble}</p>}
          {MODES.map(([m, label]) => <button key={m} aria-pressed={voice.mode === m} disabled={(m === 'cloud' && !voice.hasCloud) || (m === 'phone' && !voice.hasPhone())} onClick={() => { voice.mode = m; voice.cancel(); void voice.speak('Zkouška mikrofonu. Raz, dva, tři.'); redraw((x) => x + 1); }}>{label}</button>)}
          {voice.voices.length > 1 && src === 'cloud' && <><h3>Kdo moderuje</h3><div className="voices">{voice.voices.map((v) => <button key={v.id} aria-pressed={voice.voice === v.id} onClick={() => { voice.setVoice(v.id); store.set('voice', v.id); void voice.speak('Dobrý večer, dámy a pánové! Vítejte u kvízu. Kdo má dneska rychlejší prsty než ostatní?'); redraw((x) => x + 1); }}>{v.name}</button>)}</div></>}
          {src === 'cloud' && !demo && !game.running && <Prerecord key={voice.voice} voice={voice.voice} name={voice.voices.find((v) => v.id === voice.voice)?.name.split(',')[0] ?? ''} />}
          {!game.running && <><h3>Vyzkoušet publikum a efekty</h3>{SAMPLES.map(([k, t]) => <button key={k} onClick={() => sounds.play(k)}>{t}</button>)}</>}
          <h3>Zvuky a hudba</h3>
          <button aria-pressed={sfx} onClick={() => { setSfxVolume(!sfx); setSfx(!sfx); }}>{sfx ? 'zapnuté' : 'vypnuté'}</button>
          <h3>Pohyb světel ve studiu</h3>
          <button aria-pressed={!calm} onClick={() => setCalm(!calm)}>{calm ? 'vypnutý' : 'zapnutý'}</button>
        </div>
      )}
    </div>
  );
}
