// Podrobný návod na adrese /navod. Body a časy odpovídají pravidlům v src/game/engine.ts.
import { usePresence } from '../net/visit.ts';
import { useEffect, type ReactNode } from 'react';
import tvShot from '../assets/tv.webp';
import soloAsk from '../assets/sam-otazka.webp';
import farHost from '../assets/dalka-moderatorka.webp';
import { ROUNDS, type RoundId } from '../game/rounds.ts';

interface Rule { short: string; how: string[]; points: [string, string][]; tip: string }
const RULES: Record<RoundId, Rule> = {
  fast: { short: 'Odpovídají všichni najednou a rychlost se počítá.', how: ['O tématu se nehlasuje, každá otázka je z jiného.', 'Moderátor přečte otázku a na mobilu se rozsvítí čtyři odpovědi.', 'Klepni na jednu z nich. Máš na to 15 vteřin a změnit ji už nejde.'], points: [['Správně', '250 až 500 bodů, čím dřív, tím víc'], ['Špatně nebo pozdě', '0 bodů']], tip: 'Za špatnou odpověď se nic nestrhává, takže se vždycky vyplatí tipnout.' },
  truth: { short: 'Uslyšíš tvrzení a rozhodneš, jestli platí.', how: ['Na mobilu máš jen dvě tlačítka: Pravda a Lež.', 'Na odpověď je 9 vteřin. Když to byla lež, moderátor řekne, jak to je správně.'], points: [['Správně', '150 až 300 bodů podle rychlosti'], ['Špatně', 'minus 100 bodů'], ['Bez odpovědi', '0 bodů']], tip: 'Tady se body strhávají. Když opravdu nevíš, můžeš otázku nechat být.' },
  buzzer: { short: 'Kdo první zabzučí, ten odpovídá.', how: ['Zabzučet smíš už během čtení otázky. Odpovědi jsou schované.', 'Když se do 3 vteřin po dočtení nikdo neozve, odpovědi se ukážou a bzučet jde dál.', 'Kdo je první, má 8 vteřin na výběr odpovědi.', 'Když se splete, je pro tuhle otázku ze hry a bzučí ostatní. Špatná odpověď mezitím zmizí.'], points: [['První pokus', 'plus, nebo minus 400 bodů'], ['Když zbývají 3 možnosti', 'plus, nebo minus 300 bodů'], ['Když zbývají 2 možnosti', 'plus, nebo minus 200 bodů']], tip: 'Po něčí chybě je to snazší, ale hraje se o méně bodů.' },
  bomb: { short: 'Bomba tiká a předává se správnou odpovědí.', how: ['Bomba jde po řadě od hráče k hráči. Odpovídá jen ten, kdo ji drží.', 'Správná odpověď ji pošle dál. Po špatné ti zůstane a dostaneš další otázku.', 'Kdy bouchne, nikdo neví. Tikání se zrychluje.'], points: [['Správně', '100 bodů a bomba jde dál'], ['Výbuch', 'minus 400 bodů pro toho, kdo ji drží']], tip: 'Nepřemýšlej dlouho. Čas běží, i když mlčíš.' },
  bet: { short: 'Vsadíš body a znáš jen téma.', how: ['Nejdřív uvidíš téma a vybereš sázku: 100, 200, 500 nebo 1 000 bodů. Víc, než máš, vsadit nejde. Do 200 bodů smí každý.', 'Pak přijde otázka a 15 vteřin na odpověď.'], points: [['Správně', 'sázku získáš'], ['Špatně nebo pozdě', 'sázku ztratíš']], tip: 'Kdo nestihne vsadit, hraje automaticky o 100 bodů.' },
  guess: { short: 'Odpovědí je číslo a vyhrává nejbližší tip.', how: ['Číslo nastavíš posuvníkem a doladíš tlačítky plus a minus. Nebo na něj klepni a napiš ho přesně.', 'Pak klepni na Odeslat tip. Máš 25 vteřin.'], points: [['Nejbližší tip', '500 bodů'], ['Druhý a třetí', '300 a 150 bodů'], ['Přesná trefa', '300 bodů navíc']], tip: 'Nezapomeň tip odeslat, samotný posuvník se nepočítá.' },
  sabotage: { short: 'Před otázkou zkomplikuješ soupeři život.', how: ['Vyber sabotáž a pak hráče, který ji dostane. Každou máš jen jednou, nebo ji můžeš vynechat.', 'Led rozbiješ pěti klepnutími, barvu setřeš prstem, zrcadlení čteš pozpátku a při výpadku proudu si svítíš prstem.', 'Pak odpovídají všichni, sabotovaní i s překážkou.'], points: [['Správně', '300 až 600 bodů podle rychlosti'], ['Špatně', '0 bodů']], tip: 'Sabotáž se nejvíc vyplatí na toho, kdo vede. Hraje se od tří hráčů, počítají se i soupeři od počítače.' },
  steal: { short: 'Nejrychlejší správná odpověď okrade soupeře.', how: ['Odpovídají všichni najednou.', 'Kdo je správně a nejrychleji, vybere soupeře a sebere mu body. Má na to 8 vteřin, jinak přijde o body nejbohatší soupeř.'], points: [['Správně', '200 bodů'], ['Zloděj navíc', 'až 300 bodů od oběti']], tip: 'Hraje se od tří hráčů, počítají se i soupeři od počítače.' },
  order: { short: 'Čtyři věci klepáním seřadíš do správného pořadí.', how: ['Klepej na položky postupně, první klepnutí je první místo. Dalším klepnutím na vybranou položku ji zase vyřadíš.', 'Až máš všechny čtyři, odešli pořadí. Máš 35 vteřin.'], points: [['Každá na svém místě', '100 bodů'], ['Všechny čtyři', '200 bodů navíc a až 200 za rychlost']], tip: 'Pozor na zadání: jednou se řadí od nejmenšího, jindy od nejstaršího.' },
  pie: { short: 'Nejrychlejší hodí po soupeři dort.', how: ['Odpovídají všichni. Kdo je správně a nejrychleji, hází.', 'Na mobilu mu běhá terč po všech, i po něm samotném. Klepnutím ho zastaví a na koho ukáže, na toho letí dort.', 'Po dvou zásazích už do konce kola neodpovídáš a prémii nemáš.'], points: [['Správně', '100 bodů'], ['Kdo vydrží do konce', 'prémie 300 bodů']], tip: 'Hraje se od tří hráčů. Terč postupně zrychluje, takže s klepnutím neváhej.' },
  boil: { short: 'Správné odpovědi zvyšují teplotu až k varu.', how: ['Za každou správnou odpověď stoupneš o stupeň, nejrychlejší o dva.', 'Kolo končí, jakmile někdo dojde na osmý stupeň. Počet otázek není omezený.'], points: [['Kdo dojde první', '500 bodů'], ['Ostatní', '50 bodů za každý stupeň']], tip: 'Špatná odpověď teplotu nesnižuje, takže vždycky tipni.' },
  dare: { short: 'Jeden hráč vybírá, kdo na otázku odpoví.', how: ['Vybírající slyší otázku a ukáže na toho, kdo podle něj neví. Může si ji nechat i pro sebe.', 'Vybraný hráč má 11 vteřin na odpověď. Ve výběru se střídáte.'], points: [['Vybraný odpoví správně', '300 bodů pro něj'], ['Vybraný se splete', 'minus 150 bodů a 200 pro toho, kdo ho vybral']], tip: 'Když odpověď znáš, nech si otázku a vezmi si 300 bodů.' },
  snap: { short: 'Možnosti naskakují po jedné a ty lovíš správnou.', how: ['Po otázce se na chvilku ukáže vždy jedna možnost. Všechny proběhnou dvakrát.', 'Bzuč přesně ve chvíli, kdy svítí ta správná. První bere body.', 'Kdo zabzučí na špatnou, je pro tuhle otázku ze hry.'], points: [['Správná chvíle', '300 bodů'], ['Ukvapený bzuk', 'minus 150 bodů']], tip: 'Nejdřív si odpověď řekni v duchu, pak teprve hlídej displej.' },
  slow: { short: 'Odpovědi se odkrývají po písmenkách.', how: ['U čtyř odpovědí postupně přibývají písmena. Jsou ve správném pořadí, ale některá mezi nimi ještě chybí.', 'Jakmile poznáš správnou, klepni na ni. Vyhrává první správné klepnutí.'], points: [['První správná', '500 až 200 bodů, čím dřív, tím víc'], ['Špatně', 'minus 150 bodů a pro tuhle otázku konec']], tip: 'Nejdřív si řekni odpověď v hlavě, pak hledej, kam písmena sedí.' },
  look: { short: 'Otázky s obrázkem nebo zvukem.', how: ['Na obrazovce je vlajka, mapa, stín, nebo hraje ukázka.', 'Vyber jednu ze čtyř odpovědí. Máš na to 16 vteřin.'], points: [['Správně', '250 až 500 bodů, čím dřív, tím víc'], ['Špatně nebo pozdě', '0 bodů']], tip: 'Ukázka hraje dokola, dokud všichni neodpoví.' },
  race: { short: 'Závod na 250 metrů, který rozhodne o vítězi.', how: ['Body z celé hry se promění v náskok: kdo vede, startuje na 100. metru, ostatní úměrně za ním.', 'Odpovídají všichni najednou, na otázku je 11 vteřin.', 'Vyhrává, kdo první proběhne cílem. Počet otázek není omezený, po 15. otázce se ale za chybu už necouvá.'], points: [['Správně', '25 až 40 metrů vpřed'], ['Špatně', '10 metrů zpátky']], tip: 'Vedení po hře není výhra. Ve sprintu se dá otočit skoro cokoli.' },
};

const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section id={id}><h2>{title}</h2>{children}</section>;

export function Guide() {
  usePresence();
  useEffect(() => { document.title = 'Bzum! Návod'; const go = () => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }; go(); }, []);
  return (
    <div className="guide"><div className="gin">
      <header><a className="back" href="/">Zpět na hru</a><h1>Jak se hraje Bzum!</h1><p>Kvízová show s moderátorem pro 2 až 12 hráčů. Jedna hra má obvykle 10 kol a trvá asi 25 minut.</p></header>
      <nav aria-label="Obsah návodu"><a href="#zacatek">Jak začít</a><a href="#prubeh">Průběh hry</a><a href="#kola">Všechna kola</a><a href="#potize">Když něco nejde</a></nav>

      <Part id="zacatek" title="Jak začít">
        <article><img className="wide" src={tvShot} alt="Televize s otázkou, soutěžícími a moderátorem" /><div><h3>Spolu u televize</h3><ol><li>Na televizi nebo notebooku otevři <b>{location.host}</b> a dej <b>Založit hru na televizi</b>.</li><li>Každý si mobilem naskenuje kód z obrazovky, nebo na stejné adrese zadá číslo místnosti.</li><li>Vyberte si jméno a kostým. První připojený hráč hru řídí a spustí ji.</li></ol><p>Mobil je jen ovladač. Otázky a studio sledujete na televizi.</p><p><b>Doporučujeme:</b> připojte k televizi notebook přes HDMI a hru spusťte na něm. Prohlížeče přímo v televizích bývají pomalé a hra se v nich může trhat.</p></div></article>
        <article><img src={soloAsk} alt="Mobil se studiem a čtyřmi odpověďmi" /><div><h3>Sám proti počítači</h3><ol><li>Dej <b>Hrát hned</b> a vyber si kostým.</li><li>Přidej soupeře. Na výběr jsou čtyři úrovně od Začátečníka po Génia a můžeš je míchat.</li><li>Klepni na <b>Spustit hru</b>. Celé studio máš v mobilu.</li></ol></div></article>
        <article><img src={farHost} alt="Moderátorka na mobilu" /><div><h3>Na dálku s kamarády</h3><ol><li>Dej <b>Založit hru na dálku</b> a pošli kamarádům odkaz tlačítkem <b>Pozvat hráče</b>.</li><li>Každý hraje na svém mobilu nebo počítači a vidí studio i soupeře.</li><li>Kdo hru založil, ať ji nezavírá. Hra běží u něj a bez něj se zastaví.</li></ol><p>Když hrajete u televize a jeden je jinde, zapne si v lobby <b>Hraju na dálku</b>.</p></div></article>
      </Part>

      <Part id="prubeh" title="Průběh hry">
        <dl className="gfacts">
          <div><dt>Pořadí kol</dt><dd>Začíná se Rychlými prsty a končí Finálovým sprintem. Kola mezi nimi se losují.</dd></div>
          <div><dt>Výběr tématu</dt><dd>Před některými koly hlasujete o tématu. Vždycky vidíte, jaké kolo přijde. Při shodě rozhodne los.</dd></div>
          <div><dt>Zlatý žolík</dt><dd>Každý má jeden na celou hru. Když ho při hlasování použije, téma určí sám.</dd></div>
          <div><dt>Body</dt><dd>Pod nulu nikdo neklesne.</dd></div>
          <div><dt>Chat a reakce</dt><dd>Klepni na bublinu nahoře na mobilu. Reakci zahraje tvoje postava a zprávu uvidí všichni na televizi. Během otázky se psát nedá, ať se nenapovídá. V dětské a veřejné hře jsou jen reakce.</dd></div>
          <div><dt>Hra pro děti</dt><dd>V lobby přepni na <b>Děti 6–9 let</b> nebo <b>10–13 let</b>. Otázky jsou podle věku, na odpověď je víc času a za chybu se nic nestrhává. Nejmenším moderátor čte i odpovědi. Hra nejde zveřejnit a některá kola se nehrají.</dd></div>
          <div><dt>Nastavení kol</dt><dd>Kdo hru řídí, může v lobby změnit počet kol i otázek a některá kola vypnout.</dd></div>
          <div><dt>Pozdní příchod</dt><dd>Přidat se dá i do rozehrané hry. Začneš se stejně body jako poslední hráč.</dd></div>
          <div><dt>Veřejná hra</dt><dd>Když ji v lobby zapneš, objeví se na hlavní stránce a přidat se může kdokoli.</dd></div>
          <div><dt>Přeskočit a pauza</dt><dd>Kdo hru řídí, může řeč moderátora přeskočit nebo hru zastavit.</dd></div>
        </dl>
      </Part>

      <Part id="kola" title="Všechna kola">
        <p>Klepni na kolo a uvidíš, co máš dělat a za co jsou body.</p>
        <div className="grounds">{ROUNDS.map((r) => { const x = RULES[r.id]; return (
          <details key={r.id} id={r.id}><summary><b>{r.name}</b><span>{x.short}</span></summary><div>
            <ol>{x.how.map((h) => <li key={h}>{h}</li>)}</ol>
            <table><tbody>{x.points.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
            <p className="tip"><b>Tip:</b> {x.tip}</p>
          </div></details>); })}</div>
      </Part>

      <Part id="potize" title="Když něco nejde">
        <dl className="gfacts">
          <div><dt>Není slyšet zvuk</dt><dd>Zkontroluj hlasitost a tichý režim, pak klepni kamkoli do stránky. Na mobilu ještě ikonu reproduktoru nahoře.</dd></div>
          <div><dt>Hra se na televizi trhá</dt><dd>Spusť ji na notebooku a připoj ho k televizi přes HDMI. Pomůže i vypnout v nabídce <b>Zvuk a hlas</b> pohyb světel.</dd></div>
          <div><dt>Hra se na mobilu trhá</dt><dd>V lobby vypni <b>Studio v mobilu</b>. Kdo hru vede, najde ho pod <b>Zvuk a obraz</b>.</dd></div>
          <div><dt>Vypadl jsem ze hry</dt><dd>Na hlavní stránce zadej číslo místnosti. Je celou hru vidět nahoře na televizi i na mobilech ostatních. Na stejném mobilu ti místo i body zůstanou.</dd></div>
          <div><dt>Zavřela se televize</dt><dd>Otevři na ní znovu hlavní stránku a dej <b>Pokračovat ve hře</b>. Funguje to dvě hodiny.</dd></div>
          <div><dt>Otázka má chybu</dt><dd>Po vyhodnocení klepni na praporek nahoře a vyber, co je špatně.</dd></div>
        </dl>
      </Part>

      <Part id="zdroje" title="Zdroje a licence">
        <p className="credits">Vlajky: flag-icons (MIT). Obrysy států: Natural Earth. Kreslené obrázky: Microsoft Fluent Emoji (MIT). Nástroje: VSCO 2 CE (CC0). Hudba: HoliznaCC0 (CC0). Smích publika: upraveno z nahrávek autora <a href="https://freesound.org/people/Corsica_S/">Corsica_S</a> z Freesound.org (<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>). Data o městech: <a href="https://www.geonames.org/">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Data o státech: <a href="https://github.com/mledoze/countries">world-countries</a> (<a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>), názvy Unicode CLDR.</p>
      </Part>
      <a className="btn gold" href="/">Jdu hrát</a>
    </div></div>
  );
}
