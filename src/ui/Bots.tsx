// Přidávání počítačových soupeřů: stejné na televizi i na mobilu hráče, který hru řídí.
import { LEVELS } from '../game/bots.ts';
import { Avatar } from './Avatar.tsx';

export interface BotRow { seat: number; name: string; avatar: number; level: string }
export function Bots({ list, full, onAdd, onRemove }: { list: BotRow[]; full: boolean; onAdd: (level: string) => void; onRemove: (seat: number) => void }) {
  return (
    <div className="bots">
      <p>{full ? 'Studio je plné. Když přijde další člověk, soupeř mu uvolní místo.' : 'Klepnutím přidáš soupeře, můžeš jich přidat víc a úrovně míchat.'}</p>
      <div className="levels">{LEVELS.map((l) => <button key={l.id} disabled={full} onClick={() => onAdd(l.id)}><b>{l.name}</b><small>{l.hint}</small></button>)}</div>
      {list.length > 0 && <ul>{list.map((b) => <li key={b.seat}><Avatar kind={b.avatar} size={40} /><span><b>{b.name}</b> {b.level}</span><button aria-label={`Odebrat soupeře ${b.name}`} onClick={() => onRemove(b.seat)}>Odebrat</button></li>)}</ul>}
    </div>
  );
}
