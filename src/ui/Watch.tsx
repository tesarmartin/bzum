// Živé hry ve statistikách a sledování hry jako divák. Divák nic neovládá a nevidí víc než hráč na dálku; že hru může někdo sledovat, se hráč dozví při přihlášení.
import { useEffect, useMemo, useRef, useState } from 'react';
import { FarSound } from '../audio/far.ts';
import { mumble, unlockAudio } from '../audio/ctx.ts';
import { plural } from '../game/lines.ts';
import type { LiveGame } from '../game/live.ts';
import type { PhoneView } from '../game/types.ts';
import { remotePhone, type LinkStatus } from '../net/link.ts';
import { store, useLeft } from './common.tsx';
import { PhoneStudio, useStudioArt } from './PhoneStudio.tsx';
import { Safe } from './Safe.tsx';
import { Stage } from './Stage.tsx';

type Ask = <T>(body: object) => Promise<T>;

/** Kolik lidí je tu právě teď: hráči v běžících hrách a lidé, kteří mají otevřený web. */
export function Online({ ask }: { ask: Ask }) {
  const [d, setD] = useState<{ rows: LiveGame[]; web?: number } | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => { if (document.visibilityState === 'visible') void ask<{ rows: LiveGame[]; web?: number }>({ action: 'live' }).then((x) => { if (on) setD(x); }, () => {}); };
    load(); const t = setInterval(load, 20_000); document.addEventListener('visibilitychange', load);
    return () => { on = false; clearInterval(t); document.removeEventListener('visibilitychange', load); };
  }, []);
  const run = d?.rows.filter((g) => g.running) ?? [], play = run.reduce((s, g) => s + g.people, 0), wait = (d?.rows ?? []).filter((g) => !g.running).reduce((s, g) => s + g.people, 0), web = d?.web ?? 0;
  return (
    <section className="online" aria-live="polite"><h2>Právě online</h2>
      <p><b>{d ? play + wait + web : '–'}</b><span>{!d ? 'Zjišťuji…' : <>{run.length ? `${plural(play, 'člověk hraje', 'lidé hrají', 'lidí hraje')}, ${plural(run.length, 'hra', 'hry', 'her')}` : 'Nikdo zrovna nehraje'}{wait > 0 && <><br />{plural(wait, 'člověk čeká', 'lidé čekají', 'lidí čeká')} ve zveřejněném lobby</>}<br />{web ? `${plural(web, 'člověk si prohlíží', 'lidé si prohlíží', 'lidí si prohlíží')} web` : 'Web si nikdo neprohlíží'}</>}</span></p>
    </section>
  );
}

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

/** O kolik ms je divák za hrou. Všechno se zpozdí stejně, takže zvuk a obraz jdou spolu. */
const HOLD = 800;
function Watch({ code, pid, onClose }: { code: string; pid: string; onClose: () => void }) {
  const [view, setView] = useState<PhoneView | null>(null), [status, setStatus] = useState<LinkStatus>('connecting'), [offset, setOffset] = useState(0), [loud, setLoud] = useState(() => store.get<boolean>('loud') ?? true);
  const sound = useRef<FarSound | null>(null), first = useRef<HTMLButtonElement>(null), who = useMemo(() => ({ code, pid }), [code, pid]);
  useEffect(() => {
    let on = true;
    const s = (sound.current = new FarSound(who, HOLD)), link = remotePhone(code, pid);
    link.onStatus = (x) => { setStatus(x); if (x !== 'online') s.stop(); };
    link.onMsg = (m) => { if (m.t === 'view') setTimeout(() => { if (on) { setView(m.v); setOffset(Date.now() - m.now); } }, HOLD); if (m.t === 'cue') s.cue(m.c); };
    first.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => { on = false; window.removeEventListener('keydown', esc); link.close(); s.close(); };
  }, [who]);
  useEffect(() => { sound.current?.set(loud); }, [loud]);
  const v = view?.screen.k === 'watch' ? view.stage : null, art = useStudioArt(!!v, !!v?.her), left = useLeft(view?.timer ?? null, view?.paused, offset);
  const asked = v && 'q' in v.scene ? v.scene.q : '', line = v && v.say && !(asked && v.say.startsWith(asked)) ? v.say : '';
  const note = status === 'noroom' ? 'Hra už skončila.' : status === 'nohost' ? 'Hra je odpojená, čekám na návrat.' : status !== 'online' ? 'Připojuji…' : view && !v ? 'Tahle hra běží ve starší verzi a sledovat ji nejde.' : !v ? 'Čekám na obraz…' : view!.paused ? 'Hra má pauzu.' : '';
  return (
    <div className="watch" role="dialog" aria-label={`Sleduješ hru ${code}`}>
      <header><b>Sleduješ hru {code}</b><button aria-pressed={loud} onClick={() => { store.set('loud', !loud); setLoud(!loud); }}>{loud ? 'Vypnout zvuk' : 'Zapnout zvuk'}</button><button ref={first} onClick={onClose}>Zavřít</button></header>
      {note && <p className="wnote">{note}</p>}
      {v && <Safe retry={v} fallback={<p className="wnote">Tuhle chvíli ukázat neumíme, hned to naskočí.</p>}><div className="wbody"><div className="wcam">{art && <PhoneStudio v={v} me={-1} strip={false} line={line} level={() => sound.current?.level() ?? (v.talking ? mumble() : -1)} />}</div>
        <div className="winfo phone-in">{left && !view!.paused && <div className={`ptimer ${left.sec <= 5 ? 'hot' : ''}`}><i style={{ transform: `scaleX(${left.part})` }} /></div>}<Stage v={v} me={-1} full /></div></div></Safe>}
    </div>
  );
}
