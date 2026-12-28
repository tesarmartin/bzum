// Náhled jednotlivých scén televize bez hraní: /scripts/portrety/scena.html, pak v konzoli show(stav).
import { createRoot } from 'react-dom/client';
import '../../src/styles.css';
import { Tv } from '../../src/ui/Tv.tsx';

let state: any, subs = new Set<() => void>();
const names = ['Martin', 'Jana', 'Petr', 'Žofka', 'Robert', 'Linda', 'Karel', 'Eva', 'Tomáš', 'Bára', 'Honza', 'Maruška'], faces = [8, 7, 2, 5, 6, 1, 0, 3, 4, 9, 10, 11];
const players = (n: number) => names.slice(0, n).map((name, i) => ({ seat: i + 1, pid: `p${i}`, name, avatar: faces[i], buzz: 0, score: 1250 - i * 100, pos: 180 - i * 22, joker: false, connected: true, stats: {} }));
const game = { subscribe: (f: () => void) => { subs.add(f); return () => subs.delete(f); }, getState: () => state, running: true, online: () => state.players, canStart: () => true, step: 1, show: ['fast', 'race'], counts: {}, plan: [], peekCorrect: () => 0 };
const host: any = { game, voice: { level: () => 0.5, source: () => 'cloud', voices: [], mode: 'auto' } };
(window as any).show = (n: number, scene: any, more: any = {}) => { state = { scene, players: players(n), say: { text: 'Rychlé prsty! Čím dřív, tím víc bodů.', mood: 'ok', talking: true }, timer: { end: performance.now() + 9000, dur: 15000 }, paused: false, marks: null, ...more }; if (!subs.size) createRoot(document.getElementById('root')!).render(<Tv host={host} code="ABCD" />); subs.forEach((f) => f()); };
document.title = 'ready';
