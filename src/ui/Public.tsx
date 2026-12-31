// Zveřejnění hry a odebírání hráčů, stejné na televizi i na mobilu.
import { MAX_PLAYERS } from '../game/types.ts';
import { AGES, type Age } from '../game/rounds.ts';
import { Avatar } from './Avatar.tsx';

/** V lobby dva přepínače: zveřejnit a nechat veřejnou i po zahájení. Při hře stačí jeden. */
export function OpenSwitch({ on, stay, running, ready = true, onChange }: { on: boolean; stay: boolean; running: boolean; ready?: boolean; onChange: (on: boolean, stay: boolean) => void }) {
  if (running) return <Switch title="Veřejná hra" text={on && stay ? 'Je na hlavní stránce a může se přidat kdokoli.' : 'Ukáže se na hlavní stránce a kdokoli se přidá do rozehrané hry.'} on={on && stay} ready={ready} onChange={(x) => onChange(x, x)} />;
  return <><Switch title="Veřejná hra" text={on ? `Je na hlavní stránce a může se přidat kdokoli.${stay ? '' : ' Po zahájení z ní zmizí.'}` : ready ? 'Ukáže se na hlavní stránce s tvou přezdívkou a přidá se k ní kdokoli.' : 'Nejdřív se připoj mobilem.'} on={on} ready={ready} onChange={(x) => onChange(x, stay)} />
    {on && <Switch title="Veřejná i po zahájení" text="Další hráči se můžou přidávat i během hry." on={stay} ready onChange={(x) => onChange(true, x)} />}</>;
}
function Switch({ title, text, on, ready, onChange }: { title: string; text: string; on: boolean; ready: boolean; onChange: (on: boolean) => void }) {
  return <button className="switch" role="switch" aria-checked={on} disabled={!on && !ready} onClick={() => onChange(!on)}><span><b>{title}</b><small>{text}</small></span><i /></button>;
}
export function Crew({ list, onKick }: { list: { seat: number; name: string; avatar: number }[]; onKick: (seat: number) => void }) {
  if (!list.length) return <p>Zatím tu nikdo další není.</p>;
  return <div className="bots"><ul>{list.map((p) => <li key={p.seat}><Avatar kind={p.avatar} size={40} /><span><b>{p.name}</b></span><button aria-label={`Odebrat hráče ${p.name}`} onClick={() => onKick(p.seat)}>Odebrat</button></li>)}</ul></div>;
}
/** Nejvyšší počet hráčů. */
export function LimitPick({ max, min, onChange }: { max: number; min: number; onChange: (n: number) => void }) {
  return <div className="switch limit"><span><b>Nejvíc hráčů</b><small>{max === min && max > 2 ? 'Níž to nejde, tolik už vás tu je.' : 'Počítají se i počítačoví soupeři.'}</small></span><button aria-label="Méně hráčů" disabled={max <= min} onClick={() => onChange(max - 1)}>−</button><output>{max}</output><button aria-label="Více hráčů" disabled={max >= MAX_PLAYERS} onClick={() => onChange(max + 1)}>+</button></div>;
}
/** Pro koho se hraje. Dětská hra má vlastní otázky, víc času a za chyby se nic nestrhává. */
export function AgePick({ age, ages, onChange }: { age: Age; ages: Age[]; onChange: (a: Age) => void }) {
  if (ages.length < 2) return null;
  return <div className="agepick" role="group" aria-label="Pro koho se hraje">{AGES.filter((a) => ages.includes(a.id)).map((a) => <button type="button" key={a.id} aria-label={a.name} aria-pressed={age === a.id} onClick={() => onChange(a.id)}>{a.id ? <small>Děti</small> : null}{a.short}</button>)}</div>;
}
