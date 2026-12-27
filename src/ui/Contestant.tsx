// Soutěžící u pultíku: tělo z Avatar.tsx stojí za pultem, ruce leží na desce nebo dělají gesta.
import { Avatar, ARMS, type Face } from './Avatar.tsx';

/** klid | přemýšlí | mačká bzučák | jásá | klopí hlavu | třese se s bombou | škodolibě se usmívá */
export type Pose = 'idle' | 'think' | 'press' | 'win' | 'lose' | 'shake' | 'sly';
const FACE: Record<Pose, Face> = { idle: 'ok', think: 'ok', press: 'ok', win: 'radost', lose: 'smutek', shake: 'smutek', sly: 'radost' };

function Arm({ side, sleeve, hand }: { side: 'l' | 'r'; sleeve: string; hand: string }) {
  return (
    <g className={`arm arm-${side}`} transform={side === 'r' ? 'translate(100 0) scale(-1 1)' : undefined}>
      <g className="arm-in">
        <path d="M22 99Q3 111 8 122L19 128" fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M22 99Q3 111 8 122L19 128" fill="none" stroke={sleeve} strokeWidth="13.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="22" cy="129" r="7.5" fill={hand} stroke="rgba(0,0,0,.25)" strokeWidth="1.5" />
        <path d="M26 125l5 1M27 129l5 1M25 133l5 1" stroke={hand} strokeWidth="4" strokeLinecap="round" />
      </g>
    </g>
  );
}

/** Nohy jsou vidět po stranách sloupku, takže je jasné, že soutěžící stojí. */
export function Legs({ kind }: { kind: number }) {
  const [sleeve] = ARMS[kind] ?? ARMS[0]!;
  return (
    <svg className="legs" viewBox="0 0 120 60" aria-hidden="true">
      {[30, 90].map((x) => <g key={x}><path d={`M${x - 13} 0h26l-3 48h-20z`} fill={sleeve} /><path d={`M${x - 13} 0h26l-3 48h-20z`} fill="rgba(0,0,0,.42)" /><path d={x < 60 ? 'M42 46v13H12q0-11 14-13z' : 'M78 46v13h30q0-11-14-13z'} fill="#e9eef0" /><path d={x < 60 ? 'M12 56h30v4H12z' : 'M78 56h30v4H78z'} fill="#0a1a22" /></g>)}
    </svg>
  );
}

export function Contestant({ kind, pose, seat }: { kind: number; pose: Pose; seat: number }) {
  const [sleeve, hand] = ARMS[kind] ?? ARMS[0]!;
  return (
    <div className={`person is-${pose}`} style={{ ['--late' as string]: `${-((seat * 0.77) % 3.4)}s`, ['--walk' as string]: `${(seat - 1) * 0.07}s` }}>
      <div className="walk"><div className="act">
        <div className="torso"><Avatar kind={kind} face={FACE[pose]} /></div>
        <svg className="arms" viewBox="0 0 100 124" aria-hidden="true"><Arm side="l" sleeve={sleeve} hand={hand} /><Arm side="r" sleeve={sleeve} hand={hand} /></svg>
      </div></div>
      {pose === 'win' && <svg className="stars" viewBox="0 0 200 120" aria-hidden="true">{[[26, 40], [62, 14], [138, 14], [174, 40]].map(([x, y], i) => <path key={i} d={`M${x} ${y! - 11}l3 8 8 3-8 3-3 8-3-8-8-3 8-3z`} />)}</svg>}
      {pose === 'think' && <i className="dots"><u /><u /><u /></i>}
      {(pose === 'lose' || pose === 'shake') && <i className="drop" />}
    </div>
  );
}
