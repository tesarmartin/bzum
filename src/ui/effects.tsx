// Patálie na mobilu. Každá obaluje tlačítka s odpověďmi a hlídá, kdy se dá konečně odpovědět.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Fx } from '../game/types.ts';

const buzz = (p: number | number[]) => navigator.vibrate?.(p);

const REST = 400;
/** Kdy se displeje někdo naposledy dotkl a jestli na něm prst pořád je. */
let touched = -Infinity, held = false;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { touched = performance.now(); held = true; }, true);
  for (const e of ['pointerup', 'pointercancel']) window.addEventListener(e, () => { touched = performance.now(); held = false; }, true);
}
/** Po rozbití ledu nebo po bzučáku prst ještě chvíli klepe setrvačností. Neviditelná vrstva ty klepance pohltí a pustí k odpovědím, až je prst v klidu. */
function useCalm(over: boolean, onDone: () => void) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!over) return;
    let t: ReturnType<typeof setTimeout>;
    const arm = (ms: number) => { clearTimeout(t); t = setTimeout(() => done.current(), ms); };
    const down = () => arm(1500), move = (e: globalThis.PointerEvent) => { if (e.pointerType !== 'mouse') arm(1500); }, up = () => arm(REST);
    arm(held ? 1500 : REST); // leží-li prst na displeji, čeká se na zvednutí
    window.addEventListener('pointerdown', down, true); window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    return () => { clearTimeout(t); window.removeEventListener('pointerdown', down, true); window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); };
  }, [over]);
}
/** Odpovědi naskočily pod prstem, který ještě buší do bzučáku. */
function Settle({ onDone }: { onDone: () => void }) { useCalm(true, onDone); return <div className="fx done" />; }

function Ice({ onDone }: { onDone: () => void }) {
  const [hits, setHits] = useState<{ x: number; y: number }[]>([]);
  const over = hits.length >= 5;
  useCalm(over, onDone);
  const hit = (e: PointerEvent<HTMLDivElement>) => {
    if (over) return;
    const r = e.currentTarget.getBoundingClientRect();
    const next = [...hits, { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }];
    buzz(30);
    setHits(next);
  };
  return (
    <div className={`fx ice ${over ? 'done' : ''}`} onPointerDown={hit}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0 0L38 0 20 30zM100 0L70 24 100 50zM0 100L30 70 0 45zM100 100L60 78 80 60z" fill="#fff" opacity=".35" />
        {hits.map((h, i) => <g key={i} stroke="#fff" strokeWidth=".9" fill="none" transform={`translate(${h.x} ${h.y}) rotate(${i * 47})`}><path d="M0 0l22-8 8 6M0 0l-9 21 5 12M0 0l-24-6-9 6M0 0l8-24M0 0l16 18 12 1" /></g>)}
      </svg>
      <p>Klepej!<b>{Math.max(0, 5 - hits.length)}</b></p>
    </div>
  );
}

const PAINT = ['#ff5fa2', '#7a3ff2', '#00b8a9'];
function Paint({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const cells = useRef(new Set<number>());
  const done = useRef(false);
  const [over, setOver] = useState(false);
  useCalm(over, onDone);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!;
    c.width = 300; c.height = 400;
    g.fillStyle = PAINT[0]!; g.fillRect(0, 0, 300, 400);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = PAINT[i % 3]!;
      const x = Math.random() * 300, y = Math.random() * 400, r = 18 + Math.random() * 46;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillRect(x - r * 0.25, y, r * 0.5, r * (1.4 + Math.random()));
    }
    g.fillStyle = '#fff'; g.font = '700 26px "Archivo", sans-serif'; g.textAlign = 'center';
    g.fillText('Setři mě prstem!', 150, 205);
  }, []);
  const wipe = (e: PointerEvent<HTMLCanvasElement>) => {
    if (done.current || (e.type === 'pointermove' && e.pointerType === 'mouse' && !e.buttons)) return;
    const c = e.currentTarget, r = c.getBoundingClientRect(), g = c.getContext('2d')!;
    const p = { x: ((e.clientX - r.left) / r.width) * 300, y: ((e.clientY - r.top) / r.height) * 400 };
    const from = e.type === 'pointerdown' ? p : (last.current ?? p);
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 84; g.lineCap = 'round';
    g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(p.x + 0.1, p.y); g.stroke();
    last.current = p;
    // setřenou plochu počítáme na mřížce 10 × 10
    const n = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / 15));
    for (let s = 0; s <= n; s++) {
      const x = from.x + ((p.x - from.x) * s) / n, y = from.y + ((p.y - from.y) * s) / n;
      for (let i = 0; i < 100; i++) if (Math.hypot((i % 10) * 30 + 15 - x, Math.floor(i / 10) * 40 + 20 - y) < 42) cells.current.add(i);
    }
    if (cells.current.size > 62) { done.current = true; buzz(40); setOver(true); }
  };
  return <canvas ref={ref} className={`fx paint ${over ? 'done' : ''}`} onPointerDown={wipe} onPointerMove={wipe} />;
}

export function Effects({ fx, children }: { fx: Fx[]; children: ReactNode }) {
  const [gone, setGone] = useState<Fx[]>([]);
  const [busy, setBusy] = useState(() => performance.now() - touched < 700);
  const box = useRef<HTMLDivElement>(null);
  const has = (f: Fx) => fx.includes(f) && !gone.includes(f);
  const dark = has('tma');
  const light = (e: PointerEvent) => {
    if (!dark) return;
    const r = box.current!.getBoundingClientRect();
    box.current!.style.setProperty('--x', `${((e.clientX - r.left) / r.width) * 100}%`);
    box.current!.style.setProperty('--y', `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  return (
    <div ref={box} className={`fxbox ${has('zrcadlo') ? 'mirror' : ''} ${dark ? 'blackout' : ''}`} onPointerMove={light} onPointerDown={light}>
      {children}
      {dark && <div className="fx dark"><p>Svítíš si prstem</p></div>}
      {busy && !has('led') && !has('barva') && <Settle onDone={() => setBusy(false)} />}
      {has('led') ? <Ice onDone={() => { setGone((g) => [...g, 'led']); setBusy(false); }} /> : has('barva') && <Paint onDone={() => { setGone((g) => [...g, 'barva']); setBusy(false); }} />}
    </div>
  );
}
