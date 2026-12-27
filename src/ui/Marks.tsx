// Stav hráče v Dortové bitvě (zásahy) a v Bodu varu (teploměr).
import { useEffect, useRef, useState } from 'react';
import { hop } from '../game/aim.ts';
import type { Marks as M } from '../game/types.ts';

export function CakeArt() {
  return (
    <svg viewBox="0 0 200 170" className="cake" aria-hidden="true">
      <ellipse cx="100" cy="148" rx="92" ry="16" fill="#c9d6da" /><ellipse cx="100" cy="143" rx="92" ry="16" fill="#f3f8f9" />
      <path d="M24 92v42q0 18 76 18t76-18V92z" fill="#c98544" /><path d="M24 106v12q38 18 76 18t76-18v-12q-38 16-76 16t-76-16z" fill="#ff7aa8" />
      <path d="M20 92q0-20 16-26-2-22 22-24 8-22 34-16 22-18 42 2 26-4 28 20 20 6 18 44-10 14-20 2-10 18-22 2-12 18-26 2-12 16-24 0-14 16-24 0-12 12-22-2-10 8-22-4z" fill="#fff" />
      <path d="M58 60q14-14 28-2M102 44q16-10 30 4M52 82q10 8 22 0M118 78q14 8 26-2" fill="none" stroke="#dfeaee" strokeWidth="6" strokeLinecap="round" />
      <circle cx="102" cy="22" r="14" fill="#e0142f" /><circle cx="97" cy="17" r="4" fill="#ff9aa6" /><path d="M104 10q4-10 14-8" fill="none" stroke="#2f7d32" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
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
export function SplatArt() {
  return (
    <svg viewBox="0 0 200 200" className="splat" aria-hidden="true">
      <path d="M100 22q14 0 18 18 20-20 34-6t-2 32q30-4 32 16t-26 24q28 14 16 32t-38 2q2 34-20 36t-24-30q-14 30-34 20t0-38q-30 8-34-12t22-28Q16 78 24 60t38 0Q48 30 68 24t24 16q0-18 8-18z" fill="#fff" />
      <path d="M66 74q12-10 24 0M108 66q14-8 26 4M74 118q22 14 48 2" fill="none" stroke="#dbe7ea" strokeWidth="7" strokeLinecap="round" />
      <circle cx="142" cy="132" r="10" fill="#e0142f" /><path d="M70 140l14 6M118 40l12 8" stroke="#ff7aa8" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}

export function Marks({ m, seat }: { m: M; seat: number }) {
  const n = m.n[seat] ?? 0;
  if (m.kind === 'heat') return <span className="heat" role="img" aria-label={`Teplota ${n} z ${m.max}`}><i style={{ height: `${(n / m.max) * 100}%` }} /></span>;
  return <span className="cakes" role="img" aria-label={`Zásahy ${n} z ${m.max}`}>{Array.from({ length: m.max }, (_, i) => <i key={i} className={i < n ? 'hit' : ''} />)}</span>;
}
