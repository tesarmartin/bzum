// Dvanáct původních kostýmů. Všechny sdílejí stejnou postavu, liší se hlavou a doplňky.
import type { ReactNode } from 'react';

const INK = '#08262b', SKIN = '#f6c9a0', SKIN2 = '#c98a5b', RED = '#e5263a', CREAM = '#fff3d6', YEL = '#ffd21f';
export type Face = 'ok' | 'radost' | 'smutek';

function Body({ c, trim = CREAM }: { c: string; trim?: string }) {
  return <><path d="M14 124c0-26 14-38 36-38s36 12 36 38z" fill={c} /><path d="M40 87l10 13 10-13" fill="none" stroke={trim} strokeWidth="5" strokeLinejoin="round" /></>;
}
function Head({ skin = SKIN, face, y = 0 }: { skin?: string; face: Face; y?: number }) {
  return (
    <g transform={`translate(0 ${y})`}>
      <ellipse cx="50" cy="60" rx="25" ry="27" fill={skin} />
      <Eyes face={face} />
    </g>
  );
}
function Eyes({ face, c = INK, y = 0 }: { face: Face; c?: string; y?: number }) {
  return (
    <g className="eyes" transform={`translate(0 ${y})`} fill="none" stroke={c} strokeWidth="3.5" strokeLinecap="round">
      {face === 'radost' ? <><path d="M36 58q4-6 8 0" /><path d="M56 58q4-6 8 0" /></> : <><circle cx="40" cy="57" r="2" fill={c} /><circle cx="60" cy="57" r="2" fill={c} /></>}
      {face === 'smutek' ? <path d="M42 74q8-7 16 0" /> : face === 'radost' ? <path d="M39 67q11 14 22 0z" fill="#7a1022" /> : <path d="M42 69q8 6 16 0" />}
    </g>
  );
}

/** Barva rukávu a ruky ke každému kostýmu, ve stejném pořadí jako COSTUME. */
export const ARMS: [sleeve: string, hand: string][] = [['#dfe7ea', '#ffffff'], ['#a3172c', SKIN], ['#62bf50', '#7fd56c'], ['#2c2d38', SKIN], ['#a77b43', SKIN], ['#5d3aa0', '#b9d98a'], ['#7f9ba8', '#b9ced6'], ['#f4f4f4', SKIN2], ['#24395a', SKIN], ['#f1f3f1', SKIN], ['#24242e', '#e6e9ea'], ['#2f6fa8', SKIN2]];

const COSTUME: ((f: Face) => ReactNode)[] = [
  // Astronaut
  (f) => <><Body c="#e9eef0" trim={RED} /><rect x="38" y="104" width="24" height="12" rx="3" fill="#1f5fe0" /><circle cx="50" cy="56" r="37" fill="#e9eef0" /><circle cx="50" cy="57" r="29" fill="#123f58" /><Head face={f} /><path d="M30 42q8-12 22-12" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".8" /></>,
  // Král
  (f) => <><Body c="#a3172c" trim="#fff" /><Head face={f} /><path d="M27 70q23 34 46 0q-3 28-23 30q-20-2-23-30z" fill="#e8e2d3" /><path d="M41 73q9 6 18 0" stroke={INK} strokeWidth="3" fill="none" /><path d="M24 38l-3-26 15 12 14-18 14 18 15-12-3 26z" fill={YEL} stroke="#c78a00" strokeWidth="2" /><circle cx="50" cy="28" r="4" fill={RED} /></>,
  // Dinosaurus
  (f) => <><path d="M14 124c0-26 14-38 36-38s36 12 36 38z" fill="#4da63d" /><path d="M36 124q14-34 28 0z" fill="#d8edaa" /><path d="M50 4l9 14 12-4-1 14 12 4-9 11z" fill={RED} /><path d="M20 58q0-36 32-36 30 0 30 34 0 28-34 30-28 0-28-28z" fill="#62bf50" /><path d="M22 68q26 16 56 0" stroke="#2c6b22" strokeWidth="3.5" fill="none" /><path d="M34 74l4 8 4-6M52 77l4 7 4-8" fill="#fff" /><circle cx="38" cy="44" r="8" fill="#fff" /><circle cx="64" cy="44" r="8" fill="#fff" /><circle cx="40" cy={f === 'smutek' ? 47 : 44} r="4" fill={INK} /><circle cx="62" cy={f === 'smutek' ? 47 : 44} r="4" fill={INK} /></>,
  // Rocker
  (f) => <><path d="M20 100q-6-70 30-74q36 4 30 74z" fill="#3b2417" /><Body c="#22232b" trim="#aab" /><Head face={f} /><path d="M24 50q4-26 26-26t26 26q-26-12-52 0z" fill="#3b2417" /><path d="M25 44q25-9 50 0v7q-25-9-50 0z" fill={RED} /><path d="M22 112l8-6 2 9zM70 106l8 6-10 3z" fill="#cfd6da" /></>,
  // Detektiv
  (f) => <><Body c="#a77b43" trim="#6d4c22" /><Head face={f} /><path d="M16 42q34-16 68 0l-4 6q-30-10-60 0z" fill="#6d4c22" /><path d="M28 38q-2-26 22-26t22 26q-22-8-44 0z" fill="#8a6230" /><path d="M29 33q21-7 42 0v5q-21-7-42 0z" fill={INK} /><circle cx="61" cy="57" r="10" fill="#cfeef2" fillOpacity=".5" stroke={INK} strokeWidth="3" /><path d="M68 65l9 11" stroke={INK} strokeWidth="5" strokeLinecap="round" /></>,
  // Čarodějnice
  (f) => <><path d="M22 96q-6-50 28-54q34 4 28 54z" fill="#ff8a1f" /><Body c="#4d2f86" trim="#7ac943" /><Head skin="#b9d98a" face={f} /><path d="M10 44q40-16 80 0q-40 12-80 0z" fill="#33205c" /><path d="M28 41q12-20 14-37 18 6 30 37q-22-7-44 0z" fill="#4d2f86" /><path d="M30 35q20-7 39 0l2 6q-22-7-43 0z" fill="#7ac943" /></>,
  // Robot
  (f) => <><path d="M16 124V98q0-10 10-10h48q10 0 10 10v26z" fill="#7f9ba8" /><circle cx="40" cy="106" r="5" fill={RED} /><circle cx="56" cy="106" r="5" fill={YEL} /><path d="M50 22V8" stroke="#516a76" strokeWidth="4" /><circle cx="50" cy="8" r="6" fill={RED} /><rect x="20" y="22" width="60" height="60" rx="12" fill="#b9ced6" /><rect x="28" y="36" width="44" height="34" rx="8" fill="#0b2b33" /><Eyes face={f} c="#6ff0dd" y={-6} /><rect x="13" y="42" width="7" height="18" rx="3" fill="#516a76" /><rect x="80" y="42" width="7" height="18" rx="3" fill="#516a76" /></>,
  // Pirát
  (f) => <><Body c="#fff" trim={RED} /><path d="M16 112h68M20 100h60" stroke="#1f5fe0" strokeWidth="6" /><Head skin={SKIN2} face={f} /><path d="M24 48q2-27 26-27t26 27q-26-10-52 0z" fill={RED} /><path d="M74 44l14 5-9 6z" fill={RED} /><circle cx="36" cy="36" r="3" fill="#fff" /><circle cx="50" cy="32" r="3" fill="#fff" /><circle cx="64" cy="36" r="3" fill="#fff" /><circle cx="60" cy="57" r="9" fill={INK} /><path d="M26 47l48 14" stroke={INK} strokeWidth="3" /></>,
  // Hasič
  (f) => <><Body c="#1d2f4a" trim={YEL} /><path d="M17 108h66" stroke={YEL} strokeWidth="7" /><path d="M17 108h66" stroke="#e8eef0" strokeWidth="2.5" /><Head face={f} /><path d="M20 47q0-35 30-35t30 35z" fill={RED} /><path d="M14 45q36-10 72 0v7q-36-9-72 0z" fill="#b5172a" /><path d="M46 12h8v30h-8z" fill="#b5172a" /><path d="M41 24h18l-3 14-6 5-6-5z" fill={YEL} /></>,
  // Kuchař
  (f) => <><Body c="#fdfdfb" trim={RED} /><circle cx="42" cy="110" r="3" fill={INK} /><circle cx="58" cy="110" r="3" fill={INK} /><Head face={f} /><path d="M37 66q7-5 13 0q6-5 13 0q-5 7-13 2q-8 5-13-2z" fill="#3b2417" /><path d="M28 42V30q-14-3-10-15 6-10 17-6 6-9 15-9t15 9q11-4 17 6 4 12-10 15v12q-22-7-44 0z" fill="#fff" stroke="#d6dcd9" strokeWidth="2" /></>,
  // Upír
  (f) => <><path d="M8 124L20 74l30 22 30-22 12 50z" fill="#16161d" /><path d="M20 74l30 22-14 28-22-14z" fill="#a3172c" /><path d="M80 74L50 96l14 28 22-14z" fill="#a3172c" /><Head skin="#e6e9ea" face={f} /><path d="M25 56q-2-30 25-30t25 30q-6-16-13-17L50 50 38 39q-7 1-13 17z" fill="#16161d" /><path d="M43 71l3 7 2-6M57 71l-3 7-2-6" fill="#fff" stroke={INK} strokeWidth="1" /></>,
  // Kovboj
  (f) => <><Body c="#2f6fa8" trim="#b0702b" /><Head skin={SKIN2} face={f} /><path d="M32 82q18 12 36 0l-5 16-13 8-13-8z" fill={RED} /><path d="M6 36q8 14 44 12t44-12q-4 22-44 21T6 36z" fill="#8f5a26" /><path d="M28 45q-2-34 13-33 9 7 18 0 15-1 13 33-22 6-44 0z" fill="#b0702b" /><path d="M28 39q22 6 44 0v6q-22 6-44 0z" fill="#4c2d10" /></>,
];

/** Vyfocené 3D postavy (scripts/portrety). Stejně velké jako kreslené, takže zapadnou všude. */
const PHOTO = import.meta.glob<string>('../assets/postavy/*.webp', { eager: true, query: '?url', import: 'default' });
type Props = { kind: number; face?: Face; size?: number | string; className?: string };
export function Avatar({ kind, face = 'ok', size, className }: Props) {
  const src = PHOTO[`../assets/postavy/${COSTUME[kind] ? kind : 0}-${face}.webp`];
  return <svg className={className} viewBox="0 0 100 124" width={size} aria-hidden="true"><image href={src} width="100" height="124" /></svg>;
}
/** Kreslená verze pro soutěžící ve studiu bez 3D. */
export function Drawn({ kind, face = 'ok', size, className }: Props) {
  return <svg className={className} viewBox="0 0 100 124" width={size} aria-hidden="true">{(COSTUME[kind] ?? COSTUME[0]!)(face)}</svg>;
}
