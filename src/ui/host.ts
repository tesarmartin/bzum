// Spojí herní jádro s hlasem, zvuky a hodinami. Používá TV i demo.
import { Game, type GameOptions, type HostLink } from '../game/engine.ts';
import { HostVoice } from '../audio/speaker.ts';
import { sounds } from '../audio/sounds.ts';

export interface Host { game: Game; voice: HostVoice; stop(): void }

export function createHost(link: HostLink, opt: GameOptions): Host {
  const voice = new HostVoice();
  const game = new Game(link, voice, sounds, opt);
  const waiting = new Map<number, () => void>();
  let no = 0;
  const speakerPhone = () => game.online().find((p) => p.canSpeak);
  voice.hasPhone = () => !!speakerPhone();
  voice.viaPhone = (text) => {
    const p = speakerPhone();
    if (!p) return null;
    const id = ++no;
    link.send(p.pid, { t: 'say', id, text });
    return new Promise((done) => {
      const end = () => { waiting.delete(id); clearTimeout(guard); done(); };
      const guard = setTimeout(end, 4000 + text.length * 110);
      waiting.set(id, end);
    });
  };
  voice.hushPhone = () => {
    if (!waiting.size) return;
    [...waiting.values()].forEach((f) => f());
    for (const p of game.online()) if (p.canSpeak) link.send(p.pid, { t: 'hush' });
  };
  game.onSaid = (id) => waiting.get(id)?.();

  let last = performance.now();
  const timer = setInterval(() => { const now = performance.now(); game.tick(now - last); last = now; }, 50);
  return { game, voice, stop() { clearInterval(timer); game.stop(); link.close(); } };
}
