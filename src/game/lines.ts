// Scénář moderátora. Každé pole má víc variant, aby se hlášky neopakovaly.
// Hlášky se jmény jsou v přítomném čase: neznáme rod přezdívek („Rychlík vede“, ne „vedl/a“).
import { dative, vocative } from './names.ts';
import type { Fx } from './types.ts';

const last = new Map<string[], number>();
export function pick(list: string[]): string {
  let i = Math.floor(Math.random() * list.length);
  if (i === last.get(list)) i = (i + 1) % list.length;
  last.set(list, i);
  return list[i]!;
}

/** „1 bod, 2 body, 5 bodů“ */
export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n);
  return `${n.toLocaleString('cs-CZ')} ${a === 1 ? one : a >= 2 && a <= 4 ? few : many}`;
}
export const points = (n: number) => plural(n, 'bod', 'body', 'bodů');

export const STATIC = {
  welcome: ['Dobrý večer, dámy a pánové! Vítejte ve velké kvízové show Bzum! Vezměte mobily, vyberte si kostým a pojďte za mnou do studia.', 'Krásný večer všem! Tohle je Bzum! Mobily do ruky, kostýmy na sebe a jdeme hrát.'],
  start: ['Tak jo. Studio je plné, bzučáky svítí. Jdeme na to!', 'Světla, kamera, bzučáky! Začínáme!', 'Všichni připravení? Výborně. Tak ať vyhraje ten nejlepší!'],
  vote: ['Vyberte téma. Kdo má zlatého žolíka, může přehlasovat všechny ostatní.', 'Je čas hlasovat o tématu. A pozor na žolíky!', 'Co si dáme teď? Hlasujte!'],
  fast: ['Rychlé prsty! Čím dřív odpovíte správně, tím víc bodů berete.'],
  truth: ['Pravda, nebo lež? Řeknu vám jednu větu. Poznáte, jestli vás netahám za nos? Omyl vás bude stát body.'],
  truthYes: ['Byla to pravda!', 'Nelhal jsem!', 'Čistá pravda!'],
  truthNo: ['Lež jako věž!', 'Vymyslel jsem si to!', 'A nachytal jsem vás!'],
  buzzer: ['Souboj bzučáků! Kdo zabzučí první, ten odpovídá. Správně bere čtyři sta, špatně ztrácí a hrají ostatní.'],
  nobody: ['Nikdo? Tak jedeme dál.', 'Ticho po pěšině. Další!'],
  bet: ['Vsaď si! Uvidíte jen téma. Kolik si troufnete vsadit, tolik můžete získat, nebo prohrát.'],
  betGo: ['Kolik si troufnete?', 'Sázky, prosím!', 'Věříte si na tohle téma?'],
  guess: ['Tipni číslo! Nikdo to nemusí vědět přesně. Body berou ti, kdo budou nejblíž.'],
  steal: ['Zlodějna! Za správnou odpověď jsou body a nejrychlejší může někoho okrást.'],
  bomb: ['Horká brambora! Bomba jde po řadě, od jednoho k druhému. Správná odpověď ji předá dál. Špatná? Ta vám ji nechá v ruce. A až bouchne, přijdete o body.'],
  sabotage: ['Sabotáže! Před každou otázkou můžete někomu zavařit mobil. Odpovědi tentokrát uvidíte jen u sebe na displeji.'],
  order: ['Seřaď to! Klepejte na položky ve správném pořadí. Počítá se každá, která sedí.'],
  race: ['Finálový sprint! Vaše body se mění na náskok. Správná odpověď vás žene dopředu, špatná vás vrací.'],
  allRight: ['Všichni správně! Dobře, příště přitvrdíme.', 'Bez jediné chyby! No, to jsem dlouho neviděl.', 'Páni! Všichni! Vy jste se snad učili.'],
  noneRight: ['Nikdo? Vážně vůbec nikdo?', 'Ticho ve studiu. Tohle nevěděl nikdo.', 'Au. Tak tahle bolela.', 'No nic. Dělejme, že se to nestalo.'],
  someRight: ['Přesně tak!', 'A je to venku!', 'Ano! Tady se body rozdávají!', 'Hezky! Někdo tu dával ve škole pozor.'],
  timeout: ['Čas vypršel!'],
  sabotagePick: ['Tak komu to dneska zavaříte?', 'Vybírejte oběti!', 'Kdo si tady říká o sabotáž?', 'Nestyďte se. Oni by vás taky nešetřili.'],
  noSabotage: ['Nikdo nikomu neškodí? Vy jste nějak hodní.'],
  orderGo: ['Seřadit a odeslat!'],
  joker: [],
  podium: ['A teď to nejdůležitější. Stupně vítězů!'],
  awards: ['Ale večer má i jiné hrdiny. Předáváme ceny večera!'],
  bye: ['To je pro dnešek všechno. Děkuji, že jste bzučeli s námi!'],
} satisfies Record<string, string[]>;

export const L = {
  join: (n: string) => {
    const v = vocative(n);
    return pick(v ? [`Vítej, ${v}!`, `Ahoj, ${v}! Pojď dál.`, `${v}, tvoje místo je připravené.`] : [`Do studia přichází ${n}!`, `${n} je tady!`]);
  },
  categoryAll: (c: string) => [`Téma zní: ${c}!`, `Vyhrává ${c}!`],
  category: (c: string) => pick(L.categoryAll(c)),
  joker: (n: string, c: string) => `${n} vytahuje zlatého žolíka! Bere si slovo a volí ${c}!`,
  fastest: (n: string) => pick([`Nejrychlejší prst má ${n}!`, `${n} to má v malíku!`, `${n} nedává ostatním šanci!`]),
  buzzes: (n: string) => pick([`${n} má slovo!`, `Bzučí ${n}!`]),
  thief: (n: string) => pick([`Nejrychlejší je ${n}! Koho okrade?`, `${n} si mne ruce. Kdo to schytá?`]),
  stolen: (a: string, b: string, n: string) => { const d = dative(b); return d ? `${a} krade ${d} ${n}!` : `${a} krade! O ${n} přichází ${b}!`; },
  bullseye: (n: string) => `Přesně! ${n} trefuje bez chybičky!`,
  closest: (n: string) => pick([`Nejblíž je ${n}!`, `Nejlepší odhad má ${n}!`]),
  newLeader: (n: string) => pick([`Máme nového lídra! Do čela jde ${n}!`, `${n} přebírá vedení!`]),
  stillLeader: (n: string) => pick([`V čele zůstává ${n}.`, `${n} vede a drží si náskok.`]),
  last: (n: string) => {
    const v = vocative(n);
    return v ? pick([`${v}, ještě není konec!`, `${v}, zahřej prsty, ztráta se dá dohnat.`]) : `Na chvostu je ${n}, ale ještě není konec!`;
  },
  bombStart: (n: string) => pick([`Bombu dostává ${n}. Doutnák hoří!`, `Začíná ${n}. Tik, tak!`]),
  boom: (n: string) => pick([`Bum! Schytává to ${n}!`, `Bum! ${n} má kostým na odpis!`, `A je to! Bomba končí u jména ${n}!`]),
  sabotage: (from: string, to: string, fx: Fx) => {
    const d = dative(to);
    const what: Record<Fx, string> = { led: 'pořádnou námrazu', barva: 'kýbl barvy', zrcadlo: 'zrcadlo', tma: 'výpadek proudu' };
    return d ? pick([`Pozor, ${from} posílá ${d} na mobil ${what[fx]}!`, `${from} přeje ${d} ${what[fx]}!`]) : `Pozor, ${from} útočí! ${to} dostává ${what[fx]}!`;
  },
  mostHit: (n: string) => pick([`${n} to dostává ze všech stran!`, `Všichni proti jednomu! ${n} to má těžké.`]),
  raceLead: (n: string) => pick([`V čele běží ${n}!`, `${n} táhne závod!`]),
  finish: (n: string) => `${n} protíná cíl! Máme vítěze!`,
  raceEnd: (n: string) => `Došel nám dech! Nejdál to dotahuje ${n} a vyhrává!`,
  place: (p: number, n: string) => (p === 1 ? `A zlato bere ${n}! Velký potlesk!` : p === 2 ? `Stříbro si odnáší ${n}!` : `Bronz získává ${n}.`),
  award: (title: string, n: string) => `${title}: ${n}!`,
};
