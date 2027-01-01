# Bzum! Kvízová show

Párty kvíz pro 1 až 12 lidí, chybějící soupeře zahraje počítač. Televize nebo notebook ukazuje studio s moderátorem, každý hráč má bzučák ve svém mobilu. Nic se neinstaluje, stačí prohlížeč.

## Nasazení na internet (zdarma, asi 10 minut)

Potřebuješ [Node.js](https://nodejs.org) (verze 22 nebo novější) a bezplatný účet na [Cloudflare](https://dash.cloudflare.com/sign-up). Kartu nechtějí.

1. Rozbal projekt, otevři v jeho složce příkazový řádek a spusť `npm install`.
2. Spusť `npx wrangler login`. Otevře se prohlížeč, potvrď přihlášení.
3. Spusť `npm run deploy`. Poprvé se zeptá na název tvé adresy.
4. Hotovo. Na konci vypíše adresu, třeba `https://bzum.tvujnazev.workers.dev`. Tu otevři na televizi.

Po každé úpravě stačí znovu `npm run deploy`. Vlastní doménu přidáš v Cloudflare: Workers & Pages → bzum → Settings → Domains & Routes.

## Jak se hraje

1. Na televizi klikni na **Založit hru na televizi**.
2. Hráči naskenují QR kód, nebo otevřou adresu a zadají čtyřmístné číslo.
3. Kdo se připojí první, má na mobilu i tlačítka **Spustit hru**, **Pauza** a **Přeskočit řeč**.

### Počítačoví soupeři

V lobby je na televizi i na mobilu prvního hráče tlačítko **Přidat počítačového soupeře**. Úrovně jde míchat: **Začátečník**, **Pohodář**, **Zkušený** a **Génius**. Stačí jeden člověk a jeden soupeř. O tématu hlasují jen lidé a soupeři nepoužívají žolíka. Když je plno a přijde další člověk, soupeř mu v lobby uvolní místo. Obtížnost se ladí v `src/game/bots.ts`.

### Hra bez televize

Na úvodní stránce zvol **Hrát hned** (proti počítači) nebo **Založit hru na dálku**. Mobil nebo počítač pak ukazuje otázky i ovladač zároveň a sám hru vede. Přidej počítačové soupeře, nebo pozvi další hráče číslem místnosti; ti uvidí a uslyší všechno u sebe. Na počítači je bzučák mezerník a odpovědi klávesy 1 až 4.

Když hráč, který hru založil, přepne na jinou aplikaci nebo zhasne displej, hra se všem pozastaví a po návratu pokračuje.

### Studio v mobilu

Kdo hraje bez televize nebo na dálku, má studio přímo v mobilu (`src/ui/PhoneStudio.tsx`). Je to stejná scéna jako na televizi a kouká se do ní kamerou: při řeči na moderátora, při odpovídání jen v úzkém pruhu nad tlačítky, pak na soupeře a u výsledku na hráče. Vypnout jde v lobby přepínačem **Studio v mobilu** (kdo hru vede, má ho pod **Zvuk a obraz**). Na slabém telefonu nebo při zapnutém šetření dat je na začátku vypnuté.

### Hra na dálku

Kdo není u televize, zapne si na mobilu **Hraju na dálku** (během hry tlačítkem nahoře). Uvidí otázky, správné odpovědi, hlášky moderátora i pořadí. Moderátor, zvuky i hudba hrají také v mobilu, vypíná je reproduktor nahoře. Připojí se adresou hry a číslem místnosti. Stránka televize musí být po celou hru někde otevřená a viditelná, třeba na notebooku: běží v ní celá hra.

Když se televize omylem zavře, otevři adresu znovu a zvol **Pokračovat ve hře**. Rozehrané kolo začne od začátku, body z předchozích kol zůstanou. Mobily se po výpadku připojí samy.

### Nejvíc hráčů

V lobby jde nastavit, kolik hráčů se do hry nejvýš vejde (2 až 12, i s počítačovými soupeři). Volba se pamatuje v zařízení, které hru vede. Kdo už ve studiu je, toho snížení nevyhodí; počítačoví soupeři místo uvolní.

### Veřejná hra

Kdo hru řídí, může v lobby zapnout **Veřejná hra** (na televizi i na mobilu, výchozí je vypnuto). Hra se pak ukáže na úvodní stránce s jeho přezdívkou a počtem hráčů a přidat se může kdokoli, i když už se hraje. Host ze zveřejněné hry ji nikdy neřídí. Odebrat ho jde v lobby pod **Hráči**, během hry v pauze na mobilu nebo na televizi nahoře pod **Hráči**, a ze stejného zařízení se už nevrátí. Úvodní stránka také ukazuje, kolik her právě běží. Počítají se jen rozehrané hry, ve kterých je připojený aspoň jeden člověk; ukázka a čekání v lobby ne.

## Hlas moderátora

Hra si vybere první možnost, která funguje. Titulky běží vždy.

| Pořadí | Zdroj | Jak zní | Co je potřeba |
|---|---|---|---|
| 1 | Studiový AI hlas (Azure nebo ElevenLabs) | jako živý člověk | klíč na serveru |
| 2 | Hlas prohlížeče na televizi | v Microsoft Edge přirozeně, jinde spíš jako robot | nic |
| 3 | Hlas z mobilu prvního hráče, který česky umí | podle telefonu | nic |

**Zdarma a hned:** otevři hru na notebooku v Microsoft Edge, který mívá přirozený český hlas Antonín.

### Studiový hlas přes Azure (doporučeno)

Nejdřív hru nasaď (`npm run deploy`), klíč se ukládá k nasazenému serveru.

1. Přihlas se na https://portal.azure.com. Nový účet chce ověření platební kartou.
2. Nahoře do hledání napiš **Speech service**, otevři ji a dej **Create**.
3. Vyplň: *Resource group* nová (třeba `bzum`), *Region* **Sweden Central** (West Europe nové zákazníky nemusí přijmout), *Name* cokoli, *Pricing tier* podle tabulky níž. Pak **Review + create** a **Create**.
4. Klepni na **Go to resource** a vlevo na **Keys and Endpoint**. Zkopíruj **KEY 1**.
5. Ve složce projektu spusť `npx wrangler secret put AZURE_SPEECH_KEY`, vlož klíč a potvrď Enterem. Při vkládání se nic nezobrazuje.
6. Na televizi obnov stránku, otevři **Zvuk a hlas** a v části **Kdo moderuje** si hlasy poslechni a vyber.

| Tarif | Hlasy | Cena |
|---|---|---|
| Free F0 | Antonín, Vlasta | 500 000 znaků měsíčně zdarma, pak se hlas do konce měsíce vypne |
| Standard S0 | i Grant a Harper, nejpřirozenější | Grant asi 22 dolarů za milion znaků, Antonín asi 15 |

Jedna hra má zhruba 8 až 10 tisíc znaků, s Grantem tedy vyjde asi na 5 Kč. Opakované věty se berou z paměti a nic nestojí. Grant je zatím ve verzi preview. Zda jde i v tarifu F0, Microsoft výslovně neuvádí; když nejde, hra sama použije Antonína.

Jinou oblast než Sweden Central zapiš do `AZURE_SPEECH_REGION` ve `wrangler.jsonc` (třeba `francecentral`) a znovu nasaď. Klíč platí jen pro svou oblast.

Hlas mlčí nebo mluví prohlížeč? Zkontroluj, že oblast sedí s klíčem, že je klíč vložený celý (`npx wrangler secret list` ho musí vypsat jménem) a případnou chybu ukáže `npx wrangler tail`.

### Namluvit všechno dopředu

Celá banka se dá nahrát jednou a pak už se platí jen za jména hráčů a nové věty. S Grantem to vyjde asi na 24 až 26 dolarů.

1. V Cloudflare otevři **bzum → Settings → Variables and Secrets** a přidej **Secret** `ADMIN_PASSWORD` s vlastním heslem (aspoň 8 znaků).
2. Otevři stránku `/statistiky` (viz níž), zadej heslo a dej záložku **Hlas**. Vyber hlas a pusť si ukázku.
3. **Namluvit vzorek** nahraje prvních 100 vět. Poslechni si je ve hře a dej **Pokračovat**.

Nahrává server, stránku můžeš zavřít. Za den nahraje nejvýš 25 000 vět, zbytek sám dokončí po půlnoci světového času. Jiný moderátor znamená nové nahrávání a novou platbu.

### Hlas s náladou přes Google Gemini

Český Grant od Microsoftu umí jen klidné styly. Hlasy Gemini dostanou ke každé větě pokyn, jakým tónem ji říct (napětí, radost, škodolibost), viz `src/game/tone.ts`.

**Živou hru to zatím neutáhne.** Google pouští zdarma asi 3 nahrávky za minutu a 10 za den, s kartou zhruba 10 za minutu a 100 za den. Hlas by se uprostřed hry změnil, proto se tyto hlasy nabízejí jen bez jiné hlasové služby, nebo s proměnnou `GEMINI_LIVE` = `1`.

1. Na https://aistudio.google.com/apikey vytvoř klíč.
2. V Cloudflare otevři **bzum → Settings → Variables and Secrets** a přidej **Secret** `GEMINI_API_KEY`.
3. Na televizi obnov stránku a ve **Zvuk a hlas → Kdo moderuje** si hlasy poslechni.

Placený tarif stojí 9 dolarů za milion zvukových tokenů, od 1. ledna 2027 18 dolarů. Hra s deseti minutami mluvení tak vyjde asi na 0,14, později 0,27 dolaru. V bezplatném tarifu Google texty používá ke zlepšování služeb.

### Studiový hlas přes ElevenLabs

    npx wrangler secret put ELEVENLABS_API_KEY

Samotný klíč slouží jen k ukázce: na `/statistiky` v záložce **Hlas** si správce poslechne hlasy z účtu vedle Granta a hráčů se to netýká. S proměnnou `ELEVENLABS_LIVE` = `1` je ve hře na výběr i hlas z `ELEVENLABS_VOICE_ID` (Karel), výchozí zůstává Grant. `ELEVENLABS_DAILY_CHARS` je jeho denní strop, po vyčerpání ho zastoupí Grant. Používá se model `eleven_v4`, kterému hra u výbuchů a výher dává pokyn k nadšení. Hlasy z veřejné knihovny přes API v bezplatném tarifu nefungují.

### Dobré vědět

Klíče zůstávají na serveru. Každá věta se nahraje jednou a uloží se na serveru i v prohlížeči televize. Otázky kola se stahují předem během úvodu. `TTS_DAILY_CHARS` omezuje, kolik nových znaků se smí za den nahrát; po vyčerpání převezme slovo hlas prohlížeče.

Schválně tu není OpenAI (hlasové modely končí 6. ledna 2027).

## Soukromé statistiky

Na adrese hry s `/statistiky` na konci (třeba `https://bzum.tvujnazev.workers.dev/statistiky`) je po zadání hesla `ADMIN_PASSWORD` přehled všech her: počet her a hráčů, body, úspěšnost každé otázky, tématu i kola, co lidé volili špatně, kde hru opouštějí, jak si nastavují počty otázek a výsledky jednotlivých her. Otázky jdou stáhnout do CSV pro Excel.

- V záložce **Hry** je nahoře seznam her, které se právě hrají, i nezveřejněných. **Sledovat** hru otevře jako divákovi, s obrazem i zvukem. Divák nic neovládá, správnou odpověď vidí až s ostatními a nezabírá místo hráče. Že se provozovatel může na hru podívat, stojí na úvodní stránce a na přihlašovací obrazovce (`src/ui/Watch.tsx`).
- Po konci hry se hráčům na mobilu ukáže **Jak se ti hra líbila?** (hvězdičky, co se povedlo, co zlepšit, nejlepší a nejslabší kolo, vzkaz). Výsledky jsou na stejné stránce v záložce **Ohlasy**. Otázky formuláře jsou v `src/ui/Feedback.tsx` a `src/game/stats.ts`.
- Hráči můžou po vyhodnocení otázky klepnout na **Nahlásit chybu v otázce**. Hlášení se ukážou v záložce **Ohlasy** (počet je vidět přímo na ní), tlačítko **Vyřízeno** je odklidí.
- Počítají se jen lidé. Demo a výsledky počítačových soupeřů se nezapisují.
- Hra hlásí výsledky po každém kole, takže jsou vidět i nedohrané hry.
- Různí hráči se počítají podle zařízení, jeho klíč se ukládá jen jako otisk. Přezdívky se po 90 dnech mažou; hráče na ukládání upozorňuje úvodní i přihlašovací obrazovka.

## Návod a podpora projektu

Podrobný návod je na adrese `/navod` (`src/ui/Guide.tsx`). Když změníš body nebo časy v `src/game/engine.ts`, uprav je i tam.

Upozornění na každou začatou hru zapneš v Cloudflare přidáním **Secretu** `UPOZORNENI_URL`. Na tu adresu přijde JSON s položkami `title`, `message`, `people`, `noTv` a `running`, bez přezdívek. Na stejnou adresu chodí při každé změně i průběžné počty s `typ: "stav"` (`online`, `hraci`, `hry`, `web`, `navstevy_dnes`, `hry_dnes`), nejvýš jednou za čtvrt minuty. Hodí se webhook z Home Assistanta.

Tlačítko **Podpoř tento projekt** s QR platbou se na úvodní stránce ukáže, až v Cloudflare přidáš **Secret** `PODPORA_UCET` (třeba `123456789/0100` nebo IBAN). Jméno, IČO a sídlo příjemce jsou ve `wrangler.jsonc` jako `PODPORA_JMENO`, `PODPORA_ICO` a `PODPORA_SIDLO`; kdo si hru nasazuje k sobě, dá tam svoje, nebo IČO a sídlo smaže a na stránce se pak mluví o daru. Číslo účtu nebo IČO s překlepem se pozná podle kontrolního součtu a tlačítko se neukáže. Smazáním účtu tlačítko zmizí.

## Nápady na otázky

Tlačítko **Mám nápad na otázku** na úvodní stránce posílá formulář na `/api/napad`. Nápady i přílohy (fotka, zvuk, video do 10 MB) jsou jen v Durable Objectu `Stats` a čte je provozovatel ve statistikách v části Ohlasy. Kontakt se smaže s nápadem, nejpozději po 90 dnech. Když je nastavená `UPOZORNENI_URL`, přijde na ni zpráva s `typ: "napad"` bez kontaktu.

## Obrázky a zvuky

Kolo **Poznáš to?** bere otázky z `public/ukazky.json`, soubory jsou v `public/ukazky`. Skládá je `python3 scripts/ukazky/sloz.py`; vlastní otázky se píší do `scripts/ukazky/vlastni.json` (popis je v hlavičce skriptu). Vlajky: flag-icons (MIT), obrysy států: Natural Earth (volné dílo), kreslená zvířata a věci: Microsoft Fluent Emoji (MIT), nástroje a melodie: vlastní nahrávky ze vzorků VSCO-2-CE (CC0).

## Dětská hra

V lobby je přepínač **Všichni / Děti**. Dětská hra má vlastní banku `public/deti.json`, delší časy (`SLOWER`), bez trestných bodů, s jinými hláškami (`KIDS` v `src/game/lines.ts`) a nejde zveřejnit. Vynechaná kola jsou v `SKIP` v `src/game/rounds.ts`. Otázky se píší do `scripts/deti/<věk>.txt` (řádek `otázka|správně|špatně|špatně|špatně`) a banku složí `python3 scripts/deti.py`.

## Kola a počty otázek

Hra má normálně 10 kol a víc jich nastavit nejde. **Rychlé prsty jsou vždy první a Finálový sprint vždy poslední**, mezi nimi se losuje ze zbylých čtrnácti. Co minule nevyšlo, má v další hře přednost. Zlodějna, Dortová bitva a Sabotáže se hrají až od tří hráčů (počítají se i soupeři od počítače) a Vsaď si přijde nejdřív jako páté kolo.

| Kolo | Výchozí počet | O co jde |
|---|---|---|
| Rychlé prsty (první) | 5 otázek, každá z jiného tématu, bez hlasování | rychlejší správná odpověď = víc bodů |
| Pravda, nebo lež | 6 otázek | je tvrzení pravdivé? |
| Souboj bzučáků | 5 otázek | kdo zabzučí první, odpovídá; možnosti se ukážou až 3 vteřiny po dočtení otázky |
| Horká brambora | 2 bomby | jde po řadě: správná odpověď ji předá dalšímu, špatná ji nechá v ruce |
| Vsaď si | 3 otázky | sázka jen podle tématu |
| Tipni číslo | 3 otázky | nejbližší odhad bere nejvíc, číslo jde i napsat |
| Sabotáže | 4 otázky | led, barva, zrcadlo, tma |
| Zlodějna | 4 otázky | nejrychlejší okrade soupeře |
| Seřaď to | 2 zadání | čtyři položky ve správném pořadí |
| Dortová bitva | nejvýš 6 otázek | po soupeřích běhá terč, nejrychlejší ho zastaví a hodí dort (na jediného soupeře letí rovnou); po dvou zásazích už neodpovídáš a přijdeš o prémii |
| Bod varu | bez omezení | správné odpovědi zvedají teplotu, hraje se, dokud někdo nedojde na osmý stupeň; bere 500 (jde jen zapnout a vypnout) |
| Hoď to na druhého | nejméně 6 otázek | jeden vybírá, kdo odpoví; když se splete, má body on |
| Postřeh | 4 otázky | možnosti naskakují po jedné, všechny proběhnou dvakrát, bzučí se na správnou |
| Odkrývačka | 4 otázky | odpovědi se odkrývají po písmenkách, první správné klepnutí bere 500 až 200 bodů |
| Finálový sprint (poslední) | bez omezení | body = náskok, hraje se, dokud někdo neproběhne cílem na 250. metru; po 15. otázce se za chybu necouvá |

Počet kol ve hře i počty otázek změníš tlačítkem **Nastavit kola** na televizi nebo na mobilu prvního hráče. Kolo s nulou se nelosuje. Televize si nastavení pamatuje. Trvalé výchozí hodnoty jsou v `src/game/rounds.ts`.

## Otázky

Banka je v `public/otazky.json`. Skládá ji příkaz `npm run otazky` ze dvou zdrojů:

- **tipy na číslo** v `src/data/guesses.json` a **zadání Seřaď to** v `src/data/questions.json` (část `orders`),
- otázky s vlastním zněním, třeba `fakta/zz-parta.txt`: jeden řádek = otázka, správná a tři špatné odpovědi,
- řádek `* 18 a;b;c` v tabulce omezí srovnávací otázky (nejstarší, nejtěžší) na 18 a jen na vyjmenované položky,
- **tvrzení** pro kolo Pravda, nebo lež: ručně psaná v `src/data/claims.json` (téma, 1 = pravda / 0 = lež, věta, správné znění) a k nim další z tabulek, řádky začínající `!`,
- **skloňování** v `fakta/tvary.md`: `{zeme:z}` v šabloně vloží „z Itálie“. Když tvar chybí, `npm run otazky` skončí chybou a vypíše který,
- **tabulky faktů** ve složce `fakta/`, například řádek `Pelíšky|Jan Hřebejk|1999`, ze kterého vznikne několik otázek,
- **ručně psané otázky** v `src/data/questions.json`; správná odpověď je tam vždy první.

Chybu opravíš v příslušném řádku a spustíš `npm run otazky`. Stejně přidáš fakta nebo celé téma, zápis je popsaný na začátku `scripts/otazky.ts`. Generátor hlídá, aby se správná odpověď neopakovala mezi špatnými, aby se neprozradila v otázce a aby se otázky nezdvojily.

Data o státech, městech a svátcích pocházejí z otevřených zdrojů: world-countries (ODbL), GeoNames (CC BY 4.0), Unicode CLDR, namedays-cs (MIT) a databáze obcí 33bcdd/souradnice-mest (stav k roku 2018). Počty obyvatel jsou přibližné. Když web zveřejníš, nech tuhle zmínku o zdrojích v projektu.

## Vyzkoušení doma

| Příkaz | Co udělá |
|---|---|
| `npm run local` | celá hra na `http://localhost:8787`; mobily ve stejné Wi-Fi použijí IP adresu počítače místo `localhost` |
| `npm run demo` | zabalí demo do složky `dist-demo` |
| `npm run otazky` | znovu sestaví banku otázek |
| `npm test` | odehraje desítky her ve zrychleném čase a zkontroluje pravidla, soupeře i hru na dálku |

QR kód obsahuje adresu, kterou má otevřenou televize. Při domácím zkoušení proto i na ní otevři IP adresu, ne `localhost`.

## Struktura projektu

    worker/index.ts        server: místnosti, přeposílání zpráv, hlas s mezipamětí
    worker/batch.ts        seznam vět pro namluvení dopředu
    worker/stats.ts        soukromé statistiky
    worker/board.ts        počet běžících her a veřejné hry
    src/ui/Statistics.tsx  stránka /statistiky
    src/game/engine.ts     pravidla a průběh celé show
    src/game/rounds.ts     seznam kol, losování programu a výchozí počty otázek
    src/game/views.ts      co smí vidět mobil
    src/game/lines.ts      hlášky moderátora
    src/game/names.ts      skloňování jmen
    src/game/bank.ts       výběr otázek bez opakování
    src/game/types.ts      datový model
    src/game/bots.ts       úrovně počítačových soupeřů
    src/net/link.ts        spojení přes internet a uvnitř dema
    src/net/bot.ts         počítačoví soupeři
    public/zvuky/          publikum (potlesk, jásot, smích); smích je skutečná nahrávka, viz LICENCE.md
    src/audio/             zvuky, hudba, hlas (far.ts = zvuk v mobilu na dálku)
    src/ui/                televize, studio, moderátor, mobil, demo, kostýmy
    src/data/questions.json  ručně psané otázky
    fakta/                 tabulky, ze kterých vznikají otázky
    scripts/otazky.ts      generátor banky
    scripts/prorez.ts      co se z banky vyřadí nebo sloučí, protože se to opakovalo
    public/otazky.json     hotová banka

## Jak to funguje

    mobil ──klepnutí──▶ místnost na Cloudflare ──▶ televize (pravidla, body, správné odpovědi)
    mobil ◀──co ukázat── místnost na Cloudflare ◀── televize

Hru řídí televize. Server zprávy jen přeposílá a mobil dostane pouze svou obrazovku, takže správnou odpověď nezná, dokud se neodhalí. Rychlost odpovědi měří mobil od chvíle, kdy se mu rozsvítí tlačítka, aby pomalejší připojení neznamenalo méně bodů.

### Datový model

- **GameState** (televize): `scene` (právě běžící obrazovka), `players`, `say` (hláška a nálada moderátora), `timer`, `paused`
- **Player**: `seat`, tajné `pid` mobilu, `name`, `avatar`, `buzz`, `score`, `pos` (metry ve finále), `joker`, `fxLeft` (zbylé sabotáže), `stats` (podklady pro ceny večera)
- **PhoneView** (mobil): `screen`, `me`, `timer`, `chief` (ovládá hru)
- **Server** ukládá klíč místnosti, nahrávky hlasu a statistiky. Místnost se zruší po třech hodinách, pokud u ní není televize. Jména hráčů se do nahrávek dostanou jen při zapnutém AI hlasu.

### Proč ne Vercel a Supabase

Supabase projekt na bezplatném tarifu po týdnu malé aktivity uspí a párty hra se hraje jednou za měsíc. Cloudflare neusíná a web, místnosti i hlas jsou tu jedno nasazení. Kdybys přesto chtěl přejít, vyměň `RemoteHost` a `remotePhone` v `src/net/link.ts`; zbytek hry o síti neví.

## Dobré vědět

- iPhone web nenechá vibrovat. Hra tam místo toho zatřese obrazem.
- Starší televize mají zastaralý prohlížeč. Když se hra nenačte, připoj notebook přes HDMI.
- Zvuk se spustí až po prvním kliknutí, takže hru zakládej přímo na televizi.

## Studio a postavy

Studio, moderátor i soutěžící jsou modely z Blenderu, vykreslené předem do obrázků ve složce `public/show`. Televize je jen posouvá, takže nic nepočítá. Na televizích se samy berou menší verze.

- Modely a pózy: `scripts/blender/kostymy.py`, `figury.py`, `pozy.py`. Studio: `studio.py`, barvy kol: `barvy.py`.
- Nové vykreslení (`pip install bpy scikit-image`, trvá i přes hodinu): `vse.py <snímky> 0,1,…,11`, `pohyb.py <pohyb> telo`, `hlava`, `ruka-…` a `radost-0` až `radost-11`, `rekvizity.py <rekvizity>`, `studio.py <vrstvy> quiz` a `panel`, nakonec `sbal.py <snímky> <rekvizity> <vrstvy> <pohyb>`.
- Moderátorka je druhá postava (`hostka` v `kostymy.py`). Objeví se sama, když moderuje ženský hlas (`her: true` u hlasu ve `worker/index.ts`). Vykreslí se stejně, jen s `KDO=hostka` před `pohyb.py` i `sbal.py` a do vlastní složky.
- Náhled scén bez hraní: `npx vite` a stránka `/scripts/nahled/index.html`, v konzoli `show(počet hráčů, scéna)`.

## Hudba

Podkres složil HoliznaCC0 (licence CC0, viz `public/hudba/LICENCE.md`). Hlasitost a další skladba jsou na televizi v **Zvuk a hlas**.
