// Seřaď to po vyhodnocení: vlevo pořadí hráče, vpravo správné, mezi nimi šipky, kam co patřilo.
import { Verdict } from './common.tsx';

const ROW = 70, GAP = 8, H = ROW * 4 + GAP * 3, y = (i: number) => i * (ROW + GAP) + ROW / 2;
/** Každá spletená položka má svou barvu, ať jde šipka sledovat i přes křížení. */
const LINE = ['#ffc53d', '#6fd3ff', '#ff9ad5', '#ffffff'], OK = '#5cf08c';

export function Sorted({ mine, right }: { /** Pořadí, jak ho hráč odeslal. Bez něj se ukáže jen správné. */ mine: string[] | null; right: [string, string][] }) {
  const to = mine?.map((t) => right.findIndex((r) => r[0] === t)) ?? [], tint = (j: number) => { const i = to.indexOf(j); return i < 0 ? 'transparent' : i === j ? OK : LINE[i]!; };
  const long = Math.max(...right.map((r) => r[0].length));
  return (
    <div lang="cs" className={`sorted ${mine ? long > 30 ? 'tiny' : long > 17 ? 'small' : '' : 'solo'}`}>
      {mine && <b className="sh">Tvoje pořadí</b>}{mine && <i />}<b className="sh">Správně</b>
      {mine && <ol className="mine">{mine.map((t, i) => <li key={t} className={to[i] === i ? 'yes' : 'no'} style={{ borderColor: to[i] === i ? OK : LINE[i] }}><Verdict ok={to[i] === i} /><span>{t}</span></li>)}</ol>}
      {mine && <svg viewBox={`0 0 48 ${H}`} preserveAspectRatio="none" width="48" height={H} aria-hidden="true">{to.map((j, i) => { const c = j === i ? OK : LINE[i]!; return <g key={i} className="arr" style={{ animationDelay: `${0.35 + i * 0.22}s` }}><path d={`M1 ${y(i)}C24 ${y(i)} 18 ${y(j)} 39 ${y(j)}`} fill="none" stroke={c} strokeWidth="4" strokeLinecap="round" /><path d={`M36 ${y(j) - 7}L47 ${y(j)}L36 ${y(j) + 7}z`} fill={c} /></g>; })}</svg>}
      <ol className="truth">{right.map(([t, note], j) => <li key={t} style={{ borderColor: mine ? tint(j) : OK }}><b>{j + 1}</b><span>{t}{note && <small>{note}</small>}</span></li>)}</ol>
    </div>
  );
}
