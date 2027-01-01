// Živá scéna z předem vykreslených snímků: soutěžící u pultíků, moderátor, bomba a stupně vítězů.
// Každá postava je jeden velký obrázek se všemi pózami, který se jen posouvá. To zvládne i slabá televize.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { GameState, Mood } from '../game/types.ts';
import { REACTIONS } from '../game/types.ts';
import { Bubble, TalkBar } from './Talk.tsx';
import { cheers, gainOf, litSeats, poseOf, type Pose } from './poses.ts';
import { asset, preload } from './Studio.tsx';
import { onStage, shotFor, type Spot } from './shots.ts';
import { PuppetView, puppetArt, type Puppet } from './Puppet.tsx';
import { Marks } from './Marks.tsx';
import { Cream, facePose, pieArt, PieFly, Tin } from './Pie.tsx';
import { botLevel } from '../game/bots.ts';
import { Beam, Burst, Crown, Flashes, Loot, Ring, Roll, starOf, Steam } from './Sparkle.tsx';


// ---------- společné tikání: jeden časovač pro všechny postavy ----------
const beat = new Set<(t: number) => void>();
let clock: ReturnType<typeof setInterval> | undefined;
function useBeat(f: (t: number) => void) {
  const ref = useRef(f); ref.current = f;
  useEffect(() => {
    const g = (t: number) => ref.current(t);
    beat.add(g);
    clock ??= setInterval(() => { if (document.visibilityState === 'visible') { const t = performance.now(); beat.forEach((x) => x(t)); } }, 36);
    return () => { beat.delete(g); if (!beat.size) { clearInterval(clock); clock = undefined; } };
  }, []);
}
const SMALL_GPU = typeof navigator !== 'undefined' && /SMART-?TV|Tizen|Web0S|webOS|NetCast|BRAVIA|HbbTV|Android TV|GoogleTV|AFT[A-Z]|CrKey|VIDAA|Hisense|Philips|PlayStation|Xbox/i.test(navigator.userAgent);
// Loutky se hýbou při každém překreslení, na slabší televizi při každém druhém.
const movers = new Set<(t: number, dt: number) => void>();
let raf = 0, lastMove = 0;
function useMove(f: (t: number, dt: number) => void) {
  const ref = useRef(f); ref.current = f;
  useEffect(() => {
    const g = (t: number, dt: number) => ref.current(t, dt);
    const go = (t: number) => { raf = requestAnimationFrame(go); if (SMALL_GPU && t - lastMove < 30) return; const dt = Math.min(0.1, (t - lastMove) / 1000); lastMove = t; movers.forEach((x) => x(t, dt)); };
    movers.add(g); if (movers.size === 1) { lastMove = performance.now(); raf = requestAnimationFrame(go); }
    return () => { movers.delete(g); if (!movers.size) cancelAnimationFrame(raf); };
  }, []);
}

// ---------- soutěžící ----------
/** Buňka 448 × 704 zabírá na výšku 2,62 m, chodidla má 21 bodů nad spodním okrajem. */
const CELL = { w: 448, h: 704, m: 704 / 2.62, foot: 22 };
/** Radost má vlastní plynulou smyčku: 14 snímků, 4 na řádek. */
const JOY = { n: 14, rows: 4, ms: 72 };
/** Každá postava má tři oslavy a střídá je. Které dvě má navíc, určuje scripts/blender/pohyb.py. */
const CHEERS = ['radost', 'oslava1', 'oslava2'];
const cheer = (kind: number, n: number, size: string) => asset(`postavy/${kind}-${CHEERS[n % CHEERS.length]}-${size}.webp`);
/** Komu výbuch bomby odfoukne klobouk. Ostatní jsou jen od sazí. */
const HATS = [1, 4, 5, 7, 8, 9, 11, 12, 13, 15, 19];
const burnt = (kind: number, size: string) => asset(`postavy/${kind}-bum-${size}.webp`), hat = (kind: number) => asset(`postavy/${kind}-klobouk.webp`);
/** Nejdřív leknutí (4 snímky), pak dokola omámené pohupování. */
const dazed = (t: number) => (t < 360 ? Math.floor(t / 90) : 4 + (Math.floor((t - 360) / 125) % 10));
/** Kolem čeho se točí hlava, ve stejné buňce jako postava. */
const NECK = '50% 60.5%';
const HIDDEN: CSSProperties = { visibility: 'hidden' };
function Actor({ kind, pose, spot, seed, size, look = null, creamed = 0, fresh = false, late = 0, near = true, lean = false }: { /** Mobil šetří paměť: obrázek oslavy drží jen po dobu jásotu a další si jen stáhne, ale nerozbaluje. */ lean?: boolean; /** Dort právě přistál, ať se zásah přehraje. */ fresh?: boolean; near?: boolean; /** Kam se dívá: −1 vlevo až 1 vpravo. */ look?: number | null; kind: number; pose: Pose; spot: Spot; seed: number; size: 's' | 'm' | 'l'; creamed?: number; late?: number }) {
  const pup = useRef<Puppet>(null), joy = useRef<HTMLImageElement>(null), since = useRef(performance.now()), up = useRef(false), prev = useRef(pose);
  // Po každé oslavě se připraví jiná, ať se příště neraduje stejně. Se šlehačkou na obličeji jen ta, ke které šlehačka sedí.
  const [turn, setTurn] = useState(seed % CHEERS.length), nth = creamed > 0 ? 0 : turn;
  if (prev.current !== pose) { if (prev.current === 'win') setTurn(turn + 1); prev.current = pose; since.current = performance.now(); }
  const win = pose === 'win', boom = pose === 'boom', k = spot.s / CELL.m, w = CELL.w * k, h = CELL.h * k, mask = useRef<HTMLDivElement>(null);
  // Šlehačka drží na obličeji, i když postava hýbe hlavou.
  const stick = (f: number) => { if (mask.current) { mask.current.style.transformOrigin = ''; mask.current.style.transform = facePose(true, f, w, h); } };
  // Nový obrázek se ukáže, až je připravený k vykreslení. Jinak by postava na okamžik zmizela.
  const extra = boom ? burnt(kind, size) : cheer(kind, nth, size), drawn = useRef(''), live = win || boom;
  useEffect(() => {
    const j = joy.current; let on = true;
    if (!live || !j) { drawn.current = ''; return; }
    const ok = () => { if (on) drawn.current = extra; };
    if (j.decode) j.decode().then(ok, () => {}); else if (j.complete) ok(); else j.onload = ok;
    return () => { on = false; };
  }, [live, extra]);
  useEffect(() => { if (win && near && !lean) void preload(cheer(kind, nth + 1, size)).catch(() => {}); }, [win, kind, nth, size, near]);
  useEffect(() => { if (!lean || win) return; const t = setTimeout(() => void fetch(cheer(kind, turn, size)).catch(() => {}), 1500); return () => clearTimeout(t); }, [lean, win, kind, turn, size]);
  useBeat((t) => {
    const j = joy.current, ready = live && !!j && drawn.current === extra;
    if (j) j.style.visibility = ready ? 'visible' : 'hidden';
    if (up.current !== ready) { up.current = ready; pup.current?.show(!ready); }
    // Kdo se raduje dlouho (vítěz na stupních), oslavu po chvíli vymění.
    if (win && near && !lean && t - since.current > 5000) { since.current = t; setTurn((x) => x + 1); }
    if (ready && boom) { const f = dazed(t - since.current); j!.style.transform = `translate3d(${-(f % 4) * 25}%, ${-Math.floor(f / 4) * 25}%, 0)`; return; }
    if (ready) { const f = Math.floor((t + seed * 137) / JOY.ms) % JOY.n; stick(f); j!.style.transform = `translate3d(${-(f % 4) * 25}%, ${-Math.floor(f / 4) * (100 / JOY.rows)}%, 0)`; return; }
  });
  // Než se obrázek oslavy připraví, postava aspoň mává.
  useMove((t, dt) => {
    if (up.current || !pup.current) return;
    const move = pup.current.draw(t, dt, boom ? 'lose' : pose, t - since.current, look, k);
    if (mask.current) { mask.current.style.transformOrigin = NECK; mask.current.style.transform = move; }
  });
  return (
    <div className={`actor a-${pose} ${win && nth % 3 === 2 ? 'hop' : ''} ${fresh ? 'hit3' : ''}`} style={{ left: spot.x - w / 2, top: spot.y - h + CELL.foot * k, width: w, height: h, zIndex: spot.z, ['--late' as string]: `${-((seed * 0.77) % 3.2)}s`, animationDelay: `${late}s` }}>
      <i className="shade" />
      <div className="act3"><div className="cut"><PuppetView ref={pup} kind={kind} size={size} seed={seed} />{near && (!lean || live) && <img ref={joy} src={extra} alt="" decoding="sync" style={HIDDEN} />}</div>
        {creamed > 0 && <div className="onface" ref={mask}>{Array.from({ length: Math.min(3, creamed) }, (_, i) => <Cream key={i} n={i} play={fresh && i === creamed - 1} size={size === 'l' ? 'l' : 'm'} />)}{fresh && <Tin size={size === 'l' ? 'l' : 'm'} />}</div>}</div>
      {boom && <div className="puffs3" aria-hidden="true"><i /><i /><i /><i /></div>}
      {boom && HATS.includes(kind) && <div className={`hat3 ${seed % 2 ? 'left' : ''}`} aria-hidden="true"><div><img src={hat(kind)} alt="" /></div></div>}
    </div>
  );
}

// ---------- moderátor ----------
// Skládá se z nehybného těla, hlavy (11 natočení × 8 výrazů) a dvou rukou, které přehrávají celá gesta.
// Tělo i hlava se pohybují spojitě při každém překreslení, takže nic neskáče.
const HOST = { w: 600, h: 900, m: 900 / 2.36, foot: 24, head: { x: 180, y: 59, w: 240, h: 300, cols: 11, rows: 8 }, neck: [300, 321] as const, arm: { y: 100, w: 270, h: 570, L: 330, P: 0 }, cols: 6 };
type Side = 'L' | 'P';
/** Gesto začíná i končí v klidu, proto se dají řetězit v libovolném pořadí. */
const CLIPS: Record<Side, Record<string, number>> = { L: { nabidka: 34, rytmus: 38, pozor: 34, jasot: 36, mava: 38, pokrc: 34 }, P: { karty: 36, kyv: 24, pokrcp: 34, ukazp: 36, cte: 44 } };
const FACES = { ok: 0, pul: 1, dokoran: 2, o: 3, mrk: 4, usmev: 5, radost: 6, sok: 7 };
const FPS = 21;

/** Všechny obrázky jedné moderátorské postavy. */
export const hostArt = (who: string, size: string) => Promise.all(['telo', 'hlava', 'nabidka', 'kyv', 'jasot', 'karty', 'rytmus', 'pozor', 'mava', 'pokrc', 'pokrcp', 'ukazp', 'cte'].map((f) => preload(asset(`postavy/${who}-${f}-${size}.webp`))));

/** Pozdrav, čtení otázky, ukázání na hráče, pokrčení rameny, když to nikdo neví. */
type Cue = 'mava' | 'cte' | 'ukaz' | 'nic' | null;
function cueFor(c: GameState['scene'], view: 'quiz' | 'panel'): Cue {
  if (c.k === 'lobby') return 'mava';
  if (c.k === 'question') { const r = c.reveal; if (r) return Object.values(r.out).some((o) => o.ok) ? null : 'nic'; return c.answered.length || c.open ? null : 'cte'; }
  if (c.k === 'hunt' || c.k === 'buzzer') return c.phase === 'nobody' ? 'nic' : c.phase === 'ready' ? 'cte' : c.holder && view === 'quiz' ? 'ukaz' : null;
  if ((c.k === 'bomb' || c.k === 'dare') && view === 'quiz') return 'ukaz';
  return null;
}
function Presenter({ spot, mood, talking, level, her, small, look = null, cue = null }: { small?: boolean; /** Na koho se dívá: −1 vlevo až 1 vpravo. */ look?: number | null; /** Čím začne příští větu. */ cue?: Cue; her: boolean; spot: Spot; mood: Mood; talking: boolean; level: () => number }) {
  const all = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null), face = useRef<HTMLImageElement>(null), arms = useRef<Record<string, HTMLDivElement | null>>({});
  const live = useRef({ talking, mood, level, look, cue }); live.current = { talking, mood, level, look, cue };
  const size = SMALL_GPU || small ? 'm' : 'l', want = her ? 'hostka' : 'host';
  // Druhá postava se vymění, až když má stažené všechny obrázky, ať chvíli nechybí ruka nebo hlava.
  const [who, setWho] = useState(want);
  useEffect(() => { let on = true; const go = () => { if (on) setWho(want); }; if (want !== who) void hostArt(want, size).then(go, () => {}); return () => { on = false; }; }, [want, size]);
  useEffect(() => {
    let raf = 0, last = performance.now(), was = false, open = 0, yaw = 0, tilt = 0, nod = 0, lean = 0, aim = 0, turnAt = 0, energy = 0, blinkAt = last + 2000, lip = 0, lipAt = 0, cell = '', down = 0;
    const play: Record<Side, { name: string; from: number } | null> = { L: null, P: null }, next = { L: 0, P: 0 }, shown: Record<Side, string> = { L: '', P: '' };
    let prev = '';
    const show = (side: Side, name: string, f: number) => {
      const key = `${name}${f}`;
      if (key === shown[side]) return;
      for (const n of Object.keys(CLIPS[side])) { const el = arms.current[n]; if (el) el.style.visibility = n === name ? 'visible' : 'hidden'; }
      const img = arms.current[name]?.firstElementChild as HTMLElement | null, rows = Math.ceil(CLIPS[side][name]! / HOST.cols);
      if (img) img.style.transform = `translate3d(${-(f % HOST.cols) * (100 / HOST.cols)}%, ${-Math.floor(f / HOST.cols) * (100 / rows)}%, 0)`;
      shown[side] = key;
    };
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      const { mood: m, level: loud, look: eye, cue: how } = live.current, now = loud(), on = now >= 0, ease = (v: number, to: number, speed: number) => v + (to - v) * (1 - Math.exp(-dt * speed));
      if (on && !was) { // nová věta: gesto podle nálady hned, další až po chvíli
        const first = how === 'mava' ? 'mava' : how === 'nic' ? 'pokrc' : m === 'radost' ? 'jasot' : m === 'sok' || m === 'napeti' ? 'pozor' : 'nabidka';
        // Když čte otázku, zvedne kartičky a druhá ruka chvíli počká.
        if (how === 'cte') { if (!play.P) play.P = { name: 'cte', from: t }; }
        else if (how === 'ukaz' && !play.P) play.P = { name: 'ukazp', from: t };
        else if (!play.L) play.L = { name: first, from: t };
        if (first === 'pokrc' && play.L?.name === 'pokrc' && !play.P) play.P = { name: 'pokrcp', from: t };
        if (first === 'jasot' && !play.P) play.P = { name: 'karty', from: t + 60 };
        next.L = t + 2300; next.P = t + 3200; prev = first;
      }
      was = on;
      if (on && !play.L && t > next.L) { const pool = ['nabidka', 'rytmus', 'pozor'].filter((n) => n !== prev); prev = pool[Math.floor(Math.random() * pool.length)]!; play.L = { name: prev, from: t }; next.L = t + 2100 + Math.random() * 1500; }
      if (on && !play.P && t > next.P) { play.P = { name: how === 'cte' ? 'cte' : eye !== null && eye < -0.4 && Math.random() < 0.4 ? 'ukazp' : 'kyv', from: t }; next.P = t + 2600 + Math.random() * 2600; }
      for (const side of ['L', 'P'] as const) {
        const p = play[side], rest = side === 'L' ? 'nabidka' : 'kyv';
        if (!p) { show(side, rest, 0); continue; }
        const f = Math.floor(((t - p.from) / 1000) * FPS), n = CLIPS[side][p.name]!;
        if (f >= n) { play[side] = null; show(side, rest, 0); } else show(side, p.name, Math.max(0, f));
      }
      // hlava: pomalu se rozhlíží, při řeči přikyvuje do rytmu hlasu
      open = ease(open, on ? now : 0, 22); energy = ease(energy, on ? 1 : 0, 4);
      if (t > turnAt) { aim = eye !== null && Math.random() < 0.75 ? eye * 0.95 : (Math.random() * 2 - 1) * (on ? 0.95 : 0.6) + 0.12; turnAt = t + (on ? 900 + Math.random() * 1500 : 2200 + Math.random() * 3000); }
      yaw = ease(yaw, aim, 3.2); down = ease(down, play.P?.name === 'cte' ? 1 : 0, 4); nod = ease(nod, open + down * 1.6, 9); tilt = ease(tilt, aim * -1.4 + Math.sin(t / 900) * (0.7 + energy), 3); lean = ease(lean, on ? (m === 'napeti' ? 1 : 0.35) : 0, 2.5);
      if (head.current) head.current.style.transform = `translate3d(${(yaw * 0.55).toFixed(3)}%, ${(nod * 1.5 - energy * 0.4 + Math.sin(t / 1100) * 0.25).toFixed(3)}%, 0) rotate(${(tilt + nod * 0.9 * Math.sign(yaw || 1)).toFixed(3)}deg)`;
      if (all.current) all.current.style.transform = `rotate(${(Math.sin(t / 1500) * (0.28 + energy * 0.55) + lean * 0.3).toFixed(3)}deg) scale(${(1 + lean * 0.008).toFixed(4)}, ${(1 + Math.sin(t / 820) * 0.0035 + lean * 0.006).toFixed(4)})`;
      // pusa: otevře se hned, zavírá se o chlup později, ať nebliká
      const glad = m === 'radost', want = glad && on ? (open > 0.2 ? FACES.radost : FACES.usmev) : open > 0.46 ? FACES.dokoran : open > 0.27 ? FACES.o : open > 0.09 ? FACES.pul : on && m === 'sok' ? FACES.sok : FACES.ok;
      if (want !== lip && t - lipAt > 75) { lip = want; lipAt = t; }
      let look = lip;
      if (t > blinkAt) { if (t < blinkAt + 120) { if (open < 0.3) look = FACES.mrk; } else blinkAt = t + 1800 + Math.random() * 3600; }
      const col = Math.max(0, Math.min(10, Math.round(5 + yaw * 5))), key = `${col}|${look}`;
      if (key !== cell && face.current) { cell = key; face.current.style.transform = `translate3d(${-col * (100 / 11)}%, ${-look * 12.5}%, 0)`; }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  const k = spot.s / HOST.m, w = HOST.w * k, h = HOST.h * k, H = HOST.head, pc = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <div className="actor presenter" style={{ left: spot.x - w / 2, top: spot.y - h + HOST.foot * k, width: w, height: h, zIndex: spot.z }}>
      <i className="shade" />
      <div className="puppet" ref={all}>
        <img className="torso3" src={asset(`postavy/${who}-telo-${size}.webp`)} alt="" />
        {(['L', 'P'] as const).flatMap((side) => Object.entries(CLIPS[side]).map(([n, count], i) => (
          <div key={n} className="arm3" ref={(el) => { arms.current[n] = el; }} style={{ left: pc(HOST.arm[side], HOST.w), top: pc(HOST.arm.y, HOST.h), width: pc(side === 'P' && who === 'hostka' ? 330 : HOST.arm.w, HOST.w), height: pc(HOST.arm.h, HOST.h), visibility: i ? 'hidden' : 'visible' }}>
            <img src={asset(`postavy/${who}-${n}-${size}.webp`)} alt="" style={{ height: `${Math.ceil(count / HOST.cols) * 100}%` }} />
          </div>
        )))}
        <div className="head3" ref={head} style={{ left: pc(H.x, HOST.w), top: pc(H.y, HOST.h), width: pc(H.w, HOST.w), height: pc(H.h, HOST.h), transformOrigin: `${pc(HOST.neck[0] - H.x, H.w)} ${pc(HOST.neck[1] - H.y, H.h)}` }}><img ref={face} src={asset(`postavy/${who}-hlava-${size}.webp`)} alt="" /></div>
      </div>
    </div>
  );
}

/** Hráč v lobby: seskočí na pódium, zamává a čeká. */
function Entrant({ p, at, size, react, look }: { p: GameState['players'][number]; at: Spot; size: 's' | 'm'; react: GameState['talk'][number] | undefined; look: number | null }) {
  const [hi, setHi] = useState(true);
  useEffect(() => { const t = setTimeout(() => setHi(false), 3200); return () => clearTimeout(t); }, []);
  const pose: Pose = react?.r !== undefined ? REACTIONS[react.r]!.pose : hi ? 'wave' : 'idle';
  return <div className={`enter3 ${p.connected ? '' : 'off'}`}><Actor kind={p.avatar} pose={pose} spot={at} seed={p.seat} size={size} look={hi ? null : look} />{react && !react.text && <Bubble key={react.id} t={react} at={at} />}</div>;
}
// ---------- celá scéna ----------
export function Show({ s, level, her, small }: { /** Menší obrázky pro mobil. */ small?: boolean; s: GameState; level: () => number; /** Moderuje žena. */ her: boolean }) {
  const c = s.scene, n = s.players.length, race = c.k === 'question' && c.mode === 'race', hide = ['lobby', 'scores', 'podium'].includes(c.k);
  const shot = useMemo(() => shotFor(c, n), [onStage(c), race, c.k === 'podium', c.k === 'lobby', c.k === 'podium' && c.awardsShown > 0, n]);
  const lit = litSeats(c), size = SMALL_GPU || small ? (n > (small ? 3 : 6) ? 's' : 'm') : n <= 4 ? 'l' : n > 8 ? 's' : 'm'; // podle počtu hráčů, ne záběru, ať se obrázky při střihu nemění
  // Obrázky soutěžících se chystají už v lobby, první kolo pak začne bez čekání.
  const kinds = s.players.map((p) => p.avatar).join();
  useEffect(() => { for (const k of new Set(kinds.split(',').filter(Boolean))) { void puppetArt(+k, size).catch(() => {}); if (!small) setTimeout(() => void preload(asset(`postavy/${k}-radost-${size}.webp`)).catch(() => {}), 1500); else setTimeout(() => void fetch(asset(`postavy/${k}-radost-${size}.webp`)).catch(() => {}), 1500); } }, [kinds, size]);
  // Očouzené postavy a klobouky se stáhnou, jakmile bomba začne tikat.
  const ticking = c.k === 'bomb';
  useEffect(() => { if (ticking && !small) for (const k of new Set(kinds.split(',').filter(Boolean))) { void preload(burnt(+k, size)).catch(() => {}); if (HATS.includes(+k)) void preload(hat(+k)).catch(() => {}); } }, [ticking, kinds, size]);
  const pie = s.marks?.kind === 'pie'; useEffect(() => { if (pie) pieArt(size === 'l' ? 'l' : 'm'); }, [pie, size]);
  const at = (seat: number) => shot.spots[s.players.findIndex((p) => p.seat === seat)], from = c.k === 'pie' && c.victim !== null && !c.landed ? at(c.thrower) : undefined, to = c.k === 'pie' && c.victim !== null ? at(c.victim) : undefined;
  // Korunku má jediný vedoucí; při shodě nikdo. V závodě rozhodují metry, tam by mátla.
  const top = Math.max(0, ...s.players.map((p) => p.score)), first = s.players.filter((p) => p.score === top), king = top > 0 && !race && first.length === 1 ? first[0]!.seat : 0;
  const star = hide ? null : starOf(c), party = cheers(s);
  // Soutěžící i moderátor se dívají na toho, kdo je na řadě; jinak na moderátora, když mluví.
  const focus = star ? at(star)?.x : undefined, side = (x: number, to: number) => Math.max(-1, Math.min(1, (to - x) / 420));
  const lookOf = (seat: number, x: number) => (focus !== undefined && star !== seat ? side(x, focus) : s.say.talking && star !== seat ? side(x, shot.host.x) * 0.85 : null);
  const holder = c.k === 'bomb' ? shot.spots[s.players.findIndex((p) => p.seat === c.holder)] : undefined;
  return (
    <div className="show">
      {party && <Flashes />}
      {!hide && <Beam at={star ? at(star) : undefined} />}
      <Presenter her={her} small={small} look={focus === undefined ? null : side(shot.host.x, focus)} cue={cueFor(c, shot.view)} spot={shot.host} mood={s.say.mood} talking={s.say.talking} level={level} />
      {c.k === 'lobby' && !small && s.players.map((p, i) => shot.spots[i] && <Entrant key={p.seat} p={p} at={shot.spots[i]!} size={n > 7 ? 's' : 'm'} react={s.talk.find((t) => t.seat === p.seat)} look={s.say.talking ? -0.8 : null} />)}
      {!hide && s.players.map((p, i) => {
        const at = shot.spots[i];
        if (!at) return null;
        const talk = s.talk.find((t) => t.seat === p.seat), base: Pose = !p.connected ? 'idle' : race ? (c.reveal ? ((c.reveal.out[p.seat]?.delta ?? 0) > 0 ? 'win' : 'lose') : c.answered.includes(p.seat) ? 'press' : 'think') : poseOf(c, p.seat);
        // Reakci zahraje postava, jen když zrovna nedělá nic důležitějšího.
        const pose: Pose = talk?.r !== undefined && ['idle', 'think', 'press'].includes(base) ? REACTIONS[talk.r]!.pose : base;
        const gain = gainOf(c, p.seat), on = lit.has(p.seat), k = at.s / 158;
        return (
          <div key={p.seat} className={`place ${p.connected ? '' : 'off'}`}>
            {at.y < 900 && shot.view === 'quiz' && n > 6 && <i className="riser" style={{ left: at.x - at.s * 0.5, top: at.y - 4, width: at.s, zIndex: at.z - 1 }} />}
            <Actor kind={p.avatar} pose={pose} spot={at} seed={p.seat} size={size} look={lookOf(p.seat, at.x)} lean={small} creamed={s.marks?.kind === 'pie' ? s.marks.n[p.seat] ?? 0 : 0} fresh={c.k === 'pie' && c.landed && c.victim === p.seat} />
            <Desk at={shot.desks[i]!} name={p.name} bot={!!botLevel(p.pid)} value={!p.connected ? null : race ? p.pos : p.score} unit={race ? ' m' : ''} king={king === p.seat} on={on} />
            {pose === 'win' && base === 'win' && <Burst key={'id' in c ? c.id : c.k} at={at} many={n <= 6 && !small} />}
            {pose === 'press' && <Ring at={shot.desks[i]!} />}
            {s.marks?.kind === 'heat' && (s.marks.n[p.seat] ?? 0) / s.marks.max >= 0.35 && <Steam at={at} heat={(s.marks.n[p.seat] ?? 0) / s.marks.max} />}
            {talk && !talk.text && <Bubble key={talk.id} t={talk} at={at} />}
            {(gain || s.marks) && <div className="tag3" style={{ zIndex: 300, transform: `translate(${at.x}px, ${at.y - at.s * 2.05}px) scale(${Math.min(1.25, Math.max(0.72, k))})` }}>{s.marks && <Marks m={s.marks} seat={p.seat} />}{gain && <em key={gain} className={gain.startsWith('+') ? 'up' : 'down'}>{gain}</em>}</div>}
          </div>
        );
      })}
      {c.k === 'steal' && c.victim !== null && at(c.victim) && at(c.thief) && <Loot from={at(c.victim)!} to={at(c.thief)!} />}
      {from && to && <PieFly from={from} to={to} size={size === 'l' ? 'l' : 'm'} beat={useBeat} />}
      {c.k === 'bomb' && holder && c.phase !== 'boom' && <div className="bomb3" style={{ width: holder.s * 0.94, height: holder.s * 0.94, zIndex: holder.z + 8, transform: `translate(${holder.x - holder.s * 0.47}px, ${holder.y - holder.s * 1.5}px)` }}>
        <div style={{ animationDuration: `${0.9 - c.heat * 0.7}s` }}><img src={asset('rekvizity/bomba.webp')} alt="" /><img src={asset('rekvizity/bomba-zhava.webp')} alt="" style={{ opacity: c.heat }} /><u /></div>
      </div>}
      {c.k === 'bomb' && holder && c.phase === 'boom' && <div className="bang" style={{ left: holder.x, top: holder.y - holder.s, zIndex: 290 }}><i /><i /><i /></div>}
      {!small && <TalkBar talk={s.talk} players={s.players} all={hide && c.k !== 'lobby'} />}
      {c.k === 'podium' && <Winners s={s} order={c.order} shown={c.shown} spots={shot.spots} size={SMALL_GPU || small ? 'm' : 'l'} />}
    </div>
  );
}

function Desk({ at, name, value, unit, king, on, bot }: { at: Spot; name: string; value: number | null; unit: string; king: boolean; on: boolean; bot: boolean }) {
  const w = at.s * 1.06, style: CSSProperties = { left: at.x - w / 2, top: at.y - w * 0.943, width: w, height: w, zIndex: at.z + 5, fontSize: at.s * 0.2 };
  return (
    <div className={`desk3 ${on ? 'on' : ''}`} style={style}>
      <img src={asset('rekvizity/pult.webp')} alt="" /><img className="glow" src={asset('rekvizity/pult-sviti.webp')} alt="" />
      <div className="name3"><span className={bot ? 'isbot' : ''} style={name.length > 8 ? { fontSize: `${Math.max(0.56, 7.6 / name.length)}em` } : undefined}>{name}</span><b>{value === null ? 'odpojen' : <Roll key={unit} n={value} unit={unit} />}</b></div>{king && <Crown />}
    </div>
  );
}

export const HEIGHT = [1.5, 1.02, 0.7];
/** Raduje se jen ten, koho moderátor zrovna vyhlásil; dřív vyhlášení už klidně stojí. */
function Winners({ s, order, shown, spots, size }: { s: GameState; order: number[]; shown: number; spots: Spot[]; size: 'm' | 'l' }) {
  const all = Math.min(3, order.length), i = all - shown, called = shown > 0 && i >= 0 ? spots[i] : undefined, won = shown >= all, top = spots[0]!;
  return (
    <><Beam at={called && { ...called, y: called.y - called.s * HEIGHT[i]! }} />
    {won && [[-1.9, 2.9, 0.6], [1.75, 3.25, 1.4], [-0.75, 3.6, 2.1], [2.5, 2.5, 2.7]].map(([x, y, d]) => <Burst key={d} at={{ x: top.x + x! * top.s, y: top.y - y! * top.s + 1.75 * top.s, s: top.s * 0.9, z: 2 }} many again={d!} />)}
    {order.slice(0, all).map((seat, i) => {
      const p = s.players.find((x) => x.seat === seat), at = spots[i]!, on = all - 1 - i < shown, w = at.s * 1.74 * (420 / 480), h = at.s * 1.74;
      return p && (
        <div key={i}>
          <div className="block3" style={{ left: at.x - w / 2, top: at.y - h * 0.935, width: w, height: h, zIndex: at.z + 2, fontSize: at.s * 0.2 }}><img src={asset(`rekvizity/stupen-${i + 1}.webp`)} alt="" /><div style={{ top: `${(1 - (0.095 + HEIGHT[i]! / 1.74)) * 100 + 9}%` }}>{on && <span>{p.name}</span>}<b>{i + 1}</b></div></div>
          {on && all - i === shown && <Burst at={{ ...at, y: at.y - at.s * HEIGHT[i]! }} many />}
          {on && <Actor kind={p.avatar} pose={all - i === shown ? 'win' : 'idle'} spot={{ ...at, y: at.y - at.s * HEIGHT[i]!, z: at.z + 4 }} seed={i} size={size} lean={size === 'm'} />}
        </div>
      );
    })}</>
  );
}
/** Rekvizity a moderátor se stáhnou hned při otevření televize. */
export function usePropsReady(her: boolean) {
  const [ok, set] = useState(false);
  useEffect(() => {
    const m = SMALL_GPU ? 'm' : 'l';
    const go = () => set(true), t = setTimeout(go, 6000);
    Promise.all([hostArt(her ? 'hostka' : 'host', m), ...['rekvizity/pult.webp', 'rekvizity/pult-sviti.webp'].map((f) => preload(asset(f)))]).then(go, go);
    for (const f of ['bomba', 'bomba-zhava', 'stupen-1', 'stupen-2', 'stupen-3']) setTimeout(() => void preload(asset(`rekvizity/${f}.webp`)).catch(() => {}), 5000);
    return () => clearTimeout(t);
  }, []);
  return ok;
}
