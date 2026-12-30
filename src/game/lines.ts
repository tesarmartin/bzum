// Scénář moderátora. Každé pole má víc variant, aby se hlášky neopakovaly.
// Hlášky se jmény jsou v přítomném čase: neznáme rod přezdívek („Rychlík vede“, ne „vedl/a“).
import { dative, vocative } from './names.ts';
import type { Fx } from './types.ts';

const bags = new Map<string, string[]>();
const recent = new Map<string, string>();
/** Losuje jako z pytlíku: dokud nezazní všechny varianty, žádná se neopakuje. */
export function pick(list: string[]): string {
  const key = list.length > 4 || Object.values(STATIC).includes(list as never) || Object.values(KIDS).includes(list) ? list.join('|') : '';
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
  welcome: ['Dobrý večer a vítejte v Bzum! Vytáhněte mobily, vyberte si kostým a jdeme na to.', 'Krásný večer! Tohle je Bzum! Kvíz, po kterém se u vás doma možná pár dní nebude mluvit.', 'Vítejte v Bzum! Studio je vyhřáté, bzučáky namazané, chybíte jenom vy.', 'Haló! Slyšíme se? Výborně. Kdo má mobil, ten hraje. Kdo ho nemá, ten fandí.', 'Dobrý večer, dámy, pánové a všichni, co se sem jen přišli najíst! Začíná Bzum!'],
  start: ['Všichni na místech? Tak jedeme!', 'Prosím ticho ve studiu… Dělám si legraci. Řvěte, začínáme!', 'Držte si klobouky. A ty, co je opravdu mají, dvakrát tolik. Jdeme na to!', 'Kamarádství si odložte u dveří, po hře vám ho vrátíme. Začínáme!', 'Tři, dva, jedna… a jsme v éteru!', 'Sedíte pohodlně? To vás za chvíli přejde. Začínáme!', 'Tři, dva, jedna! Nejlepší hráč vyhrává!'],
  vote: ['O čem to bude? Hlasujte!', 'Vyberte téma. Kdo má zlatého žolíka, ten ostatním klidně zkazí radost.', 'Čtyři témata, jedno vyhraje. Tak schválně, na čem se shodnete.', 'Hlasujte pro to, co umíte. Nebo pro to, co neumí ten vedle vás. Taky taktika.', 'Téma si vybíráte sami, takže pak žádné stížnosti!', 'Honem, hlasujte! Demokracie nepočká.', 'Kdo tady má v rukávu žolíka? Teď by se hodil!', 'Jde se hlasovat! Kdo má žolíka, ten vyhrává!', 'Jde se hlasovat! Nejoblíbenější téma vyhrává!'],
  fast: ['Rychlé prsty! Odpovídají všichni naráz a kdo je rychlejší, bere víc.', 'Rychlé prsty! Každá vteřina váhání něco stojí. Tak neváhejte!', 'Rychlé prsty! Jestli jste chtěli přemýšlet, měli jste začít včera.', 'Rychlé prsty! Na rozehřátí od každého tématu kousek. Kdo je nejrychlejší, vyhrává!', 'Rychlé prsty! Každá otázka je odjinud, takže se nikdo nevymluví. Nejrychlejší vyhrává!'],
  truth: ['Pravda, nebo lež? Něco vám řeknu a vy poznáte, jestli kecám. Omyl bolí!', 'Pravda, nebo lež! Mám poker face. Teda… aspoň doufám. Kdo se splete, přijde o body.', 'Pravda, nebo lež! Budu se tvářit úplně stejně, ať mluvím pravdu, nebo si vymýšlím. Hodně štěstí!'],
  truthYes: ['Pravda!', 'Je to tak. Čistá pravda!', 'Žádné kecy!', 'Pravda! Taky se mi tomu nejdřív nechtělo věřit.', 'Ano! Svět je divné místo.', 'Sedí to. Slovo od slova.', 'Pravda, pravdička, pravdoucí!'],
  truthNo: ['Lež jako věž!', 'Čistý výmysl. A docela mi šel, co?', 'Ha! Mám vás!', 'Kdepak. Úplný nesmysl!', 'Lež! A ani to se mnou nehnulo.', 'Ne, ne, ne! Tohle byl čistý výmysl.', 'Lež! Nevěřte všemu, co vám kdo řekne v televizi.'],
  buzzer: ['Souboj bzučáků! Kdo zabzučí první, ten odpovídá. Možnosti ale první tři vteřiny neuvidíte!', 'Souboj bzučáků! První tři vteřiny jsou odpovědi schované. Kdo si troufne naslepo?', 'Prsty na bzučáky! Tři vteřiny hrajete bez nápovědy. Když se nikdo neozve, možnosti se ukážou.', 'Souboj bzučáků! Nejrychlejší prst vyhrává! Odpovědi se ukážou až po třech vteřinách!'],
  nobody: ['Nic? Tak jdeme dál.', 'Ticho jako v kostele. Další!', 'Slyším cvrčky. Vy taky?', 'Nikdo? No… tak na to rychle zapomeneme.', 'Dobře, tahle byla ode mě ošklivá.', 'Vidím, že máte oči plné otázek. Já hledal odpověď.'],
  bet: ['Vsaď si! Ukážu vám jen téma. Kolik na sebe vsadíte?', 'Vsaď si! Téma znáte, otázku ne. Teď se pozná, kdo si věří a kdo to jen hraje.', 'Vsaď si! Můžete odejít bohatší. Nebo výrazně chudší. Záleží na vás.'],
  betGo: ['Tak kolik?', 'Sázky, prosím!', 'Věříte si?', 'Hodně, nebo málo? Rozhodněte se!', 'Kdo se bojí, nesmí do kasina!', 'Dávám vám pár vteřin na špatné rozhodnutí.'],
  guess: ['Tipni číslo! Přesně to vědět nemusíte. Stačí být blíž než ostatní.', 'Tipni číslo! Tomuhle se odborně říká kvalifikovaný odhad. Nebo střelba od boku.', 'Tipni číslo! Kdo bude nejblíž, bere nejvíc. Kdo bude nejdál, má aspoň historku.'],
  steal: ['Zlodějna! Nejrychlejší správná odpověď smí někoho okrást. Ano, úplně legálně.', 'Zlodějna! Schovejte si body, zloděj sedí mezi vámi!', 'Zlodějna! Odpovězte první a vyberte si oběť. Slušnost dneska nemá službu.', 'Zlodějna! Kdo je nejrychlejší, ten okrade ostatní!'],
  bomb: ['Horká brambora! Bomba jde po řadě. Dobrá odpověď ji pošle dál, špatná vám ji nechá v ruce. A ona tiká!', 'Horká brambora! Odpověz správně a je to starost někoho jiného. Komu bouchne, ten platí.', 'Horká brambora! Hlavně klid. To se vám to říká, když ji nedržíte, co?', 'Horká brambora! Bomba tiká! Komu bouchne v ruce, ten prohrává!', 'Horká brambora! Bomba je odpálená! Pryč s ní!'],
  sabotage: ['Sabotáže! Před každou otázkou můžete někomu zavařit mobil. Odpovědi uvidíte jen na svém displeji.', 'Sabotáže! Led, barva, zrcadlo, nebo tma? Udělejte někomu radost.', 'Sabotáže! Tady se ukáže, kdo má koho doopravdy rád.', 'Sabotáže! Teď si to všichni vyříkáte!'],
  order: ['Seřaď to! Čtyři věci, jedno správné pořadí. Klepejte jednu po druhé.', 'Seřaď to! Udělejte v tom pořádek. Každá věc na svém místě se počítá.', 'Seřaď to! Pro někoho hračka, pro někoho noční můra.', 'Seřaď to! Nejpřesnější hlava vyhrává!', 'Seřaď to! Nejrychlejší pořadí vyhrává!'],
  race: ['Finálový sprint! Body se mění na náskok. Kdo ví, běží. Kdo neví, couvá!', 'A je to tady. Finálový sprint! Pořád může vyhrát úplně každý!', 'Finálový sprint! Zavažte si tkaničky, tohle rozhodne!', 'Finálový sprint! Teď se rozhodne, kdo vyhrává!'],
  noBack: ['Pozor, změna! Od teď se necouvá!', 'Dost couvání! Teď už se běží jenom dopředu!'],
  pie: ['Dortová bitva! Kdo odpoví první, dostane dort. A dorty se tady nejedí!', 'Dortová bitva! Nejrychlejší hází. Kdo schytá moc šlehačky, končí!', 'Dortová bitva! Maminka vám říkala, že si s jídlem nemáte hrát. Tak na to dneska zapomeňte!', 'Dortová bitva! Poslední čistý obličej vyhrává!', 'Dortová bitva! Nejrychlejší ruka vyhrává!'],
  pieEnd: ['Dorty došly! Kdo zůstal čistý, bere prémii.', 'Konec bitvy! A teď otázka za milion: kdo to uklidí?'],
  dareFail: ['Vedle! A někdo se směje.', 'Ne! Přesně tohle bylo v plánu.', 'Špatně! Kdo tě vybral, ten tě zná.', 'A past sklapla!'],
  boil: ['Bod varu! Správná odpověď vám zvedne teplotu, nejrychlejšímu rovnou o dva stupně. Kdo první zavře, vyhrává!', 'Bod varu! Přikládejte pod kotel. Komu to začne bublat jako prvnímu, ten bere prémii.', 'Bod varu! Jediné kolo, kde je výhoda mít horkou hlavu.'],
  dare: ['Hoď to na druhého! Slyšíte otázku a vyberete, kdo na ni odpoví. Když to neví, body jsou vaše.', 'Hoď to na druhého! Kdo z vás tohle určitě neví? Přesně na toho ukažte.', 'Hoď to na druhého! Konečně můžete svalit problém na někoho jiného a ještě za to dostat body.'],
  snap: ['Postřeh! Odpovědi budou naskakovat po jedné. Bzučte, až uvidíte tu správnou!', 'Postřeh! Správná odpověď se jen mihne. Hlavně nemrkejte!', 'Postřeh! Oči na obrazovku, prst na bzučák. A pozor, unáhlený stisk se prodraží.', 'Postřeh! Nejrychlejší prst vyhrává!'],
  slow: ['Odkrývačka! Odpovědi se skládají písmenko po písmenku. Kdo je pozná první?', 'Odkrývačka! Písmen přibývá, bodů ubývá. Troufnete si dřív než ostatní?', 'Odkrývačka! Otázku znáte. Teď už jen přečíst něco, co tam ještě není.'],
  look: ['Poznáš to? Ukážu vám obrázek nebo pustím ukázku. Kdo to pozná první, bere nejvíc!', 'Poznáš to? Oči na obrazovku a uši nastražit!', 'Poznáš to? Tady nestačí být chytrý, tady musíte i koukat a poslouchat.'],
  allRight: ['Všichni správně! Tak tohle by mě nenapadlo.', 'Všichni! Bez chyby! Kdo vám to řekl?', 'Páni! Vy jste se snad učili!', 'Všichni dobře! Příště přitvrdím, to vám slibuju.', 'Sto procent! Můžu jít domů.', 'Tohle bylo moc lehké. Moje chyba.'],
  noneRight: ['Nikdo? Vážně vůbec nikdo?', 'Au. To bolelo i mě.', 'Tak… tohle vystřihneme.', 'Nula. Kulatá, krásná nula.', 'Paní učitelka by teď tiše plakala.', 'Úplně špatně, ale s jakou jistotou!', 'Dělejme, že se to nestalo.', 'Tohle se bralo v páté třídě. Zrovna jste chyběli, že?'],
  someRight: ['Přesně tak!', 'Ano! Je to tak!', 'Správně! A zbytek se tváří, že to taky věděl.', 'Někdo tu dával ve škole pozor!', 'To je ono!', 'Jo! Tohle sedělo.', 'Někdo se raduje, někdo počítá ztráty.', 'Správně! Vidím i pár smutných očí.'],
  oneRight: ['Jediná správná odpověď v celém studiu!', 'Jeden proti všem. A trefa!', 'Všichni vedle, jenom jeden ne!'],
  sabotagePick: ['Tak komu to zavaříte?', 'Vyberte si oběť!', 'Kdo vás dneska naštval? Teď je ta chvíle.', 'Nestyďte se, oni by vás taky nešetřili.', 'Pomsta se podává studená. Třeba s ledem.', 'Kdo si o to říká celý večer?', 'Přátelství jde stranou. Koho to bude?'],
  noSabotage: ['Nikdo nikomu nic? Vy jste nějak hodní.', 'Žádná sabotáž? To je trochu zklamání.', 'Příměří? No… moc dlouho nevydrží.'],
  orderGo: ['Seřadit a odeslat!'],
  /** Krátké vsuvky mezi koly, po nich se publikum zasměje. */
  quip: ['Malé upozornění: nadávat na moderování se smí. Ale body vám to nepřidá.', 'Kdo prohraje, myje nádobí. To není pravidlo, to je jen nápad.', 'Podívejte se na svého soupeře. Ano. I on si myslí, že vyhraje.', 'Hledat na internetu je podvod! A stejně to nestihnete.', 'Napijte se. Přemýšlení vysušuje. A někteří by se měli napít hodně.', 'Producent mi říká do ucha, že to chce víc vtipu. Tak… děkuju, producente.', 'Zatím je to vyrovnané. To říkám vždycky, ale dneska to skoro platí.', 'Já to z hlavy taky nevím. Ale mám to napsané na kartičce.', 'Kdo se usmívá, ten vede. Kdo se směje nahlas, ten už to vzdal.', 'Krátká pauza na výmluvy. Hotovo? Tak dál!', 'Mám nový oblek. Nikdo nic neřekl. Jen konstatuju.', 'Je pořád čas to otočit. Teda… pro většinu z vás.'],
  podium: ['A teď to nejdůležitější. Kdo to dneska vyhrál?', 'Body jsou sečtené. Dýchejte zhluboka, jdeme na stupně vítězů.', 'Bubny, prosím! Jdeme vyhlásit vítěze.', 'A je to tady! Známe vítěze!', 'Máme vítěze! Jdeme na vyhlášení!'],
  awards: ['Ale nevyhrává se jenom na body. Máme tu pár speciálních cen!', 'A teď ceny, o které nikdo nestál.'],
  bye: ['To je pro dnešek všechno. Děkuju, že jste bzučeli s námi!', 'Díky za hru! Vítězům gratuluju. A ostatním připomínám, že existuje odveta.', 'To byl Bzum! Usmiřte se, dojezte zbytky a příště na viděnou!'],
} satisfies Record<string, string[]>;

/** Pro děti: povzbuzuje, nikomu se nesměje a mluví jednodušeji. Co tu není, zůstává stejné. */
export const KIDS: Record<keyof typeof STATIC, string[]> = {
  ...STATIC,
  start: ['Všichni na místech? Tak jedeme!', 'Tři, dva, jedna… a začínáme!', 'Prsty připravené? Oči otevřené? Začínáme!'],
  vote: ['O čem to bude? Hlasujte!', 'Čtyři témata, jedno vyhraje. Vyberte si!', 'Které téma máte nejradši? Hlasujte!', 'Vyberte téma. Kdo má zlatého žolíka, může rozhodnout sám!'],
  fast: ['Rychlé prsty! Odpovídají všichni najednou a kdo je rychlejší, má víc bodů.', 'Rychlé prsty! Každá otázka je o něčem jiném. Když nevíš, zkus to uhodnout!'],
  truth: ['Pravda, nebo lež? Něco vám řeknu a vy poznáte, jestli je to pravda.', 'Pravda, nebo lež! Dávejte pozor, budu si občas vymýšlet!'],
  truthYes: ['Pravda!', 'Je to tak. Čistá pravda!', 'Ano, opravdu to tak je!', 'Pravda, pravdička!'],
  truthNo: ['To byla lež!', 'Kdepak, to byl výmysl!', 'Není to pravda!', 'Chyták! Tohle neplatí.'],
  buzzer: ['Souboj bzučáků! Kdo zabzučí první, ten odpovídá. Možnosti se ukážou po třech vteřinách!', 'Prsty na bzučáky! Kdo bude nejrychlejší?'],
  nobody: ['Nevadí, jdeme dál!', 'Tahle byla těžká. Zkusíme další!', 'Nic se neděje, příště to vyjde!'],
  guess: ['Tipni číslo! Přesně to vědět nemusíš. Stačí být blíž než ostatní.', 'Tipni číslo! Kdo bude nejblíž, má nejvíc bodů.'],
  steal: ['Zlodějna! Kdo odpoví správně nejrychleji, může někomu vzít body.', 'Zlodějna! Hlídejte si body, tady se smí brát!'],
  bomb: ['Horká brambora! Bomba jde po řadě. Správná odpověď ji pošle dál. A ona tiká!', 'Horká brambora! Odpověz správně a pošli ji dál, než bouchne!'],
  sabotage: ['Sabotáže! Před každou otázkou můžeš někomu začarovat mobil.', 'Sabotáže! Led, barva, zrcadlo, nebo tma? Vyber si!'],
  sabotagePick: ['Tak komu začarujeme mobil?', 'Vyberte si, komu to zkomplikujete!', 'Koho to bude?'],
  noSabotage: ['Nikdo nikomu nic? Vy jste hodní!', 'Žádná sabotáž, tak rovnou na otázku!'],
  race: ['Finálový sprint! Body se mění na náskok. Kdo ví, běží dopředu!', 'Finálový sprint! Pořád může vyhrát úplně každý!'],
  pie: ['Dortová bitva! Kdo odpoví první, hází dort. A dorty se tady nejedí!', 'Dortová bitva! Pozor na šlehačku, bude lítat!'],
  pieEnd: ['Dorty došly! Kdo zůstal čistý, má body navíc.', 'Konec bitvy! A teď utěrky, prosím!'],
  dareFail: ['Nevadí, tahle byla těžká!', 'Tentokrát to nevyšlo.', 'Vedle, ale příště to bude!'],
  boil: ['Bod varu! Správná odpověď zvedne teplotu, nejrychlejšímu rovnou o dva stupně. Kdo první zavře, vyhrává!', 'Bod varu! Komu to začne bublat jako prvnímu?'],
  dare: ['Hoď to na druhého! Uslyšíš otázku a vybereš, kdo na ni odpoví.', 'Hoď to na druhého! Vyber kamaráda, nebo odpověz za sebe.'],
  snap: ['Postřeh! Odpovědi budou naskakovat po jedné. Bzuč, až uvidíš tu správnou!', 'Postřeh! Oči na obrazovku a prst na bzučák!'],
  slow: ['Odkrývačka! Odpovědi se skládají po písmenkách. Kdo je pozná první?', 'Odkrývačka! Písmenka přibývají. Kdo to uhodne první?'],
  look: ['Poznáš to? Koukej na obrázek, nebo dobře poslouchej!', 'Poznáš to? Oči otevřít a uši nastražit!'],
  allRight: ['Všichni správně! Paráda!', 'Všichni bez chyby! Velký potlesk!', 'Páni, vy jste ale chytří!', 'Sto procent! Jen tak dál!'],
  noneRight: ['Tahle byla těžká. Nevadí!', 'Nikdo? Nic se neděje, aspoň jsme se něco naučili!', 'Páni, to byl chyták!', 'Nevadí, další bude lehčí!'],
  someRight: ['Přesně tak!', 'Ano! Je to tak!', 'Správně!', 'To je ono!', 'Skvěle!', 'Výborně!'],
  oneRight: ['Jediná správná odpověď ve studiu! Potlesk!', 'Jeden to věděl! Paráda!'],
  quip: ['Víte, proč ryby mlčí? Mají plnou pusu vody!', 'Jaký je oblíbený předmět hadů? Přece sssčítání!', 'Co dělá tučňák, když má hlad? Klepe na ledničku!', 'Potlesk pro všechny! Hrajete skvěle!', 'Protáhněte si prsty, za chvíli se zase bzučí!', 'Kdo má žízeň, ať se napije. Přemýšlení je dřina!'],
  podium: ['A teď to nejdůležitější. Kdo to dneska vyhrál?', 'Body jsou sečtené, jdeme na stupně vítězů!', 'Bubny, prosím! Jdeme vyhlásit vítěze.'],
  awards: ['Nevyhrává se jenom na body. Máme tu pár speciálních cen!'],
  bye: ['To je pro dnešek všechno. Všichni jste hráli skvěle!', 'Díky za hru! Příště to může vyhrát zase někdo jiný. Ahoj!'],
};

export const L = {
  lastKid: (n: string) => { const v = vocative(n); return v ? pick([`${v}, ještě není konec, jedeme dál!`, `${v}, držíme ti palce!`]) : `${n}, držíme palce, ještě není konec!`; },
  boomKid: (n: string) => pick([`Bum! Tentokrát to bouchlo u hráče ${n}!`, `Bum! ${n} má kostým od sazí!`]),
  fastestKid: (n: string) => pick([`Nejrychlejší je ${n}!`, `${n} to má v malíčku!`, `Páni, ${n}! To byla rychlost!`]),
  join: (n: string) => {
    const v = vocative(n);
    return pick(v ? [`Vítej, ${v}!`, `Ahoj, ${v}! Pojď dál.`, `Á, ${v}! Teď to začne být zajímavé.`, `${v}! Konečně, čekáme jenom na tebe.`] : [`Do studia přichází ${n}!`, `A je tady ${n}!`]);
  },
  categoryAll: (c: string) => [`Téma zní: ${c}!`, `Vyhrává ${c}!`],
  category: (c: string) => pick(L.categoryAll(c)),
  joker: (n: string, c: string) => `${n} vytahuje zlatého žolíka! Bere si slovo a volí ${c}!`,
  fastest: (n: string) => pick([`Nejrychlejší je ${n}!`, `${n} to má v malíku!`, `Bum, a je to! ${n}!`, `Ostatní ještě čtou a ${n} už má body!`, `${n}! To snad ani není možné!`, `Páni, ${n}! To byla rychlost!`]),
  buzzes: (n: string) => pick([`${n}!`, `Bzučí ${n}!`, `Slovo má ${n}!`]),
  thief: (n: string) => pick([`Nejrychlejší je ${n}! Tak koho okrademe?`, `${n} si mne ruce. Kdo to schytá?`, `${n} si jde pro cizí body. Komu?`]),
  stolen: (a: string, b: string, n: string) => { const d = dative(b); return d ? `${a} krade ${d} ${n}!` : `${a} krade! O ${n} přichází ${b}!`; },
  bullseye: (n: string) => `Přesně! ${n} trefuje bez chybičky!`,
  closest: (n: string) => pick([`Nejblíž je ${n}!`, `Oko jako ostříž! ${n}!`, `Skoro na chlup! Nejblíž je ${n}!`]),
  newLeader: (n: string) => pick([`Máme nového lídra! ${n}!`, `${n} jde do vedení!`, `A je to otočené! Vede ${n}!`]),
  stillLeader: (n: string) => pick([`Pořád vede ${n}.`, `${n} drží první místo zuby nehty.`, `V čele pořád ${n}. Zastaví to někdo?`]),
  last: (n: string) => {
    const v = vocative(n);
    return v ? pick([`${v}, hlavu vzhůru, ještě není konec!`, `${v}, i poslední místo je místo!`, `${v}, zázraky se dějí. Ideálně hned teď.`, `${v}, my ti věříme. Někdo musí.`]) : `Na chvostu je ${n}, ale ještě není konec!`;
  },
  bombStart: (n: string) => pick([`Bombu dostává ${n}. A už to hoří!`, `Začíná ${n}. Tik… tak…`, `${n}, tohle není dárek. Tohle tiká!`]),
  boom: (n: string) => pick([`Bum! Schytává to ${n}!`, `Bum! ${n} má kostým na odpis!`, `A bylo to! ${n} bez obočí!`, `Bum! Po bombě ani památky. A ${n} taky nějak chybí!`]),
  sabotage: (from: string, to: string, fx: Fx) => {
    const d = dative(to);
    const what: Record<Fx, string> = { led: 'pořádnou námrazu', barva: 'kýbl barvy', zrcadlo: 'zrcadlo', tma: 'výpadek proudu' };
    return d ? pick([`Pozor, ${from} posílá ${d} na mobil ${what[fx]}!`, `${from} přeje ${d} ${what[fx]}!`]) : `Pozor, ${from} útočí! ${to} dostává ${what[fx]}!`;
  },
  pieThrow: (n: string) => pick([`${n} drží dort a terč už běží!`, `Dort má ${n}! Všichni k zemi!`]),
  pieHit: (a: string, b: string) => { const d = dative(b); return d ? pick([`${a} posílá ${d} dort přímo do obličeje!`, `Šlehačka letí! ${a} trefuje cíl!`]) : pick([`${a} hází a ${b} má dort v obličeji!`, `Šlehačka letí! ${b} to schytává!`]); },
  pieSelf: (n: string) => pick([`Vlastní gól! ${n} má dort v obličeji!`, `Ajaj! ${n} si servíruje dort přímo do nosu!`, `Pozor na bumerang! ${n} to schytává od vlastní ruky!`]),
  pieOut: (n: string) => pick([`${n} už přes šlehačku nevidí. Konec bitvy!`, `Plný zásah! ${n} končí v bitvě!`]),
  pieWin: (n: string) => `Poslední na nohou zůstává ${n}! Dortová prémie je doma!`,
  boilWin: (n: string) => pick([`Bublá to! Do varu se dostává ${n}!`, `${n} se vaří! Prémie je doma!`]),
  dareTurn: (n: string) => pick([`Vybírá ${n}. Kdo to nebude vědět?`, `${n}, na koho to hodíš?`]),
  dareTo: (b: string) => pick([`Otázka letí a chytá ji ${b}!`, `Odpovídat musí ${b}!`]),
  dareSelf: (n: string) => `${n} si věří a odpovídá za sebe!`,
  mostHit: (n: string) => pick([`${n} to dostává ze všech stran!`, `Všichni proti jednomu! ${n} to má těžké.`]),
  raceLead: (n: string) => pick([`V čele běží ${n}!`, `Do vedení jde ${n}!`, `${n} přidává a je v čele!`]),
  finish: (n: string) => `A je to! ${n} protíná cíl! Máme vítěze!`,
  raceEnd: (n: string) => `A dost! Nejdál to dotahuje ${n} a vyhrává!`,
  place: (p: number, n: string) => (p === 1 ? `A vítězem je… ${n}! Obrovský potlesk!` : p === 2 ? `Druhé místo a stříbro! ${n}!` : `Na třetím místě… ${n}!`),
  /** Několik správných odpovědí za sebou. */
  streak: (n: string, k: number) => pick([`${n} jede! Už ${['třetí', 'čtvrtá', 'pátá', 'šestá', 'sedmá', 'osmá'][Math.min(k, 8) - 3]} správná za sebou!`, `${n} má dneska formu! Série pokračuje!`]),
  award: (title: string, n: string) => `${title}: ${n}!`,
};
