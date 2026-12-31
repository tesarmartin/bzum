// Jakým tónem má moderátor větu říct. Pozná se jen z textu, takže televize, mobily i server dojdou ke stejné nahrávce.
import { STATIC } from './lines.ts';

export type Tone = 'vitani' | 'radost' | 'uvod' | 'napeti' | 'otazka' | 'smich' | 'soucit' | 'klid';
const BY_KEY: Record<keyof typeof STATIC, Tone> = {
  welcome: 'vitani', start: 'vitani', vote: 'uvod', fast: 'uvod', truth: 'uvod', truthYes: 'radost', truthNo: 'smich', buzzer: 'uvod', nobody: 'soucit', bet: 'uvod', betGo: 'napeti', guess: 'uvod', steal: 'uvod', bomb: 'uvod', sabotage: 'uvod', order: 'uvod', look: 'uvod', race: 'vitani', pie: 'uvod', pieEnd: 'smich', noBack: 'radost', dareFail: 'smich', boil: 'uvod', dare: 'uvod', snap: 'uvod', slow: 'uvod',
  allRight: 'radost', noneRight: 'soucit', someRight: 'radost', oneRight: 'radost', sabotagePick: 'smich', noSabotage: 'smich', orderGo: 'klid', quip: 'smich', podium: 'napeti', awards: 'uvod', bye: 'vitani',
};
let map: Map<string, Tone> | null = null;
export function toneOf(text: string): Tone {
  map ??= new Map(Object.entries(STATIC).flatMap(([k, list]) => list.map((t) => [t, BY_KEY[k as keyof typeof STATIC]] as [string, Tone])));
  const known = map.get(text);
  if (known) return known;
  if (/^(Bum|A bylo to)|dort|šlehačk|krade|okrad|mne ruce|Někdo musí|místo je místo/i.test(text)) return 'smich';
  if (/^(Bombu|Začíná|Téma zní|Vybírá)|tiká|Tik…|terč|Zastaví to/.test(text)) return 'napeti';
  if (/^A vítězem|protíná cíl|vyhrává!$|místo a stříbro|Máme nového|Páni|Bum, a je to|žolíka/.test(text)) return 'vitani';
  if (text.endsWith('?')) return 'otazka';
  if (text.endsWith('!')) return 'radost';
  return 'klid';
}
/** Pokyny pro hlasy, které umějí hrát. Anglicky, tak jim modely rozumějí nejlíp. */
export const ACTING: Record<Tone, string> = {
  vitani: 'huge energy, booming big-show opening, thrilled to be here, wide smile',
  radost: 'genuinely excited and celebrating, fast, bright, big smile, punchy last word',
  uvod: 'energetic and playful, explaining the rules with a wink, brisk pace, clear emphasis on key words',
  napeti: 'low and suspenseful, leaning in, slowing down before the final words',
  otazka: 'reading a quiz question: clear, confident, intrigued, natural brisk pace, slight lift at the end',
  smich: 'cheeky dry humour, teasing the players, barely holding back a laugh',
  soucit: 'mock disappointment, comically sympathetic, amused',
  klid: 'warm, relaxed, conversational',
};
export const HOST_STYLE = 'Charismatic male host of a live prime-time TV game show, native Czech speaker with natural colloquial Czech intonation, quick-witted, warm and funny, talking to friends in a living room, never monotone, never like reading from paper';

/** Emoce pro hlasy MAI od Azure (mstts:express-as). Český Grant je oficiálně neumí, zatím se jen zkouší ve statistikách. */
export const AZURE_STYLE: Record<Tone, string> = { vitani: 'excited', radost: 'joyful', uvod: 'excited', napeti: 'whispering', otazka: 'curious', smich: 'happy', soucit: 'sad', klid: 'friendlycheerful' };

/** Režijní pokyny pro ElevenLabs. Počítají se do placených znaků, takže u otázek, kterých je nejvíc, jsou co nejkratší. */
const CUES: Record<Tone, [zive: string, naplno: string]> = {
  vitani: ['[excited] [loudly] ', '[shouting, thrilled game show host] '],
  radost: ['[excited] ', '[shouting] [excited] '],
  uvod: ['[excited] ', '[excited, loud game show host] '],
  napeti: ['[whispers] ', '[whispers] [suspenseful] '],
  otazka: ['[curious] ', '[excited] '],
  smich: ['[mischievously] ', '[mischievously] [chuckles] '],
  soucit: ['[sarcastic] ', '[sighs] [sarcastic] '],
  klid: ['', '[cheerfully] '],
};
const LOUD = new Set<Tone>(['vitani', 'radost', 'uvod', 'smich']);
/** Připraví větu tak, aby ji hlas zahrál. V plné verzi se krátký úvodní výkřik napíše velkými písmeny, to model čte jako důraz. */
export function perform(text: string, full: boolean): string {
  const t = toneOf(text), first = /^[^.!?…]{3,40}!/.exec(text)?.[0];
  const body = full && first && LOUD.has(t) && first.split(' ').length <= 4 ? first.toLocaleUpperCase('cs-CZ') + text.slice(first.length) : text;
  return CUES[t][full ? 1 : 0] + body;
}
