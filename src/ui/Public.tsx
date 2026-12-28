// Zveřejnění hry a odebírání hráčů, stejné na televizi i na mobilu.
import { MAX_PLAYERS } from '../game/types.ts';
import { Avatar } from './Avatar.tsx';

export function OpenSwitch({ on, ready = true, onChange }: { on: boolean; ready?: boolean; onChange: (on: boolean) => void }) {
  return <button className="switch" role="switch" aria-checked={on} disabled={!on && !ready} onClick={() => onChange(!on)}><span><b>Veřejná hra</b><small>{on ? 'Je na hlavní stránce a může se přidat kdokoli.' : ready ? 'Ukáže se na hlavní stránce s tvou přezdívkou a přidá se k ní kdokoli.' : 'Nejdřív se připoj mobilem.'}</small></span><i /></button>;
}
export function Crew({ list, onKick }: { list: { seat: number; name: string; avatar: number }[]; onKick: (seat: number) => void }) {
  if (!list.length) return <p>Zatím tu nikdo další není.</p>;
  return <div className="bots"><ul>{list.map((p) => <li key={p.seat}><Avatar kind={p.avatar} size={40} /><span><b>{p.name}</b></span><button aria-label={`Odebrat hráče ${p.name}`} onClick={() => onKick(p.seat)}>Odebrat</button></li>)}</ul></div>;
}
/** Nejvyšší počet hráčů. */
export function LimitPick({ max, min, onChange }: { max: number; min: number; onChange: (n: number) => void }) {
  return <div className="switch limit"><span><b>Nejvíc hráčů</b><small>{max === min && max > 2 ? 'Níž to nejde, tolik už vás tu je.' : 'Počítají se i počítačoví soupeři.'}</small></span><button aria-label="Méně hráčů" disabled={max <= min} onClick={() => onChange(max - 1)}>−</button><output>{max}</output><button aria-label="Více hráčů" disabled={max >= MAX_PLAYERS} onClick={() => onChange(max + 1)}>+</button></div>;
}
