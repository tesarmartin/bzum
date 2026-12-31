import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Fx } from '../game/types.ts';

export const LETTERS = ['A', 'B', 'C', 'D'];

/** Plátno s pevným rozlišením, které se zvětší přesně na obrazovku. Text je tak čitelný na každé televizi stejně. */
export function Fit({ w, h, className, children }: { w: number; h: number; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [s, setS] = useState({ k: 0, x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => {
      const k = Math.min(el.clientWidth / w, el.clientHeight / h);
      setS({ k, x: (el.clientWidth - w * k) / 2, y: (el.clientHeight - h * k) / 2 });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);
  return (
    <div ref={box} className={`fit ${className ?? ''}`}>
      <div style={{ position: 'absolute', width: w, height: h, transformOrigin: '0 0', transform: `translate(${s.x}px,${s.y}px) scale(${s.k})`, visibility: s.k ? 'visible' : 'hidden' }}>{children}</div>
    </div>
  );
}

/** Zbývající podíl času 0–1 a celé sekundy. `offset` srovnává hodiny mobilu s televizí. */
export function useLeft(timer: { end: number; dur: number } | null, paused = false, offset = 0) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!timer || paused) return;
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(i);
  }, [timer?.end, paused]);
  if (!timer) return null;
  const ms = Math.max(0, Math.min(timer.dur, timer.end - (now - offset)));
  return { part: ms / timer.dur, sec: Math.ceil(ms / 1000) };
}

export function FxIcon({ fx, size = 48 }: { fx: Fx; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      {fx === 'led' && <><path d="M24 3l17 10v21L24 45 7 34V13z" fill="#a9e6f7" /><path d="M24 3l6 18-6 24-7-22z" fill="#e6fbff" /><path d="M7 13l10 10L7 34M41 13L30 21l11 13" stroke="#4aa9c6" strokeWidth="2.5" fill="none" /></>}
      {fx === 'barva' && <><path d="M8 20q-4-14 12-14 6-6 13 0 12 2 9 14 5 10-5 12v8q-3 5-6 0v-6q-3 2-6 0v9q-4 6-7 0v-9Q4 34 8 20z" fill="#ff5fa2" /><circle cx="19" cy="17" r="4" fill="#ffc1dc" /></>}
      {fx === 'zrcadlo' && <><rect x="7" y="4" width="34" height="40" rx="17" fill="#c78a00" /><rect x="12" y="9" width="24" height="30" rx="12" fill="#cfeef2" /><path d="M18 26l10-12M21 32l11-13" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></>}
      {fx === 'tma' && <><circle cx="24" cy="20" r="14" fill="#39454a" /><path d="M18 34h12v6q-6 6-12 0z" fill="#8fa3a8" /><path d="M19 22l5-6 1 6 5-1" stroke="#8fa3a8" strokeWidth="2.5" fill="none" /><path d="M6 6l36 36" stroke="#e5263a" strokeWidth="5" strokeLinecap="round" /></>}
    </svg>
  );
}

export const store = {
  get<T>(key: string): T | null { try { return JSON.parse(localStorage.getItem(`bzum-${key}`) ?? 'null') as T | null; } catch { return null; } },
  set(key: string, v: unknown) { try { v === null ? localStorage.removeItem(`bzum-${key}`) : localStorage.setItem(`bzum-${key}`, JSON.stringify(v)); } catch { /* soukromé okno */ } },
};

const TELLY = /SMART-?TV|SmartTV|Tizen|Web0S|webOS|NetCast|BRAVIA|Android TV|GoogleTV|Google TV|CrKey|AFT[A-Z]|HbbTV|VIDAA|Hisense|Viera|Philips/i;
/** Nenechá displej během hry zhasnout. */
export function useAwake() {
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    const get = () => { if (document.visibilityState === 'visible') (navigator as any).wakeLock?.request('screen').then((l: typeof lock) => { lock = l; }).catch(() => {}); };
    get();
    document.addEventListener('visibilitychange', get);
    // Televize tuhle žádost většinou neznají. Spořič u nich zdrží přehrávané video, proto v rohu běží nenápadná smyčka bez zvuku.
    let film: HTMLVideoElement | null = null;
    const play = () => { if (film?.paused && document.visibilityState === 'visible') void film.play()?.catch(() => {}); };
    if (TELLY.test(navigator.userAgent)) {
      film = document.createElement('video');
      film.muted = film.loop = film.playsInline = true;
      film.setAttribute('aria-hidden', 'true'); film.tabIndex = -1;
      film.style.cssText = 'position:fixed;left:0;bottom:0;width:8px;height:8px;opacity:.05;pointer-events:none;z-index:1';
      film.src = `${import.meta.env.BASE_URL}zvuky/bdi.mp4`;
      document.body.appendChild(film); play();
    }
    const again = film ? setInterval(play, 20_000) : undefined;
    return () => { document.removeEventListener('visibilitychange', get); void lock?.release().catch(() => {}); clearInterval(again); film?.pause(); film?.remove(); };
  }, []);
}

/** Zelená fajfka a červený křížek. Kreslené, protože písmo staré televize je mít nemusí. */
export const Verdict = ({ ok }: { ok: boolean }) => <svg className={`verdict ${ok ? 'yes' : 'no'}`} viewBox="0 0 24 24" role="img" aria-label={ok ? 'správně' : 'špatně'}><path d={ok ? 'M4 13l5.500 5.500L20 6' : 'M5.500 5.500l13 13M18.500 5.500l-13 13'} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
