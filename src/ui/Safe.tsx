// Pojistky, aby hráč ani divák nikdy nezůstal před prázdnou obrazovkou.
import { Component, useEffect, type ReactNode } from 'react';

/** Když se část stránky nepodaří vykreslit, ukáže `fallback`. Po změně `retry` to zkusí znovu. */
export class Safe extends Component<{ children: ReactNode; fallback: ReactNode; retry?: unknown; onFail?: () => void }, { bad: boolean }> {
  override state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  override componentDidCatch(e: unknown) { console.error(e); this.props.onFail?.(); }
  override componentDidUpdate(p: { retry?: unknown }) { if (this.state.bad && p.retry !== this.props.retry) this.setState({ bad: false }); }
  override render() { return this.state.bad ? this.props.fallback : this.props.children; }
}

/** Hra i hráč se po načtení stránky vrátí tam, kde byli. Podruhé brzy po sobě už se stránka sama nenačte, ať se netočí dokola. */
function again() {
  try {
    if (Date.now() - Number(sessionStorage.getItem('bzum:pad') ?? 0) < 30_000) return;
    sessionStorage.setItem('bzum:pad', String(Date.now()));
    location.reload();
  } catch { /* bez úložiště zůstane tlačítko */ }
}
export const SafeApp = ({ children }: { children: ReactNode }) => (
  <Safe onFail={again} fallback={<div className="crash" role="alert"><h1>Obraz se zasekl</h1><p>Načti stránku znovu, vrátíš se tam, kde jsi byl.</p><button onClick={() => location.reload()}>Načíst znovu</button></div>}>{children}</Safe>
);

/** Úvodní stránka otevřená od včera by založila hru ve staré verzi. Dokud se nic neděje, načte se nová. */
export function useFresh() {
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let last = Date.now();
    const mine = document.querySelector<HTMLScriptElement>('script[type=module][src]')?.getAttribute('src');
    const check = async () => {
      if (!mine || document.visibilityState !== 'visible' || Date.now() - last < 60_000) return;
      last = Date.now();
      try {
        const r = await fetch('/', { cache: 'no-store' }), html = r.ok ? await r.text() : '';
        const busy = !!document.querySelector('[role=dialog], dialog[open]') || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');
        if (html.includes('type="module"') && !html.includes(mine) && !busy) location.reload();
      } catch { /* bez připojení nevadí */ }
    };
    const t = setInterval(check, 120_000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, []);
}
