// Dění ve studiu na mobilu: pro hráče, který hraje na dálku a na televizi nevidí.
import type { Stage as View, Tried } from '../game/types.ts';
import { Media } from './Media.tsx';
import { plural } from '../game/lines.ts';
import { Masked } from './Masked.tsx';
import { Avatar } from './Avatar.tsx';
import { CrosshairArt, Marks, useAim } from './Marks.tsx';
import { Verdict, FxIcon, LETTERS } from './common.tsx';

const num = (n: number) => n.toLocaleString('cs-CZ');
const sign = (n: number, unit = '') => `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n))}${unit}`;

export function Stage({ v, me, full, studio }: { /** Nahoře běží studio: tady stačí jen to, co v něm není vidět. */ studio?: boolean; v: View; me: number; /** Celé dění, ne jen pořadí pod ovládáním. */ full: boolean }) {
  const s = v.scene;
  const asked = 'q' in s ? s.q : '';
  const line = v.say && !(asked && v.say.startsWith(asked)) ? v.say : '';
  return (
    <section className={`stage ${full ? '' : 'slim'}`} aria-label="Dění ve studiu">
      {full && line && !studio && <p className="saying">{line}</p>}
      {full && <Now v={v} me={me} brief={studio ? me : undefined} />}
      {(!studio || ['scores', 'lobby'].includes(s.k) || ('reveal' in s && !!s.reveal && (s.k !== 'order' && s.k !== 'guess'))) && <Strip v={v} me={me} few={studio && s.k !== 'lobby'} />}
    </section>
  );
}

type Said = { name: string; i: number | null; me?: boolean };
/** Zelená je správně, červená je vybraná špatná odpověď. U každé stojí, kdo ji dal. */
function Opts({ opts, correct, picks = [], bad = [], short, think }: { /** Odpovídá někdo jiný: malé dlaždice, ať si můžou tipnout i ostatní. */ think?: boolean; bad?: number[]; opts: string[]; correct: number | null; picks?: Said[]; /** Vedle studia stačí správná odpověď a ty, které někdo dal. */ short?: boolean }) {
  return <ul className={`sopts judge ${think && !short ? 'think' : ''}`}>{opts.map((o, i) => {
    const mine = picks.filter((p) => p.i === i), win = correct === i, miss = !win && (bad.includes(i) || mine.length > 0);
    if (short && !win && !miss) return null;
    return <li key={i} className={`c${i} ${win ? 'win' : miss ? 'bad' : correct !== null ? 'lose' : ''}`}><b>{win || miss ? <Verdict ok={win} /> : LETTERS[i]}</b><span>{o.includes('_') ? <Masked q={o} /> : o}{mine.length > 0 && <small>{mine.map((p) => (p.me ? 'ty' : p.name)).join(', ')}</small>}</span></li>;
  })}</ul>;
}
function Now({ v: all, brief, me }: { me: number; v: View; /** Místo hráče, který kouká na studio. */ brief?: number }) {
  const v = all, sc = v.scene;
  const said = (tried: Tried[] = [], seat: number | null, i: number | null): Said[] => [...tried.filter((t) => t.seat !== seat || i === null), ...(seat !== null && i !== null ? [{ seat, i }] : [])].map((t) => ({ name: v.players.find((p) => p.seat === t.seat)?.name ?? '', i: t.i, me: t.seat === brief }));
  if (brief !== undefined && (sc.k === 'bomb' || sc.k === 'buzzer' || sc.k === 'dare' || (sc.k === 'hunt' && sc.opts.length > 0))) {
    const who = sc.k === 'dare' ? sc.target : sc.holder, wrong = sc.k !== 'bomb' && sc.phase === 'wrong' && sc.k !== 'dare';
    return sc.k === 'bomb' && (sc.phase === 'boom' || sc.phase === 'ready') ? null : <><h3>{sc.q}</h3><Opts short={sc.correct !== null && !wrong} think opts={sc.opts} bad={'bad' in sc ? sc.bad : []} correct={wrong ? null : sc.correct} picks={said('tried' in sc ? sc.tried : [], who, sc.picked)} /></>;
  }
  if (brief !== undefined && sc.k === 'order' && !sc.reveal) return <h3>{sc.q}</h3>;
  const s = v.scene;
  const name = (seat: number) => v.players.find((p) => p.seat === seat)?.name ?? '';
  switch (s.k) {
    case 'intro': return <ul className="srules">{s.rules.map((r) => <li key={r}>{r}</li>)}</ul>;
    case 'vote': return <><small className="scat">Další kolo: {s.round}</small><ul className="stext">{s.cats.map((c, i) => <li key={c.id} className={s.win === i ? 'win' : ''}><b>{c.name}</b> {v.players.filter((p) => s.votes[p.seat] === i).map((p) => p.name).join(', ')}</li>)}</ul></>;
    case 'question': {
      const r = s.reveal;
      if (brief !== undefined) return <><h3>{s.note ? <><s>{s.q}</s> {s.note}</> : s.q}</h3>{s.media && <Media m={s.media} shown={!!r} on={s.open} />}{!r && s.open && s.opts.length > 0 && <Opts think opts={s.opts} correct={null} />}{r && s.opts.length > 0 && <Opts short opts={s.opts} correct={r.correct ?? null} picks={v.players.map((p) => ({ name: p.name, i: r.out[p.seat]?.i ?? null, me: p.seat === brief }))} />}</>;
      return <><small className="scat">{s.cat}, {s.no}. otázka</small><h3>{s.note ? <><s>{s.q}</s> {s.note}</> : s.q}</h3>{s.media && <Media m={s.media} shown={!!r} on={s.open} />}{s.opts.length > 0 && <Opts opts={s.opts} correct={r?.correct ?? null} picks={r ? v.players.map((p) => ({ name: p.name, i: r.out[p.seat]?.i ?? null })) : []} />}</>;
    }
    case 'bomb': return <><small className="scat">{s.no}. bomba</small>{s.q && s.phase !== 'boom' && s.phase !== 'ready' && <><h3>{s.q}</h3><Opts opts={s.opts} correct={s.correct} picks={said([], s.holder, s.picked)} /></>}</>;
    case 'buzzer': return <><small className="scat">{s.cat}, {s.no}. otázka</small><h3>{s.q}</h3>{s.opts.length > 0 && <Opts bad={s.bad} opts={s.opts} correct={s.phase === 'wrong' ? null : s.correct} picks={said(s.tried, s.holder, s.picked)} />}</>;
    case 'pie': return s.victim === null ? <Running s={s} v={v} /> : null;
    case 'dare': return <><small className="scat">{s.cat}, {s.no}. otázka</small><h3>{s.q}</h3>{s.opts.length > 0 && <Opts opts={s.opts} correct={s.correct} picks={said([], s.target, s.picked)} />}</>;
    case 'hunt': return <><small className="scat">{s.cat}, {s.no}. otázka</small><h3>{s.q}</h3>{s.opts.length > 0 ? <Opts opts={s.opts} bad={s.bad} correct={s.phase === 'wrong' ? null : s.correct} picks={said(s.tried, s.holder, s.picked)} /> : s.show && <p className={`sshow ${s.phase === 'wrong' ? 'miss' : ''}`}>{s.phase === 'wrong' && <Verdict ok={false} />}{s.show}</p>}</>;
    case 'guess': {
      const r = s.reveal, show = (n: number) => `${s.unit ? num(n) : n} ${s.unit}`;
      return <><h3>{s.q}</h3>{r && <><p className="sexact">{show(r.value)}</p><ol className="stext">{v.players.flatMap((p) => { const o = r.out[p.seat]; return o && o.value !== null ? [{ p, o, value: o.value }] : []; }).sort((a, b) => a.o.place - b.o.place).filter((x, i) => brief === undefined || i < 3 || x.p.seat === brief).map(({ p, o, value }) => <li key={p.seat} className={o.place === 1 ? 'win' : ''}><b>{o.place}. {p.name}</b> {show(value)}</li>)}</ol></>}</>;
    }
    case 'order': return <><h3>{s.q}</h3>{!(s.reveal && s.reveal.out[me]) && <ol className="stext">{s.reveal ? s.reveal.items.map(([t, note], i) => <li key={t}><b>{i + 1}. {t}</b> {note}</li>) : s.items.map((t) => <li key={t}>{t}</li>)}</ol>}{s.reveal && <ul className="stext">{v.players.filter((p) => p.seat !== me && s.reveal!.out[p.seat]).map((p) => <li key={p.seat}><b>{p.name}</b> {s.reveal!.out[p.seat]!.hits} ze 4 správně</li>)}</ul>}</>;
    case 'sabotage': return s.list && s.list.length > 0 ? <ul className="stext">{s.list.map((a, i) => <li key={i} className="sfx"><b>{name(a.from)}</b><FxIcon fx={a.fx} size={30} /><b>{name(a.to)}</b></li>)}</ul> : null;
    case 'podium': {
      const all = Math.min(3, s.order.length);
      if (brief !== undefined) return s.awardsShown > 0 ? <ul className="stext">{s.awards.slice(0, s.awardsShown).map((a) => <li key={a.title}><b>{a.title}:</b> {name(a.seat)}, {a.why}</li>)}</ul> : null;
      return <><ol className="stext">{s.order.slice(0, all).map((seat, i) => ({ seat, i })).filter(({ i }) => all - 1 - i < s.shown).map(({ seat, i }) => <li key={seat} className={i ? '' : 'win'}><b>{i + 1}. {name(seat)}</b></li>)}</ol>
        {s.awardsShown > 0 && <ul className="stext">{s.awards.slice(0, s.awardsShown).map((a) => <li key={a.title}><b>{a.title}:</b> {name(a.seat)}, {a.why}</li>)}</ul>}</>;
    }
    default: return null;
  }
}

/** Běžící terč pro ty, kdo na televizi nevidí. */
function Running({ s, v }: { s: Extract<View['scene'], { k: 'pie' }>; v: View }) {
  const lit = useAim(s.order, s.stop);
  return <div className="aim small"><ul className={s.order.length > 4 ? 'many' : ''}>{s.order.map((seat) => { const p = v.players.find((x) => x.seat === seat)!; return <li key={seat} className={lit === seat ? 'lit' : ''}><Avatar kind={p.avatar} />{lit === seat && <CrosshairArt />}<b>{p.name}</b><small>{num(p.score)}</small></li>; })}</ul></div>;
}

/** Pořadí hráčů, ve finále podle ujetých metrů. U posledního vyhodnocení i kolik kdo získal. */
function Strip({ v, me, few }: { /** Vedle studia stačí první tři a já. */ few?: boolean; v: View; me: number }) {
  const s = v.scene;
  if (s.k === 'podium') return null;
  const lobby = s.k === 'lobby';
  const race = s.k === 'question' && s.mode === 'race';
  const gain = (seat: number): number => (s.k === 'scores' ? s.rows.find((r) => r.seat === seat)?.delta : (s.k === 'question' || s.k === 'guess' || s.k === 'order') ? s.reveal?.out[seat]?.delta : 0) ?? 0;
  const done = s.k === 'question' ? s.answered : s.k === 'guess' || s.k === 'order' ? s.done : s.k === 'bet' || s.k === 'sabotage' ? s.ready : s.k === 'bomb' ? [s.holder] : (s.k === 'buzzer' || s.k === 'hunt') && s.holder ? [s.holder] : s.k === 'dare' ? [s.target ?? s.chooser] : s.k === 'pie' ? [s.thrower] : s.k === 'vote' ? Object.keys(s.votes).map(Number) : [];
  const rows = [...v.players].sort((a, b) => (race ? b.pos - a.pos : 0) || b.score - a.score).filter((p, i, l) => !few || l.length <= 4 || i < (l.findIndex((x) => x.seat === me) < 4 ? 4 : 3) || p.seat === me);
  return (
    <ol className="strip">{rows.map((p) => {
      const d = gain(p.seat);
      return <li key={p.seat} className={`${p.seat === me ? 'mine' : ''} ${done.includes(p.seat) ? 'lit' : ''} ${p.connected ? '' : 'off'}`}><Avatar kind={p.avatar} size={26} /><span>{p.name}</span>{v.marks && <Marks m={v.marks} seat={p.seat} />}{d !== 0 && <em className={d > 0 ? 'up' : 'down'}>{sign(d, race ? ' m' : '')}</em>}{!lobby && <b>{race ? `${p.pos} m` : num(p.score)}</b>}</li>;
    })}<li className="sr">{plural(rows.length, 'hráč', 'hráči', 'hráčů')}</li></ol>
  );
}
