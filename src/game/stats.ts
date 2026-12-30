// Co hra hlásí do soukromých statistik. Jen lidé, soupeře od počítače vynecháváme.
import type { Counts, RoundId, Step } from './rounds.ts';

export type AskKind = 'fast' | 'truth' | 'buzzer' | 'bomb' | 'bet' | 'guess' | 'sabotage' | 'steal' | 'order' | 'race' | 'pie' | 'boil' | 'dare' | 'snap' | 'slow' | 'look';
/** `part` je úspěch 0–1: u běžné otázky 0 nebo 1, u Tipni číslo blízkost tipu, u Seřaď to podíl položek na místě. */
export interface AnswerStat { part: number; ms: number | null; /** Co hráč zvolil; null = nestihl. */ pick: string | null }
export interface QuestionStat { kind: AskKind; cat: string; q: string; right: string; answers: AnswerStat[] }
export interface FlagStat { kind: AskKind; cat: string; q: string; right: string; opts: string[]; why: string; /** Přezdívka toho, kdo chybu nahlásil. */ name: string }
/** Na co se ptáme ve zpětné vazbě. Pořadí neměnit, ukládá se číslo; nové jen na konec. */
export const ASPECTS = ['Otázky', 'Kola', 'Moderátor', 'Zvuky a hudba', 'Vzhled', 'Ovládání', 'Délka hry'];
export interface Rating { /** Hra, které se hodnocení týká. */ id: string; stars: number; good: number[]; bad: number[]; best?: RoundId; worst?: RoundId; note: string }
export interface RatingStat extends Rating { pid: string; noTv: boolean; people: number }
export interface VoteStat { offered: string[]; won: string; joker: boolean }
export interface PersonStat { pid: string; name: string; score: number; place: number; answered: number; correct: number; ms: number; chief: boolean; far: boolean }
/** Hlas, který v dávce mluvil. `say` jsou věty, které neřekl zvolený moderátor. */
export interface VoiceStat { voice: string; n: number; say: string[] }
export interface GameStat {
  id: string; /** Kolikátá dávka hry; opakovaná se zahodí. */ no: number;
  started: number; ms: number; noTv: boolean; counts: Counts;
  /** Kolo, u kterého hra právě je; když se nedohraje, je vidět, kde lidé skončili. */
  step: Step; finished: boolean; skips: number;
  bots: string[]; people: PersonStat[];
  questions: QuestionStat[]; votes: VoteStat[];
  voices?: VoiceStat[];
}
