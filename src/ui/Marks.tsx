// Stav hráče v Dortové bitvě (zásahy) a v Bodu varu (teploměr).
import { useEffect, useRef, useState } from 'react';
import { hop } from '../game/aim.ts';
import type { Marks as M } from '../game/types.ts';

/** Terč, který běhá po soupeřích. */
export function CrosshairArt() {
  return <svg viewBox="0 0 200 200" className="crosshair" aria-hidden="true"><g fill="none" stroke="#fff" strokeWidth="18"><circle cx="100" cy="100" r="78" /><path d="M100 4v50M100 146v50M4 100h50M146 100h50" /></g><g fill="none" stroke="#e0142f" strokeWidth="10"><circle cx="100" cy="100" r="78" /><path d="M100 6v46M100 148v46M6 100h46M148 100h46" /></g><circle cx="100" cy="100" r="7" fill="#e0142f" /></svg>;
}
/** Místo, na kterém terč zrovna je; po zastavení `stop`. */
export function useAim(order: number[], stop: number | null): number {
  const [now, setNow] = useState(0), t0 = useRef(performance.now());
  useEffect(() => {
    if (stop !== null) return;
    const i = setInterval(() => setNow(hop(performance.now() - t0.current)), 25);
    return () => clearInterval(i);
  }, [stop]);
  return stop ?? order[now % order.length]!;
}
export function Marks({ m, seat }: { m: M; seat: number }) {
  const n = m.n[seat] ?? 0;
  if (m.kind === 'heat') return <span className="heat" role="img" aria-label={`Teplota ${n} z ${m.max}`}><i style={{ height: `${(n / m.max) * 100}%` }} /></span>;
  return <span className="cakes" role="img" aria-label={`Zásahy ${n} z ${m.max}`}>{Array.from({ length: m.max }, (_, i) => <i key={i} className={i < n ? 'hit' : ''} />)}</span>;
}
