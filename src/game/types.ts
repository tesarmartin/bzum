// Společné datové typy: stav hry na TV, pohled jednoho mobilu a zprávy mezi nimi.

import type { Rating } from './stats.ts';
import type { Age, Counts, RoundId } from './rounds.ts';

export type Fx = 'led' | 'barva' | 'zrcadlo' | 'tma';
export type Mood = 'ok' | 'radost' | 'sok' | 'napeti';

export interface Player {
  /** Číslo místa 1–12. Tohle vidí ostatní; `pid` je tajný klíč konkrétního mobilu. */
  seat: number;
  pid: string;
  name: string;
  avatar: number;
  buzz: number;
  score: number;
  /** Metry na dráze ve finále. */
  pos: number;
  joker: boolean;
  connected: boolean;
  canSpeak: boolean;
  /** Hraje na dálku: mobil mu ukazuje i to, co je na televizi. */
  remote?: boolean;
  /** Přišel do zveřejněné hry, může to být cizí člověk: nikdy nedostane ovládání hry. */
  guest?: boolean;
  fxLeft: Fx[];
  stats: { answered: number; correct: number; ms: number; hasty: number; hit: number; sent: number; booms: number };
}

export interface Category { id: string; name: string }
export interface Pick { i: number; ms: number }
export type Mode = 'pie' | 'boil' | 'fast' | 'truth' | 'bet' | 'steal' | 'sabotage' | 'race' | 'look';
export interface Outcome { i: number | null; ok: boolean; delta: number; ms: number | null }

/** Obrázek nebo zvuk k otázce. `stin` ukáže obrázek jako černý stín a odhalí ho až s odpovědí. */
export interface Media { kind: 'o' | 'z'; src: string; fx?: 'stin' }
/** Kdo na co odpověděl. */
export interface Tried { seat: number; i: number }

export type Scene =
  | { k: 'lobby' }
  | { k: 'intro'; title: string; rules: string[] }
  | { k: 'vote'; /** Kolo, pro které se vybírá téma. */ round: string; cats: Category[]; votes: Record<number, number>; joker: number | null; win: number | null }
  | {
      k: 'question'; media?: Media; /** Kdo v tomhle kole už neodpovídá. */ bench?: number[]; mode: Mode; id: number; no: number; of: number; cat: string;
      q: string; /** Správné znění, které se ukáže po odhalení lži. */ note: string | null; opts: string[]; open: boolean; answered: number[]; fx: Record<number, Fx[]>;
      reveal: { correct: number; out: Record<number, Outcome> } | null;
    }
  | {
      k: 'bomb'; id: number; no: number; of: number; cat: string; q: string; opts: string[]; holder: number;
      phase: 'ready' | 'answer' | 'right' | 'wrong' | 'boom'; heat: number; picked: number | null; correct: number | null;
    }
  | {
      k: 'buzzer'; tried: Tried[]; /** Možnosti už jsou vidět, i když se ještě nikdo nepřihlásil. */ open: boolean; worth: number; id: number; no: number; of: number; cat: string; q: string; opts: string[];
      phase: 'listen' | 'answer' | 'right' | 'wrong' | 'nobody'; holder: number | null; out: number[]; /** Už vyvrácené možnosti. */ bad: number[]; picked: number | null; correct: number | null;
    }
  | { k: 'bet'; no: number; of: number; cat: string; ready: number[] }
  | { k: 'steal'; thief: number; victim: number | null; amount: number }
  | {
      k: 'guess'; id: number; no: number; of: number; q: string; unit: string; min: number; max: number; step: number; open: boolean; done: number[];
      reveal: { value: number; out: Record<number, { value: number | null; delta: number; place: number }> } | null;
    }
  | { k: 'sabotage'; ready: number[]; list: { from: number; to: number; fx: Fx }[] | null }
  | {
      k: 'order'; id: number; no: number; of: number; q: string; items: string[]; open: boolean; done: number[];
      reveal: { items: [string, string][]; out: Record<number, { hits: number; delta: number; /** Pořadí, jak ho hráč odeslal. */ order: string[] | null }> } | null;
    }
  /** `order` = kudy běhá terč, `stop` = kde ho hráč zastavil. */
  | { k: 'pie'; thrower: number; order: number[]; stop: number | null; victim: number | null; /** Dort už přistál. */ landed: boolean; out: boolean }
  | {
      /** Hoď to na druhého: `chooser` vybírá, kdo odpoví. Možnosti přijdou, až je vybráno. */
      k: 'dare'; id: number; no: number; of: number; cat: string; q: string; opts: string[]; chooser: number; target: number | null;
      phase: 'pick' | 'answer' | 'right' | 'wrong'; picked: number | null; correct: number | null;
    }
  | {
      /** Postřeh (snap): možnosti naskakují po jedné v `show`. Odkrývačka (slow): v `opts` jsou ještě skrytá písmena jako _. */
      k: 'hunt'; /** U odkrývačky až po konci, ať se neradí ostatním. */ tried: Tried[]; mode: 'snap' | 'slow'; id: number; no: number; of: number; cat: string; q: string; show: string | null; opts: string[]; worth: number;
      phase: 'ready' | 'listen' | 'answer' | 'right' | 'wrong' | 'nobody'; holder: number | null; out: number[]; picked: number | null; correct: number | null; /** Možnosti, na které v postřehu někdo zabzučel špatně. */ bad?: number[];
    }
  | { k: 'scores'; title: string; rows: { seat: number; score: number; delta: number; move: number }[] }
  | { k: 'podium'; order: number[]; shown: number; awards: { title: string; why: string; seat: number }[]; awardsShown: number };

/** Kompletní stav, který kreslí TV. */
export interface GameState {
  scene: Scene;
  players: Player[];
  say: { text: string; mood: Mood; talking: boolean };
  timer: { end: number; dur: number } | null;
  paused: boolean;
  /** Dort na obličeji nebo stupně varu u každého hráče. */
  marks: Marks | null;
  /** Reakce a zprávy, které zrovna visí nad postavami. */
  talk: Talk[];
}
/** Co zrovna hráč říká: reakce (pořadí v REACTIONS), nebo krátká zpráva. */
export interface Talk { id: number; seat: number; r?: number; text?: string }
/** Zpráva v chatu na mobilu. Nikam se neukládá. */
export interface ChatLine { id: number; seat: number; name: string; text: string }
/** `pose` je pohyb, kterým postava reakci zahraje. Pořadí neměnit, posílá se číslo. */
export const REACTIONS = [
  { e: '👏', name: 'Potlesk', pose: 'win' }, { e: '😂', name: 'Smích', pose: 'win' }, { e: '😱', name: 'Leknutí', pose: 'shake' },
  { e: '😭', name: 'Smutek', pose: 'lose' }, { e: '😈', name: 'Škodolibost', pose: 'sly' }, { e: '❤️', name: 'Srdíčko', pose: 'win' },
] as const;
export const CHAT_MAX = 80;
export interface Marks { kind: 'pie' | 'heat'; max: number; n: Record<number, number> }

/** Co dostane konkrétní mobil. Nikdy neobsahuje správnou odpověď před odhalením. */
export type PhoneScreen =
  | { k: 'join'; full: boolean; max: number }
  /** Pořadatel hru ukončil. */
  | { k: 'over' }
  | { k: 'lobby'; count: number }
  /** Divák: všechno podstatné má ve `stage`. */
  | { k: 'watch' }
  | { k: 'wait'; title: string; text: string }
  | { k: 'vote'; round: string; cats: Category[]; picked: number | null; joker: boolean }
  /** `slow`: možnosti se teprve odkrývají, chybějící písmena jsou _. */
  | { k: 'answer'; slow?: boolean; /** Vyřazené možnosti, nejdou zmáčknout. */ bad?: number[]; id: number; q: string; opts: string[]; picked: number | null; fx: Fx[]; bomb: boolean }
  | { k: 'target'; title: string; targets: Target[] }
  /** `show` je možnost, která zrovna svítí v kole Postřeh. */
  /** Terč běhá po `targets` v tomhle pořadí, hráč ho zastaví. */
  | { k: 'aim'; targets: Target[] }
  | { k: 'buzzer'; id: number; q: string; locked: boolean; show?: string; worth?: number; /** Možnosti už jsou vidět na televizi. */ open?: boolean; /** Kdo hraje bez televize, dostane je do mobilu. */ opts?: string[]; bad?: number[] }
  | { k: 'bet'; cat: string; amounts: number[] }
  | { k: 'guess'; id: number; q: string; unit: string; min: number; max: number; step: number; done: boolean }
  | { k: 'sabotage'; fx: Fx[]; targets: Target[] }
  | { k: 'order'; id: number; q: string; items: string[]; done: boolean }
  | { k: 'result'; ok: boolean; title: string; text: string; /** Seřaď to: moje a správné pořadí. */ sorted?: { mine: string[] | null; right: [string, string][] } }
  | { k: 'end'; place: number; awards: string[] };

export interface Target { seat: number; name: string; avatar: number; /** Při krádeži: kolik má bodů. */ score?: number }

/** Dění ve studiu pro hráče na dálku. Nic, co by na televizi ještě nebylo vidět. */
export interface Stage { talk: Talk[]; marks: Marks | null; scene: Scene; say: string; mood: Mood; talking: boolean; /** Moderuje žena. */ her: boolean; players: { bot: boolean; seat: number; name: string; avatar: number; score: number; pos: number; connected: boolean }[] }

export interface PhoneView {
  /** Chat. `off` říká, proč se zrovna psát nedá: dětská hra, veřejná hra, nebo se odpovídá na otázku. */
  chat: { off: 'deti' | 'otazka' | null; log: ChatLine[] };

  /** Hra běží bez televize: vede ji mobil nebo počítač jednoho z hráčů a všichni vidí dění u sebe. */
  noTv: boolean;
  /** Po konci hry: hra, kterou jde ohodnotit, a kola, která v ní byla. Po odeslání null. */
  rate: { id: string; rounds: { id: RoundId; name: string }[] } | null;
  /** Poslední vyhodnocená otázka, kterou jde nahlásit jako chybnou. */
  flag: { id: number; q: string; right: string } | null;
  /** Jen pro hráče, který si zapnul hru na dálku nebo hraje bez televize. */
  stage: Stage | null;
  screen: PhoneScreen;
  me: { seat: number; name: string; avatar: number; buzz: number; score: number; pos: number; joker: boolean } | null;
  taken: number[];
  /** Počty otázek v kolech; dostává je jen hráč, který hru řídí, a jen v lobby. */
  counts: Counts | null;
  /** Počítačoví soupeři; jen pro hráče, který hru řídí, a jen v lobby. */
  bots: { seat: number; name: string; avatar: number; level: string }[] | null;
  /** Zveřejnění hry a ostatní hráči, které jde odebrat; jen pro hráče, který hru řídí. */
  open: boolean | null;
  /** Veřejná hra zůstane na hlavní stránce i po zahájení. */
  stay?: boolean;
  /** Kolikáté kolo se hraje a kolik jich je. Starší hostitel ho neposílá. */
  round?: [now: number, all: number] | null;
  crew: { seat: number; name: string; avatar: number }[] | null;
  /** Nejvíc hráčů, které hra pustí dovnitř, a nejméně, na kolik to teď jde stáhnout; jen pro řídícího hráče v lobby. */
  /** Pro koho se dá hrát. */
  ages: Age[];
  limit: { max: number; min: number } | null;
  /** První připojený hráč ovládá hru ze svého mobilu. */
  chief: boolean;
  canStart: boolean;
  running: boolean;
  paused: boolean;
  timer: { end: number; dur: number } | null;
}

/** Zvuk ze studia pro hráče na dálku. `voice` je hlas nahrávky na serveru, null = přečte to prohlížeč mobilu. */
export type Cue = { /** Ukázka k otázce, `null` ji zastaví. */ clip: string | null } | { play: string } | { buzz: number } | { tick: number } | { music: 'lobby' | 'think' | 'race' | 'napeti' | 'legrace' | 'kasino' | null } | { say: string; voice: string | null } | { hush: true };

/** TV → mobil */
export type ToPhone =
  | { t: 'view'; v: PhoneView; now: number }
  | { t: 'vibe'; p: number[] }
  | { t: 'say'; id: number; text: string }
  | { t: 'hush' }
  | { t: 'cue'; c: Cue };

/** Mobil → TV */
export type FromPhone =
  | { t: 'hello'; name?: string; avatar?: number; buzz?: number; canSpeak?: boolean; remote?: boolean }
  | { t: 'buzz' }
  | { t: 'react'; r: number }
  | { t: 'chat'; text: string }
  | { t: 'vote'; cat: number }
  | { t: 'joker'; cat: number }
  | { t: 'answer'; id: number; i: number; ms: number }
  | { t: 'target'; seat: number }
  | { t: 'sabotage'; fx: Fx | null; seat: number }
  | { t: 'order'; id: number; order: number[] }
  | { t: 'press'; id: number; ms: number }
  | { t: 'bet'; amount: number }
  | { t: 'guess'; id: number; value: number }
  | { t: 'counts'; counts: Counts }
  | { t: 'chief'; cmd: 'start' | 'skip' | 'pause' | 'again' }
  /** Řídící hráč hru zveřejní na úvodní stránce, nebo někoho odebere. */
  | { t: 'open'; on: boolean; /** Nechat veřejnou i po zahájení. */ stay?: boolean }
  | { t: 'limit'; max: number }
  | { t: 'kick'; seat: number }
  | { t: 'said'; id: number }
  /** Zpětná vazba po hře. */
  | ({ t: 'rate' } & Rating)
  /** Nahlášení chyby v otázce; `why` je pořadí důvodu ve FLAGS. */
  | { t: 'flag'; id: number; why: number }
  /** Řídící hráč přidá soupeře dané úrovně, nebo ho podle místa odebere. */
  | { t: 'bot'; add?: string; remove?: number };

export const FX: Record<Fx, { name: string; hint: string }> = {
  led: { name: 'Led', hint: 'Rozbij ho pěti klepnutími' },
  barva: { name: 'Vymalováno', hint: 'Setři barvu prstem' },
  zrcadlo: { name: 'Zrcadlení', hint: 'Čti to pozpátku' },
  tma: { name: 'Výpadek proudu', hint: 'Sviť si prstem' },
};

export const AVATARS = ['Astronaut', 'Král', 'Dinosaurus', 'Rocker', 'Detektiv', 'Čarodějnice', 'Robot', 'Pirát', 'Hasič', 'Kuchař', 'Upír', 'Kovboj', 'Princezna', 'Viking', 'Ninja', 'Klaun', 'Panda', 'Mimozemšťan', 'Včela', 'Policistka'];
export const COLORS = ['#f4f1e8', '#8e5bd0', '#57b847', '#2b2b33', '#b98a4e', '#5a3d8f', '#8fb0bd', '#d8433b', '#e4572e', '#ffffff', '#7a1730', '#c08a3e'];
export const BUZZERS = ['Klakson', 'Fanfára', 'Koza', 'Laser', 'Kachna', 'Zvonek', 'Siréna', 'Pružina'];

export const FLAGS = ['Správná odpověď je špatně', 'Správných odpovědí je víc', 'Nejasné nebo divné zadání', 'Překlep', 'Neaktuální údaj'];

export const MAX_PLAYERS = 12;
/** Délka finálové dráhy; body dávají náskok 0–100 m. */
export const TRACK = 250;
export const HEAD_START = 100;
