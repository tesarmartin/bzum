// Zveřejnění hry a odebírání hráčů, stejné na televizi i na mobilu.
import { Avatar } from './Avatar.tsx';

export function OpenSwitch({ on, ready = true, onChange }: { on: boolean; ready?: boolean; onChange: (on: boolean) => void }) {
  return <button className="switch" role="switch" aria-checked={on} disabled={!on && !ready} onClick={() => onChange(!on)}><span><b>Veřejná hra</b><small>{on ? 'Je na hlavní stránce a může se přidat kdokoli.' : ready ? 'Ukáže se na hlavní stránce s tvou přezdívkou a přidá se k ní kdokoli.' : 'Nejdřív se připoj mobilem.'}</small></span><i /></button>;
}
export function Crew({ list, onKick }: { list: { seat: number; name: string; avatar: number }[]; onKick: (seat: number) => void }) {
  if (!list.length) return <p>Zatím tu nikdo další není.</p>;
  return <div className="bots"><ul>{list.map((p) => <li key={p.seat}><Avatar kind={p.avatar} size={40} /><span><b>{p.name}</b></span><button aria-label={`Odebrat hráče ${p.name}`} onClick={() => onKick(p.seat)}>Odebrat</button></li>)}</ul></div>;
}
