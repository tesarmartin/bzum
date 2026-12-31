// Ohlašování hry na vývěsku a její čtení na úvodní stránce.
import { useEffect, useState } from 'react';
import type { Game } from '../game/engine.ts';
import type { Room } from './link.ts';

import type { GameCard, Live } from '../game/live.ts';
export type { GameCard, Live };

const IDLE = 10 * 60_000;
/** Dokud hra trvá, dává o sobě vědět při každé změně a pak každých 50 vteřin. Bez zveřejnění se přezdívka ani nepošle. */
export function announce(game: Game, room: Room): () => void {
  /** Od kdy hra stojí na pauze. Po deseti minutách se bere jako opuštěná a mezi běžící se nepočítá, dokud se zase nespustí. */
  let stopped = 0;
  let last = '', shown = false, soon: ReturnType<typeof setTimeout> | undefined;
  const card = () => {
    stopped = game.state.paused ? stopped || Date.now() : 0;
    const rounds = game.show.filter((s) => s !== 'vote' && s !== 'podium'), done = game.show.slice(0, game.step + 1).filter((s) => s !== 'vote' && s !== 'podium').length;
    // Na vyhlášení vítězů už hra končí, přidávat se nemá smysl.
    const left = !!stopped && Date.now() - stopped > IDLE, ending = left || game.state.scene.k === 'podium', people = game.people().length;
    return { running: game.running && !ending, open: game.open && !ending && (!game.running || game.stay), name: game.open ? game.chief()?.name ?? '' : '', people, room: game.room(), noTv: game.noTv, round: Math.max(1, Math.min(rounds.length, done + (game.show[game.step] === 'vote' ? 1 : 0))), rounds: rounds.length };
  };
  const send = (force: boolean) => {
    const c = card(), json = JSON.stringify(c), on = c.running || c.open;
    if (!force && json === last) return;
    last = json;
    if (!on && !shown) return;
    shown = on;
    void fetch('/api/hra', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...c, ...room }) }).catch(() => { last = ''; });
  };
  const off = game.subscribe(() => { soon ??= setTimeout(() => { soon = undefined; send(false); }, 1500); });
  const beat = setInterval(() => send(true), 50_000);
  const bye = () => { if (shown) { shown = false; last = ''; navigator.sendBeacon?.('/api/hra', JSON.stringify({ ...room, gone: true })); } };
  const back = (e: PageTransitionEvent) => { if (e.persisted) send(true); };
  window.addEventListener('pagehide', bye); window.addEventListener('pageshow', back);
  send(false);
  return () => { off(); clearTimeout(soon); clearInterval(beat); window.removeEventListener('pagehide', bye); window.removeEventListener('pageshow', back); bye(); };
}

/** Vývěska pro úvodní stránku, obnovuje se jednou za minutu a při návratu na stránku. */
export function useLive(): Live | null {
  const [live, setLive] = useState<Live | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => { if (document.visibilityState === 'visible') void fetch('/api/hry').then((r) => (r.ok ? r.json() : null)).then((d: Live | null) => { if (on && d && Array.isArray(d.open)) setLive(d); }).catch(() => {}); };
    load();
    const t = setInterval(load, 60_000);
    document.addEventListener('visibilitychange', load);
    return () => { on = false; clearInterval(t); document.removeEventListener('visibilitychange', load); };
  }, []);
  return live;
}
