// Živé hry ve statistikách a sledování hry jako divák. Divák nic neovládá a nevidí víc než hráč na dálku; hráčům se ukáže, že je tu.
import { useEffect, useMemo, useRef, useState } from 'react';
import { FarSound } from '../audio/far.ts';
import { unlockAudio } from '../audio/ctx.ts';
import { plural } from '../game/lines.ts';
import type { LiveGame } from '../game/live.ts';
import type { PhoneView } from '../game/types.ts';
import { remotePhone, type LinkStatus } from '../net/link.ts';
import { store, useLeft } from './common.tsx';
import { PhoneStudio, useStudioArt } from './PhoneStudio.tsx';
import { Stage } from './Stage.tsx';

type Ask = <T>(body: object) => Promise<T>;

export function LiveGames({ ask }: { ask: Ask }) {
  const [rows, setRows] = useState<LiveGame[] | null>(null), [err, setErr] = useState(''), [open, setOpen] = useState<{ code: string; pid: string } | null>(null);
  useEffect(() => {
    if (open) return;
    let on = true;
    const load = () => { if (document.visibilityState === 'visible') void ask<{ rows: LiveGame[] }>({ action: 'live' }).then((d) => { if (on) { setRows(d.rows); setErr(''); } }, (e: Error) => { if (on) setErr(e.message); }); };
    load(); const t = setInterval(load, 15_000);
    return () => { on = false; clearInterval(t); };
  }, [open]);
  const watch = async (code: string) => { unlockAudio(); try { setOpen({ code, pid: (await ask<{ pid: string }>({ action: 'watch', text: code })).pid }); } catch (e) { setErr((e as Error).message); } };
  return (
    <section className="livegames"><h2>Právě se hraje</h2>
      {err && <p className="err" role="alert">{err}</p>}
      {rows && (rows.length === 0 ? <p>Teď zrovna nikdo nehraje.</p> : <ul className="rows">{rows.map((g) => (
        <li key={g.code}><div className="plain"><span className="rn">{g.running ? `${g.round}. kolo z ${g.rounds}` : 'Čeká v lobby'}<small>{plural(g.people, 'člověk', 'lidé', 'lidí')}, {g.noTv ? 'bez televize' : 'na televizi'}{g.name ? `, vede ${g.name}` : ''}, místnost {g.code}</small></span><button className="watchbtn" onClick={() => void watch(g.code)}>Sledovat</button></div></li>))}</ul>)}
      {open && <Watch key={open.pid} {...open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Watch({ code, pid, onClose }: { code: string; pid: string; onClose: () => void }) {
  const [view, setView] = useState<PhoneView | null>(null), [status, setStatus] = useState<LinkStatus>('connecting'), [offset, setOffset] = useState(0), [loud, setLoud] = useState(() => store.get<boolean>('loud') ?? true);
  const sound = useRef<FarSound | null>(null), first = useRef<HTMLButtonElement>(null), who = useMemo(() => ({ code, pid }), [code, pid]);
  useEffect(() => {
    const s = (sound.current = new FarSound(who)), link = remotePhone(code, pid);
    link.onStatus = (x) => { setStatus(x); if (x !== 'online') s.stop(); };
    link.onMsg = (m) => { if (m.t === 'view') { setView(m.v); setOffset(Date.now() - m.now); } if (m.t === 'cue') s.cue(m.c); };
    first.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('keydown', esc); link.close(); s.close(); };
  }, [who]);
  useEffect(() => { sound.current?.set(loud); }, [loud]);
  const v = view?.screen.k === 'watch' ? view.stage : null, art = useStudioArt(!!v, !!v?.her), left = useLeft(view?.timer ?? null, view?.paused, offset);
  const asked = v && 'q' in v.scene ? v.scene.q : '', line = v && v.say && !(asked && v.say.startsWith(asked)) ? v.say : '';
  const note = status === 'noroom' ? 'Hra už skončila.' : status === 'nohost' ? 'Hra je odpojená, čekám na návrat.' : status !== 'online' ? 'Připojuji…' : view && !v ? 'Tahle hra běží ve starší verzi a sledovat ji nejde.' : !v ? 'Čekám na obraz…' : view!.paused ? 'Hra má pauzu.' : '';
  return (
    <div className="watch" role="dialog" aria-label={`Sleduješ hru ${code}`}>
      <header><b>Sleduješ hru {code}</b><button aria-pressed={loud} onClick={() => { store.set('loud', !loud); setLoud(!loud); }}>{loud ? 'Vypnout zvuk' : 'Zapnout zvuk'}</button><button ref={first} onClick={onClose}>Zavřít</button></header>
      {note && <p className="wnote">{note}</p>}
      {v && <div className="wbody"><div className="wcam">{art && <PhoneStudio v={v} me={-1} strip={false} line={line} level={() => 0.35 + 0.35 * Math.sin(performance.now() / 70) * Math.sin(performance.now() / 190)} />}</div>
        <div className="winfo phone-in">{left && !view!.paused && <div className={`ptimer ${left.sec <= 5 ? 'hot' : ''}`}><i style={{ transform: `scaleX(${left.part})` }} /></div>}<Stage v={v} me={-1} full /></div></div>}
    </div>
  );
}

/** Hráči vždycky vidí, že se na ně někdo dívá. */
export function Watched({ n }: { n: number }) {
  if (!n) return null;
  return <span className="watched" role="status"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 12q10-13 20 0q-10 13-20 0z" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="3.4" fill="currentColor" /></svg><i>Hru sleduje divák</i></span>;
}
