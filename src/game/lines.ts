// Scénář moderátora. Každé pole má víc variant, aby se hlášky neopakovaly.
// Hlášky se jmény jsou v přítomném čase: neznáme rod přezdívek („Rychlík vede“, ne „vedl/a“).
import { dative, vocative } from './names.ts';
import type { Fx } from './types.ts';

const bags = new Map<string, string[]>();
const recent = new Map<string, string>();
/** Losuje jako z pytlíku: dokud nezazní všechny varianty, žádná se neopakuje. */
export function pick(list: string[]): string {
  const key = list.length > 4 || Object.values(STATIC).includes(list as never) ? list.join('|') : '';
  if (!key) return list[Math.floor(Math.random() * list.length)]!;
  let bag = bags.get(key);
  if (!bag?.length) {
    bag = [...list].sort(() => Math.random() - 0.5);
    if (bag.length > 1 && bag.at(-1) === recent.get(key)) bag.unshift(bag.pop()!);
    bags.set(key, bag);
  }
  const t = bag.pop()!;
  recent.set(key, t);
  return t;
}

/** „1 bod, 2 body, 5 bodů“ */
export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n);
  return `${n.toLocaleString('cs-CZ')} ${a === 1 ? one : a >= 2 && a <= 4 ? few : many}`;
}
export const points = (n: number) => plural(n, 'bod', 'body', 'bodů');

export const STATIC = {
  welcome: ['Dobrý večer, dámy a pánové! Vítejte ve velké kvízové show Bzum! Vezměte mobily, vyberte si kostým a pojďte za mnou do studia.', 'Krásný večer všem! Tohle je Bzum! Mobily do ruky, kostýmy na sebe a jdeme hrát.', 'Vítejte v Bzum! Show, kde se nepočítá, co víte, ale jak rychle si na to vzpomenete.', 'Dobrý večer! Studio svítí, publikum sedí a já mám nové sako. Chybíte už jen vy.', 'Haló, haló! Tady Bzum! Kdo má prst na bzučáku, ten má šanci. Kdo má prst v nose, ten ne.'],
  start: ['Tak jo. Studio je plné, bzučáky svítí. Jdeme na to!', 'Světla, kamera, bzučáky! Začínáme!', 'Všichni připravení? Výborně. Tak ať vyhraje ten nejlepší!', 'Pohodlně se usaďte. Za chvíli už to pohodlné nebude!', 'Prsty rozcvičené? Mozek zapnutý? Tak jedeme!', 'Zapomeňte na přátelství. Aspoň do konce hry. Začínáme!'],
  vote: ['Vyberte téma. Kdo má zlatého žolíka, může přehlasovat všechny ostatní.', 'Je čas hlasovat o tématu. A pozor na žolíky!', 'Co si dáme teď? Hlasujte!', 'Čtyři témata, jedno vyhraje. Vybírejte moudře!', 'Demokracie v přímém přenosu. O čem budeme hrát?', 'Hlasujte pro to, co umíte. Nebo pro to, co neumí ostatní.', 'Tak kde se cítíte silní v kramflecích? Vyberte téma!'],
  fast: ['Rychlé prsty! Čím dřív odpovíte správně, tím víc bodů berete.', 'Rychlé prsty! Odpovídají všichni naráz a každá vteřina vás stojí body.', 'Začínají rychlé prsty! Nepřemýšlejte moc dlouho. Přemýšlejte rychle!'],
  truth: ['Pravda, nebo lež? Řeknu vám jednu větu. Poznáte, jestli vás netahám za nos? Omyl vás bude stát body.', 'Pravda, nebo lež? Mně se dá věřit vždycky. Teda skoro. Kdo se splete, ztrácí body.', 'Pravda, nebo lež! Budu tvrdit různé věci a budu se u toho tvářit úplně stejně. Za omyl jdou body dolů.'],
  truthYes: ['Byla to pravda!', 'Nelhal jsem!', 'Čistá pravda!', 'Je to tak! Svět je zvláštní místo.', 'Pravda pravdoucí!', 'Ano, opravdu. Taky jsem se divil.', 'Tentokrát jsem byl poctivý!'],
  truthNo: ['Lež jako věž!', 'Vymyslel jsem si to!', 'A nachytal jsem vás!', 'Kdepak! Bohapustý výmysl!', 'Ani slovo z toho nebyla pravda. Skoro.', 'Lež! A ani jsem se nezačervenal.', 'Nevěřte všemu, co slyšíte v televizi!'],
  buzzer: ['Souboj bzučáků! Kdo zabzučí první, ten odpovídá. Správně bere čtyři sta, špatně ztrácí a hrají ostatní.', 'Souboj bzučáků! Rozhoduje, kdo bude u tlačítka první. Ale pozor, špatná odpověď bolí!', 'Prsty na bzučáky! První bere slovo. Když se splete, pouští ke slovu ostatní.'],
  nobody: ['Nikdo? Tak jedeme dál.', 'Ticho po pěšině. Další!', 'Slyším jen klimatizaci. Pojďme dál.', 'Nikdo si netroufá. Já se vám nedivím.', 'Tak tuhle si schovám na příště.', 'Dobře, tahle byla ode mě ošklivá.'],
  bet: ['Vsaď si! Uvidíte jen téma. Kolik si troufnete vsadit, tolik můžete získat, nebo prohrát.', 'Vsaď si! Téma znáte, otázku ne. Teď se ukáže, kdo si opravdu věří.', 'Vsaď si! Kdo riskuje, vyhrává. Nebo pláče. Obojí bude vidět v přímém přenosu.'],
  betGo: ['Kolik si troufnete?', 'Sázky, prosím!', 'Věříte si na tohle téma?', 'Hodně, nebo málo? Rozhodněte se!', 'Srdce říká všechno. Co říká rozum?', 'Teď se láme chleba. Sázejte!'],
  guess: ['Tipni číslo! Nikdo to nemusí vědět přesně. Body berou ti, kdo budou nejblíž.', 'Tipni číslo! Tady se nehádá, tady se odborně odhaduje. Nejbližší tip bere nejvíc.', 'Tipni číslo! Zapojte cit, intuici a trochu štěstí. Kdo bude nejblíž, bere body.'],
  steal: ['Zlodějna! Za správnou odpověď jsou body a nejrychlejší může někoho okrást.', 'Zlodějna! Schovejte si body, kdo můžete. Nejrychlejší správná odpověď krade!', 'Zlodějna! Jediné místo, kde se krást smí. Buďte rychlí a vyberte si oběť.'],
  bomb: ['Horká brambora! Bomba jde po řadě, od jednoho k druhému. Správná odpověď ji předá dál. Špatná? Ta vám ji nechá v ruce. A až bouchne, přijdete o body.', 'Horká brambora! Tohle tikající nadělení putuje od hráče k hráči. Správnou odpovědí se ho zbavíte. Kdo ho drží při výbuchu, platí.', 'Horká brambora! Odpovězte správně a pošlete bombu dál. Hlavně ať nebouchne u vás!'],
  sabotage: ['Sabotáže! Před každou otázkou můžete někomu zavařit mobil. Odpovědi tentokrát uvidíte jen u sebe na displeji.', 'Sabotáže! Teď půjde sportovní chování stranou. Vyberte si, komu znepříjemníte odpovídání.', 'Sabotáže! Led, barva, zrcadlo nebo tma. Co z toho pošlete svým milým přátelům?'],
  order: ['Seřaď to! Klepejte na položky ve správném pořadí. Počítá se každá, která sedí.', 'Seřaď to! Čtyři věci, jedno správné pořadí. A čas neúprosně běží.', 'Seřaď to! Udělejte pořádek v tomhle chaosu. Body jsou za každou položku na svém místě.'],
  race: ['Finálový sprint! Vaše body se mění na náskok. Správná odpověď vás žene dopředu, špatná vás vrací.', 'Finálový sprint! Zavažte si tkaničky. Kdo ví, ten běží. Kdo neví, ten couvá!', 'A je tu finálový sprint! Vyhrát ještě může každý. Rozhodne hlava, nohy běží samy.'],
  pie: ['Dortová bitva! Nejrychlejší správná odpověď dostává dort. A dorty tu nejíme, dorty házíme!', 'Dortová bitva! Kdo je první, vybere si obličej a hází. Kdo schytá moc zásahů, vypadává ze hry o hlavní prémii.', 'Dortová bitva! Nasaďte brýle, sundejte kravaty. Šlehačky máme plný sklad!'],
  pieEnd: ['Dorty došly! Kdo zůstal stát, bere prémii.', 'Konec bitvy! Uklízečka už mě nemá ráda.'],
  dareFail: ['Vedle! A někdo se směje.', 'Ne, ne, ne! Přesně tohle bylo v plánu.', 'Špatně! Kdo tě vybral, ten tě zná.', 'Kdepak. Tohle byla past!'],
  boil: ['Bod varu! Každá správná odpověď vám zvedne teplotu, nejrychlejší hned o dva stupně. Kdo se první vaří, vyhrává.', 'Bod varu! Správné odpovědi přikládají pod kotel. První, komu to začne bublat, bere prémii.', 'Bod varu! Zahřejte mozky. Tady vyhrává ten, komu se z hlavy první kouří.'],
  dare: ['Hoď to na druhého! Uslyšíte otázku a vyberete, kdo na ni odpoví. Když se splete, máte body vy.', 'Hoď to na druhého! Kdo z vašich přátel tohle určitě neví? Právě toho vyberte.', 'Hoď to na druhého! Otázky se tu předávají dál jako nádobí po obědě.'],
  snap: ['Postřeh! Odpovědi budou naskakovat po jedné. Bzučte, až uvidíte tu správnou.', 'Postřeh! Správná odpověď se jen mihne. Kdo mrkne, prohrává.', 'Postřeh! Oči na obrazovku, prst na bzučák. Ale pozor, za ukvapenost se platí.'],
  slow: ['Odkrývačka! Odpovědi se budou objevovat písmenko po písmenku. Klepněte na tu správnou, jakmile ji poznáte.', 'Odkrývačka! Otázku znáte, odpovědi jsou ještě schované. Kdo je první přečte mezi řádky?', 'Odkrývačka! Písmenka přibývají, body ubývají. Troufnete si dřív než ostatní?'],
  allRight: ['Všichni správně! Dobře, příště přitvrdíme.', 'Bez jediné chyby! No, to jsem dlouho neviděl.', 'Páni! Všichni! Vy jste se snad učili.', 'Všichni dobře! Kdo vám to napověděl?', 'Stoprocentní úspěšnost! Můžu jít domů.', 'Tohle bylo asi moc lehké, že?'],
  noneRight: ['Nikdo? Vážně vůbec nikdo?', 'Ticho ve studiu. Tohle nevěděl nikdo.', 'Au. Tak tahle bolela.', 'No nic. Dělejme, že se to nestalo.', 'Nula bodů. Ale aspoň jste v tom spolu.', 'Tohle se ve škole bralo. Zrovna jste chyběli.', 'Krásný pokus. Úplně špatně, ale krásný.', 'Paní učitelka by neměla radost.'],
  someRight: ['Přesně tak!', 'A je to venku!', 'Ano! Tady se body rozdávají!', 'Hezky! Někdo tu dával ve škole pozor.', 'Někdo se raduje, někdo počítá ztráty.', 'Správně! Zbytek se tváří, že to taky věděl.', 'To je ono! Pěkná práce.', 'Body jdou tam, kde se vědělo.'],
  oneRight: ['Jediná správná odpověď v celém studiu!', 'Jeden proti všem. A trefa!', 'Jen jeden prst mířil správně!'],
  sabotagePick: ['Tak komu to dneska zavaříte?', 'Vybírejte oběti!', 'Kdo si tady říká o sabotáž?', 'Nestyďte se. Oni by vás taky nešetřili.', 'Kdo vás dneska naštval? Teď je vaše chvíle.', 'Pomsta se podává studená. Třeba s ledem.', 'Tady se přátelství opravdu prověřuje.'],
  noSabotage: ['Nikdo nikomu neškodí? Vy jste nějak hodní.', 'Žádná sabotáž? Jsem skoro zklamaný.', 'Příměří? No dobře. Ale já vám nevěřím.'],
  orderGo: ['Seřadit a odeslat!'],
  /** Krátké vsuvky mezi koly, po nich se publikum zasměje. */
  quip: ['Malé upozornění: nadávat na moderátora je povolené, ale nepomáhá.', 'Kdo prohrává, umývá nádobí. To není pravidlo hry, to je rada.', 'Pokud vám dochází prsty, můžete zkusit i loket.', 'Podívejte se teď na svého soupeře. Ano, i on si myslí, že vyhraje.', 'Připomínám, že hledat odpovědi na internetu je podvod. A stejně to nestihnete.', 'Napijte se vody. Přemýšlení vysušuje.', 'Producent mi vzkazuje, ať jsem vtipnější. Děkuji, producente.', 'Vědomosti jsou jako ponožky. Vždycky jedna chybí.', 'Zatím to vypadá na těsný souboj. Aspoň tak to říkám každému.', 'Mně by to nešlo o nic líp. Já mám ale odpovědi napsané na kartičce.', 'Kdo se teď usmívá, ten vede. Kdo se směje, ten už to vzdal.', 'Krátká přestávka na výmluvy. Tak, a pokračujeme!'],
  podium: ['A teď to nejdůležitější. Stupně vítězů!', 'Body jsou sečtené, slzy skoro utřené. Jdeme na stupně vítězů!', 'Napětí by se dalo krájet. Pojďme vyhlásit vítěze!'],
  awards: ['Ale večer má i jiné hrdiny. Předáváme ceny večera!', 'Nevyhrává se jen na body. Tady jsou zvláštní ceny!'],
  bye: ['To je pro dnešek všechno. Děkuji, že jste bzučeli s námi!', 'Děkuji za hru! Vítězům gratuluji, ostatním připomínám, že existuje odveta.', 'To byl Bzum! Zhasněte bzučáky a nezapomeňte se zase usmířit. Na viděnou!'],
} satisfies Record<string, string[]>;

export const L = {
  join: (n: string) => {
    const v = vocative(n);
    return pick(v ? [`Vítej, ${v}!`, `Ahoj, ${v}! Pojď dál.`, `${v}, tvoje místo je připravené.`] : [`Do studia přichází ${n}!`, `${n} je tady!`]);
  },
  categoryAll: (c: string) => [`Téma zní: ${c}!`, `Vyhrává ${c}!`],
  category: (c: string) => pick(L.categoryAll(c)),
  joker: (n: string, c: string) => `${n} vytahuje zlatého žolíka! Bere si slovo a volí ${c}!`,
  fastest: (n: string) => pick([`Nejrychlejší prst má ${n}!`, `${n} to má v malíku!`, `${n} nedává ostatním šanci!`, `Blesk jménem ${n}!`, `${n} odpovídá, ostatní ještě čtou!`]),
  buzzes: (n: string) => pick([`${n} má slovo!`, `Bzučí ${n}!`, `Ke slovu se hlásí ${n}!`]),
  thief: (n: string) => pick([`Nejrychlejší je ${n}! Koho okrade?`, `${n} si mne ruce. Kdo to schytá?`, `${n} má volné ruce a lepkavé prsty!`]),
  stolen: (a: string, b: string, n: string) => { const d = dative(b); return d ? `${a} krade ${d} ${n}!` : `${a} krade! O ${n} přichází ${b}!`; },
  bullseye: (n: string) => `Přesně! ${n} trefuje bez chybičky!`,
  closest: (n: string) => pick([`Nejblíž je ${n}!`, `Nejlepší odhad má ${n}!`, `Oko jako ostříž! Nejblíž je ${n}!`]),
  newLeader: (n: string) => pick([`Máme nového lídra! Do čela jde ${n}!`, `${n} přebírá vedení!`, `Změna na čele! Hlásí se ${n}!`]),
  stillLeader: (n: string) => pick([`V čele zůstává ${n}.`, `${n} vede a drží si náskok.`, `Na špici pořád ${n}. Zastaví to někdo?`]),
  last: (n: string) => {
    const v = vocative(n);
    return v ? pick([`${v}, ještě není konec!`, `${v}, zahřej prsty, ztráta se dá dohnat.`, `${v}, zázraky se dějí. Nejlíp hned v příštím kole!`]) : `Na chvostu je ${n}, ale ještě není konec!`;
  },
  bombStart: (n: string) => pick([`Bombu dostává ${n}. Doutnák hoří!`, `Začíná ${n}. Tik, tak!`, `${n}, tohle není dárek. Tohle tiká!`]),
  boom: (n: string) => pick([`Bum! Schytává to ${n}!`, `Bum! ${n} má kostým na odpis!`, `A je to! Bomba končí u jména ${n}!`, `Bum! ${n} a trocha kouře!`]),
  sabotage: (from: string, to: string, fx: Fx) => {
    const d = dative(to);
    const what: Record<Fx, string> = { led: 'pořádnou námrazu', barva: 'kýbl barvy', zrcadlo: 'zrcadlo', tma: 'výpadek proudu' };
    return d ? pick([`Pozor, ${from} posílá ${d} na mobil ${what[fx]}!`, `${from} přeje ${d} ${what[fx]}!`]) : `Pozor, ${from} útočí! ${to} dostává ${what[fx]}!`;
  },
  pieThrow: (n: string) => pick([`${n} drží dort. Kdo ho schytá?`, `Dort má ${n}! Kryjte se!`]),
  pieHit: (a: string, b: string) => { const d = dative(b); return d ? pick([`${a} posílá ${d} dort přímo do obličeje!`, `Šlehačka letí! ${a} trefuje cíl!`]) : pick([`${a} hází a ${b} má dort v obličeji!`, `Šlehačka letí! ${b} to schytává!`]); },
  pieOut: (n: string) => pick([`${n} už přes šlehačku nevidí. Konec bitvy!`, `Plný zásah! ${n} končí v bitvě!`]),
  pieWin: (n: string) => `Poslední na nohou zůstává ${n}! Dortová prémie je doma!`,
  boilWin: (n: string) => pick([`Bublá to! Do varu se dostává ${n}!`, `${n} se vaří! Prémie je doma!`]),
  dareTurn: (n: string) => pick([`Vybírá ${n}. Kdo to nebude vědět?`, `${n}, na koho to hodíš?`]),
  dareTo: (b: string) => pick([`Otázka letí a chytá ji ${b}!`, `Odpovídat musí ${b}!`]),
  dareSelf: (n: string) => `${n} si věří a odpovídá za sebe!`,
  mostHit: (n: string) => pick([`${n} to dostává ze všech stran!`, `Všichni proti jednomu! ${n} to má těžké.`]),
  raceLead: (n: string) => pick([`V čele běží ${n}!`, `${n} táhne závod!`, `Do čela se žene ${n}!`]),
  finish: (n: string) => `${n} protíná cíl! Máme vítěze!`,
  raceEnd: (n: string) => `Došel nám dech! Nejdál to dotahuje ${n} a vyhrává!`,
  place: (p: number, n: string) => (p === 1 ? `A zlato bere ${n}! Velký potlesk!` : p === 2 ? `Stříbro si odnáší ${n}!` : `Bronz získává ${n}.`),
  /** Několik správných odpovědí za sebou. */
  streak: (n: string, k: number) => pick([`${n} jede! Už ${['třetí', 'čtvrtá', 'pátá', 'šestá', 'sedmá', 'osmá'][Math.min(k, 8) - 3]} správná za sebou!`, `${n} má dneska formu! Série pokračuje!`]),
  award: (title: string, n: string) => `${title}: ${n}!`,
};
