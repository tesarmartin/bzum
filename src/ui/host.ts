// Spojí herní jádro s hlasem, zvuky a hodinami. Používá TV i demo.
import { Game, type GameOptions, type HostLink } from '../game/engine.ts';
import { HostVoice } from '../audio/speaker.ts';
import { LOCAL } from '../net/link.ts';
import { BotCrew } from '../net/bot.ts';
import type { Cue } from '../game/types.ts';
import { sounds, stopMusic, warmCrowd } from '../audio/sounds.ts';

export interface Host { game: Game; voice: HostVoice; stop(): void }

export function createHost(outside: HostLink, opt: GameOptions): Host {
  const voice = new HostVoice();
  const crew = new BotCrew(outside), link = crew.host;
  // Hráčům na dálku se posílá i zvuk studia.
  let music: Extract<Cue, { music: unknown }> = { music: null };
  let clip: string | null = null;
  const far = () => game.online().filter((p) => (p.remote || game.noTv) && p.pid !== LOCAL && !p.pid.startsWith('#')).map((p) => p.pid).concat([...game.watchers]);
  const cue = (c: Cue) => { for (const pid of far()) link.send(pid, { t: 'cue', c }); };
  const game: Game = new Game(link, voice, {
    play: (n) => { sounds.play(n); cue({ play: n }); },
    buzz: (k) => { sounds.buzz(k); cue({ buzz: k }); },
    tick: (h) => { sounds.tick(h); cue({ tick: h }); },
    clip: (f) => { sounds.clip!(f); if (f || clip) cue({ clip: f }); clip = f; },
    fetch: (list) => sounds.fetch!(list),
    music: (m) => { sounds.music(m); if (m !== music.music) { music = { music: m }; cue(music); } },
  }, { ...opt, onStat: opt.onStat && ((g) => opt.onStat!({ ...g, voices: voice.takeHeard() })) });
  voice.onSay = (say, v) => cue({ say, voice: v });
  voice.lead = () => (far().some((p) => !p.startsWith('~')) ? 400 : 0);
  voice.onHush = () => cue({ hush: true });
  // Kdo se připojí nebo přepne uprostřed, dostane hudbu, která už hraje.
  let had = new Set<string>(), ran = false;
  const greet = game.subscribe(() => {
    if (game.running && !ran) voice.takeHeard(); // věty z lobby a z minulé hry sem nepatří
    ran = game.running;
    const now = far();
    for (const pid of now) if (!had.has(pid)) link.send(pid, { t: 'cue', c: music });
    had = new Set(now);
  });
  crew.attach(game);
  game.her = () => voice.her;
  game.onBot = (level, name, avatar) => crew.add(level, name, avatar);
  if (opt.snapshot) crew.revive(opt.snapshot.players.filter((p) => p.connected).map((p) => p.pid));
  const waiting = new Map<number, () => void>();
  let no = 0;
  const speakerPhone = () => game.online().find((p) => p.canSpeak && !p.remote && !game.noTv);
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

  warmCrowd();

  let last = performance.now();
  const timer = setInterval(() => { const now = performance.now(); game.tick(now - last); last = now; }, 50);
  return { game, voice, stop() { clearInterval(timer); greet(); game.stop(); stopMusic(); link.close(); } };
}
