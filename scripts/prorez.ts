// Prořezání banky: téma, kde se točí pár vět dokola, se smaže, nebo se z něj vybere jen to nejznámější a přidá se jinam.
// Spouští ho otazky.ts před zápisem. Hotové bance neuškodí, podruhé už nic nenajde.
import { hash } from '../src/game/hash.ts';

type Q = [number, number, string, ...string[]];
interface Bank { topics: { id: string; name: string; n: number }[]; q: Q[]; guesses: any[][]; claims: any[][]; orders: unknown[]; series: { t: number; q: string }[] }

const set = (s: string) => new Set(s.split('|'));
const MESTA = set('Praha|Brno|Ostrava|Plzeň|Liberec|Olomouc|České Budějovice|Hradec Králové|Pardubice|Zlín|Ústí nad Labem|Karlovy Vary|Jihlava|Havířov|Kladno|Most|Opava|Frýdek-Místek|Karviná|Teplice|Děčín|Chomutov|Prostějov|Přerov|Jablonec nad Nisou|Mladá Boleslav|Česká Lípa|Třebíč|Třinec|Tábor|Znojmo|Příbram|Cheb|Kolín|Trutnov|Písek|Kroměříž|Vsetín|Šumperk|Uherské Hradiště|Břeclav|Hodonín|Český Těšín|Litoměřice|Havlíčkův Brod|Nový Jičín|Chrudim|Krnov|Sokolov|Strakonice|Valašské Meziříčí|Klatovy|Kopřivnice|Jindřichův Hradec|Kutná Hora|Žďár nad Sázavou|Vyškov|Blansko|Náchod|Mělník|Svitavy|Beroun|Kralupy nad Vltavou|Rokycany|Prachatice|Pelhřimov|Benešov|Jičín|Louny|Domažlice|Český Krumlov|Mikulov|Telč|Mariánské Lázně|Františkovy Lázně|Vrchlabí|Turnov|Rakovník|Nymburk|Poděbrady|Litomyšl|Moravské Budějovice|Humpolec|Nové Město na Moravě|Slavkov u Brna|Jeseník|Bruntál|Třeboň|Vimperk|Sušice|Hranice|Rožnov pod Radhoštěm|Luhačovice|Dačice|Polička|Štramberk|Kadaň|Žatec|Aš|Frýdlant|Rumburk|Varnsdorf|Tachov');
const STATY = set('Česko|Slovensko|Polsko|Německo|Rakousko|Maďarsko|Slovinsko|Chorvatsko|Itálie|Švýcarsko|Francie|Španělsko|Portugalsko|Belgie|Nizozemsko|Lucembursko|Dánsko|Norsko|Švédsko|Finsko|Estonsko|Lotyšsko|Litva|Bělorusko|Ukrajina|Rusko|Rumunsko|Bulharsko|Řecko|Turecko|Srbsko|Bosna a Hercegovina|Černá Hora|Albánie|Severní Makedonie|Moldavsko|Velká Británie|Irsko|Monako|Andorra|Lichtenštejnsko|San Marino|Vatikán|Spojené státy|Kanada|Mexiko|Brazílie|Argentina|Chile|Peru|Kolumbie|Čína|Indie|Mongolsko|Kazachstán|Írán|Irák|Izrael|Egypt|Saúdská Arábie|Afghánistán|Pákistán|Nepál|Thajsko|Vietnam|Severní Korea|Jižní Korea|Maroko|Alžírsko|Tunisko|Libye|Keňa|Tanzanie|Jihoafrická republika|Gruzie|Sýrie');

/** Vezme nejvýš `n` otázek; každé město či stát jen jednou, dokud to jde. */
function best(rows: Q[], n: number, key: (r: Q) => string): Q[] {
  const seen = new Map<string, number>();
  return [...rows].sort((a, b) => (hash(a[2] + a[3]) < hash(b[2] + b[3]) ? -1 : 1)).map((r) => { const k = key(r), c = seen.get(k) ?? 0; seen.set(k, c + 1); return [c, r] as const; }).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
}
const after = (q: string, s: string) => q.split(s)[1]?.replace('?', '').trim() ?? '';

export function prune(d: Bank): Bank {
  const at = (id: string) => d.topics.findIndex((t) => t.id === id);
  const of = (id: string) => d.q.filter((r) => r[0] === at(id));
  const keep = new Map<Q, number>();
  const gone = new Map<string, string | null>([['domeny', null], ['rozloha', 'staty'], ['mapa-ceska', 'ceska-mesta'], ['sousede', 'staty'], ['rimske', 'pocitani']].filter(([id]) => at(id!) >= 0) as [string, string | null][]);
  const add = (rows: Q[], to: string) => rows.forEach((r) => keep.set(r, at(to)));

  const known = of('mapa-ceska').filter((r) => MESTA.has(String(r[3])) && r.slice(3).filter((x) => MESTA.has(String(x))).length >= 3);
  for (const [w, n] of [['nejseverněji', 18], ['nejjižněji', 18], ['nejvýchodněji', 18], ['nejzápadněji', 18], ['nejvíc obyvatel', 15], ['nejméně obyvatel', 13]] as const) add(best(known.filter((r) => r[2].includes(w)), n, (r) => String(r[3])), 'ceska-mesta');
  add(best(of('mapa-ceska').filter((r) => r[2].includes('nejblíž') && MESTA.has(after(r[2], 'k městu ')) && r.slice(3).filter((x) => MESTA.has(String(x))).length >= 3 && MESTA.has(String(r[3]))), 50, (r) => after(r[2], 'k městu ')), 'ceska-mesta');

  const near = of('sousede').filter((r) => STATY.has(after(r[2], r[2].startsWith('Kolik') ? 'má stát ' : 'sousedí ')));
  add(best(near.filter((r) => r[2].startsWith('Se kterým') && STATY.has(String(r[3]))), 60, (r) => after(r[2], 'sousedí ')), 'staty');
  add(best(near.filter((r) => r[2].startsWith('Kolik')), 40, (r) => r[2]), 'staty');

  const roman = of('rimske'), seen = new Set<number>();
  for (const start of ['Které číslo', 'Jak se římsky']) { const b = best(roman.filter((r) => r[2].startsWith(start) && !seen.has(r[1])), 20, (r) => String(r[3])); b.forEach((r) => seen.add(r[1])); add(b, 'pocitani'); }

  // Dvakrát stejná otázka i odpověď: zůstane ta poslední, ručně psaná.
  const last = new Map(d.q.map((r) => [r[2] + r[3], r]));
  const topics = d.topics.filter((t) => !gone.has(t.id)), to = (i: number) => { const id = d.topics[i]!.id; return topics.findIndex((t) => t.id === (gone.has(id) ? gone.get(id) : id)); };
  const q = d.q.filter((r) => (!gone.has(d.topics[r[0]]!.id) || keep.has(r)) && last.get(r[2] + r[3]) === r).map((r) => [to(r[0]), ...r.slice(1)] as unknown as Q).sort((a, b) => a[0] - b[0]);
  const move = (rows: any[][]) => rows.filter((r) => typeof r[0] !== 'number' || to(r[0]) >= 0).map((r) => (typeof r[0] === 'number' ? [to(r[0]), ...r.slice(1)] : r));
  const claims = d.claims.filter((c) => typeof c[0] !== 'number' || d.topics[c[0]]!.id !== 'sousede' || (() => { const [a, b] = String(c[3]).replace(/\.$/, '').split(' sousedí se státem '); return STATY.has(a!) && STATY.has(b!); })());
  return { topics: topics.map((t, i) => ({ ...t, n: q.filter((r) => r[0] === i).length })), q, guesses: move(d.guesses), claims: move(claims), orders: d.orders, series: d.series.map((s) => ({ ...s, t: to(s.t) })) };
}
