// Co který soutěžící zrovna dělá. Společné pro kreslené i 3D studio.
import type { GameState, Scene } from '../game/types.ts';
/** klid | přemýšlí | mačká bzučák | jásá | klopí hlavu | děsí se bomby | škodolibě se usmívá */
export type Pose = 'idle' | 'think' | 'press' | 'win' | 'lose' | 'shake' | 'sly' | 'boom' | 'wave';

const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('cs-CZ');

export const litSeats = (c: Scene): Set<number> => new Set(c.k === 'question' ? c.answered : c.k === 'order' ? c.done : c.k === 'sabotage' ? c.ready : c.k === 'vote' ? Object.keys(c.votes).map(Number) : c.k === 'bomb' ? [c.holder] : c.k === 'buzzer' ? (c.holder ? [c.holder] : []) : c.k === 'bet' ? c.ready : c.k === 'guess' ? c.done : c.k === 'steal' ? [c.thief] : c.k === 'pie' ? [c.thrower] : c.k === 'dare' ? [c.target ?? c.chooser] : c.k === 'hunt' && c.holder ? [c.holder] : []);

export function gainOf(c: Scene, seat: number): string | null {
  const d = c.k === 'question' && c.mode !== 'race' ? c.reveal?.out[seat]?.delta : c.k === 'guess' || c.k === 'order' ? c.reveal?.out[seat]?.delta : 0;
  return d ? signed(d) : null;
}

export function poseOf(c: Scene, seat: number): Pose {
  switch (c.k) {
    case 'question': { if (c.bench?.includes(seat)) return 'idle'; const o = c.reveal?.out[seat]; return c.reveal ? (o?.ok ? 'win' : 'lose') : c.answered.includes(seat) ? 'press' : 'think'; }
    case 'guess': { const o = c.reveal?.out[seat]; return c.reveal ? (o?.place === 1 ? 'win' : o?.delta ? 'idle' : 'lose') : c.done.includes(seat) ? 'press' : 'think'; }
    case 'order': { const o = c.reveal?.out[seat]; return c.reveal ? (o?.hits === 4 ? 'win' : o?.hits ? 'idle' : 'lose') : c.done.includes(seat) ? 'press' : 'think'; }
    case 'bomb': return c.phase === 'boom' ? (c.holder === seat ? 'boom' : 'win') : c.holder === seat ? 'shake' : 'idle';
    case 'buzzer': return c.holder === seat ? (c.phase === 'right' ? 'win' : c.phase === 'wrong' ? 'lose' : 'press') : c.out.includes(seat) ? 'lose' : c.phase === 'listen' ? 'think' : 'idle';
    case 'pie': return c.thrower === seat ? 'sly' : c.victim === seat ? (c.landed ? 'lose' : 'shake') : 'idle';
    case 'dare': return c.phase === 'pick' ? (c.chooser === seat ? 'sly' : 'think') : c.target === seat ? (c.phase === 'answer' ? 'shake' : c.phase === 'right' ? 'win' : 'lose') : c.chooser === seat && c.phase === 'wrong' ? 'win' : 'idle';
    case 'hunt': return c.holder === seat ? (c.phase === 'right' ? 'win' : c.phase === 'wrong' ? 'lose' : 'press') : c.out.includes(seat) ? 'lose' : c.phase === 'listen' ? 'think' : 'idle';
    case 'steal': return c.thief === seat ? 'sly' : c.victim === seat ? 'lose' : 'idle';
    case 'sabotage': return c.list ? (c.list.some((x) => x.to === seat) ? 'lose' : c.list.some((x) => x.from === seat) ? 'sly' : 'idle') : c.ready.includes(seat) ? 'press' : 'think';
    case 'bet': return c.ready.includes(seat) ? 'press' : 'think';
    case 'vote': return c.joker === seat ? 'win' : seat in c.votes ? 'press' : 'idle';
    case 'intro': return 'wave';
    default: return 'idle';
  }
}
/** Je důvod k jásotu: někdo boduje, nebo se vyhlašuje. */
export const cheers = (s: GameState): boolean => (s.scene.k === 'podium' ? s.scene.shown > 0 : !['lobby', 'scores', 'intro'].includes(s.scene.k) && s.players.some((p) => p.connected && poseOf(s.scene, p.seat) === 'win'));
export type { GameState };
