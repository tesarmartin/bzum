// Televizní studio: LED stěna, rampa se světly, lesklé pódium. Barvu světel určuje právě běžící kolo (třída lt-…).
import { memo } from 'react';
import type { Scene } from '../game/types.ts';

export type Light = 'main' | 'fast' | 'truth' | 'buzzer' | 'bomb' | 'bet' | 'guess' | 'sabotage' | 'steal' | 'order' | 'race' | 'gold' | 'pie' | 'boil' | 'dare' | 'snap' | 'slow';
const BY_TITLE: Record<string, Light> = { 'Rychlé prsty': 'fast', 'Pravda, nebo lež': 'truth', 'Souboj bzučáků': 'buzzer', 'Horká brambora': 'bomb', 'Vsaď si': 'bet', 'Tipni číslo': 'guess', Sabotáže: 'sabotage', Zlodějna: 'steal', 'Seřaď to': 'order', 'Finálový sprint': 'race', 'Dortová bitva': 'pie', 'Bod varu': 'boil', 'Hoď to na druhého': 'dare', Postřeh: 'snap', Odkrývačka: 'slow' };

export function lightFor(s: Scene): Light {
  if (s.k === 'intro') return BY_TITLE[s.title] ?? 'main';
  if (s.k === 'question' || s.k === 'hunt') return s.mode;
  if (s.k === 'podium' || s.k === 'scores') return 'gold';
  if (s.k === 'lobby' || s.k === 'vote') return 'main';
  return s.k;
}

const COLS = Array.from({ length: 24 }, (_, i) => i);
const LAMPS = [150, 520, 890, 1260, 1630];

const VB = { viewBox: '0 0 1920 1080', 'aria-hidden': true } as const;

/** Pohyblivé části jsou samostatné vrstvy, které skládá grafická karta. Celé pozadí se tak nemusí překreslovat. */
export const Studio = memo(function Studio({ crowd }: { crowd: boolean }) {
  return (
    <div className="studio-bg">
      <svg {...VB}>
        <defs>
          <linearGradient id="g-led" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="s2" stopOpacity=".1" /><stop offset=".62" className="s2" stopOpacity=".95" /><stop offset="1" className="s1" /></linearGradient>
          <linearGradient id="g-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="s1" stopOpacity=".62" /><stop offset=".16" className="s2" stopOpacity=".62" /><stop offset="1" stopColor="#02090d" /></linearGradient>
          <linearGradient id="g-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".3" className="s1" stopOpacity=".2" /><stop offset="1" className="s1" stopOpacity="0" /></linearGradient>
          <radialGradient id="g-pool"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".4" className="s1" stopOpacity=".34" /><stop offset="1" className="s1" stopOpacity="0" /></radialGradient>
          <radialGradient id="g-dark" cx=".5" cy=".4" r=".75"><stop offset=".45" stopColor="#02090d" stopOpacity="0" /><stop offset="1" stopColor="#02090d" stopOpacity=".88" /></radialGradient>
        </defs>
        <rect width="1920" height="1080" fill="#030d13" />
      </svg>
      {/* LED stěna: dvě vrstvy, které se střídavě rozsvěcují */}
      {[0, 1].map((g) => (
        <svg key={g} {...VB} className={`led led${g}`}>
          {COLS.filter((i) => ((i * 7) % 5) % 2 === g).map((i) => { const h = 260 + 230 * Math.abs(Math.sin(i * 0.9)) + (i % 2) * 90; return <rect key={i} x={i * 80 + 5} y={716 - h} width="70" height={h} rx="5" fill="url(#g-led)" />; })}
        </svg>
      ))}
      <svg {...VB}>
        <g stroke="#02090d" strokeWidth="3">{Array.from({ length: 15 }, (_, i) => <path key={i} d={`M0 ${100 + i * 44}h1920`} />)}</g>
        <g fill="none">
          <circle cx="1175" cy="716" r="640" className="k1s" strokeWidth="70" opacity=".16" /><circle cx="1175" cy="716" r="640" stroke="#fff" strokeWidth="5" opacity=".75" />
          <circle cx="236" cy="560" r="262" className="k1s" strokeWidth="60" opacity=".22" /><circle cx="236" cy="560" r="262" className="k1s" strokeWidth="22" opacity=".45" /><circle cx="236" cy="560" r="262" stroke="#fff" strokeWidth="8" opacity=".95" />
        </g>
        <rect y="716" width="1920" height="364" fill="#030d13" /><rect y="716" width="1920" height="364" fill="url(#g-floor)" />
        <g className="k1s" opacity=".32" strokeWidth="3">{Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${960 + (i - 8) * 118} 716L${960 + (i - 8) * 360} 1080`} />)}{[748, 800, 880, 1000].map((y) => <path key={y} d={`M0 ${y}h1920`} />)}</g>
        <path d="M0 714h1920v5H0z" fill="#fff" opacity=".85" />
        <ellipse cx="236" cy="1040" rx="330" ry="74" fill="url(#g-pool)" /><ellipse cx="1180" cy="1000" rx="820" ry="110" fill="url(#g-pool)" opacity=".8" />
      </svg>
      {LAMPS.map((x, i) => <svg key={x} className={`beam b${i}`} style={{ left: x - 220 }} viewBox="0 0 440 900" aria-hidden="true"><path d="M204 0h32l190 900H14z" fill="url(#g-beam)" /></svg>)}
      <svg {...VB}>
        <rect width="1920" height="1080" fill="url(#g-dark)" />
        <g fill="#0b1a22" stroke="#22404d" strokeWidth="3"><path d="M0 6h1920M0 34h1920" strokeWidth="6" />{Array.from({ length: 32 }, (_, i) => <path key={i} d={`M${i * 60} 6l30 28 30-28`} />)}{LAMPS.map((x) => <path key={x} d={`M${x - 26} 26h52l-8 34h-36z`} />)}</g>
        <g fill="#fff">{LAMPS.map((x) => <ellipse key={x} cx={x} cy="60" rx="18" ry="6" />)}</g>
      </svg>
      {crowd && [0, 1].map((row) => (
        <svg key={row} className={`fans h${row}`} viewBox="0 0 1920 120" fill="#01060a" aria-hidden="true">
          {Array.from({ length: 27 }, (_, i) => { if (i % 2 !== row) return null; const x = i * 74 + ((i * 37) % 23), y = 56 + ((i * 53) % 24); return <g key={i}><circle cx={x} cy={y} r="27" /><path d={`M${x - 46} 140q4-64 46-64t46 64z`} />{i % 5 === 1 && <path d={`M${x + 30} 100l22-74`} stroke="#01060a" strokeWidth="15" strokeLinecap="round" />}</g>; })}
        </svg>
      ))}
    </div>
  );
});
