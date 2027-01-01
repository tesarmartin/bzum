"""Dětské banky: python3 scripts/deti.py → public/deti.json
Vlastní otázky jsou v scripts/deti/<věk>.txt, tvrzení a čísla vedle. Pro 10–13 let se přibírá, co z velké banky děti znají."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/deti'); from obtiznost import level
H = os.path.dirname(os.path.abspath(__file__)); P = H + '/../public/'
HRACI = json.load(open(H + '/deti/obtiznost-hraci.json'))  # obtížnost podle odpovědí skutečných hráčů
big = json.load(open(P + 'otazky.json')); names = [t['name'] for t in big['topics']]
EU = 'Česko|Slovensko|Polsko|Německo|Rakousko|Maďarsko|Itálie|Francie|Španělsko|Portugalsko|Řecko|Chorvatsko|Slovinsko|Velká Británie|Irsko|Norsko|Švédsko|Finsko|Dánsko|Island|Belgie|Nizozemsko|Švýcarsko|Rusko|Ukrajina|Turecko|Egypt|Čína|Japonsko|Indie|Spojené státy|Kanada|Mexiko|Brazílie|Argentina|Austrálie|Nový Zéland|Keňa|Maroko|Bulharsko|Rumunsko|Srbsko|Litva|Lotyšsko|Estonsko|Kuba|Peru|Thajsko|Vietnam|Izrael'
CAP = 'Praha|Bratislava|Varšava|Berlín|Vídeň|Budapešť|Řím|Paříž|Madrid|Lisabon|Atény|Záhřeb|Lublaň|Londýn|Dublin|Oslo|Stockholm|Helsinky|Kodaň|Reykjavík|Brusel|Amsterdam|Bern|Moskva|Kyjev|Ankara|Káhira|Peking|Tokio|Washington|Ottawa|Canberra|Dillí'
FILM = 'Hvězdné války|Pán prstenů|Harry Potter|Auta|Shrek|Doba ledová|Lví král|Piráti z Karibiku|Superman|Spider-Man|Sám doma|Čtyřlístek|Rychlé šípy|Ledové království|Hledá se Nemo|Alenka|Petr Pan|Robin Hood|Kniha džunglí|Avatar|Křemílek|Simpsonovi|Vinnetou'
def easy(q, a):  # počítání do velké násobilky, procenta z kulatých čísel, dny
    m = re.match(r'Kolik je (\d+) krát (\d+)\?', q)
    if m: return int(m[1]) <= 12 and int(m[2]) <= 12
    m = re.match(r'Kolik je (\d+) procent z (\d+)\?', q)
    return bool(m) and int(m[1]) in (10, 50) or bool(re.match(r'Dnes je .* za (10|15|20) dní', q)) or bool(re.match(r'Které číslo je římsky [IVX]{1,4}\?', q))
TAKE = {
    'Zvířata': lambda q, a: not re.search('Axolotl|Kuňka|Pralesnička|velryba grónská', q + a), 'Vesmír': lambda q, a: not re.search('Magion|Rosetta|Pulsar|Voyager|Cernan|astronomická|kosmonautiky', q + a),
    'Lidské tělo': lambda q, a: not re.search('obor|na starosti|krvink|Slezina|slezina|Atlas|atlas|Bércov|bérce|Nadledv|nadledv|Hlemýžď|hlemýžď|vřetenní|Vřetenní|krkavice', q + a),
    'Přísloví a rčení': lambda q, a: 'pivo' not in q + a, 'Počítání z hlavy': easy, 'Angličtina': lambda q, a: not re.search("Butcher|Klobása|butcher", q + a),
    'Pravopis a čeština': lambda q, a: a not in ('Tchyně', 'Shromáždění'), 'Filmové a knižní postavy': lambda q, a: bool(re.search(FILM, q + ' ' + a)) and not re.search('Lukáš|Wan|Rose', a),
    'Státy a světadíly': lambda q, a: bool(re.search(r'\b(' + EU + r')\b', q + ' ' + a)) and not re.search('Svatý|Tobago|Grenada', q), 'Hlavní města': lambda q, a: bool(re.search(r'\b(' + CAP + r')\b', q + ' ' + a)) and 'leží' not in q,
    'Jednotky a převody': lambda q, a: True,
}
# Přebrané téma se v dětské bance jmenuje jednodušeji nebo se připojí k vlastnímu.
JOIN = {'Vesmír': 'Vesmír', 'Hlavní města': 'Státy a města', 'Státy a světadíly': 'Státy a města', 'Počítání z hlavy': 'Počítání', 'Jednotky a převody': 'Počítání', 'Přísloví a rčení': 'Čeština a přísloví', 'Pravopis a čeština': 'Čeština a přísloví', 'Filmové a knižní postavy': 'Knihy a filmy'}
def build(age, borrow):
    topics, q, seen, groups = [], [], set(), {}
    def topic(n):
        if n not in topics: topics.append(n)
        return topics.index(n)
    def add(t, g, row, lv):
        if row[0] + row[1] in seen: return
        seen.add(row[0] + row[1])
        if len(set(map(str.lower, row[1:]))) != 4 or not row[0].endswith('?'): sys.exit(f'chyba: {row}')
        q.append([t, g, *row, HRACI.get(f'{age}|{row[0]}|{row[1]}', max(lv, level(age, topics[t], row[0], row[1])))])
    t, g = None, age * 100000
    for line in open(f'{H}/deti/{age}.txt'):
        line = line.strip()
        if line.startswith('## '): t = topic(line[3:]); continue
        if not line: continue
        lv = 2 if line.startswith('*') else 1; row = line.lstrip('*').split('|')
        if len(row) != 5: sys.exit(f'chyba: {line}')
        g += 1; add(t, g, row, lv)
    if borrow:
        for r in big['q']:
            n = names[r[0]]
            if re.search('Hannibal|Lecter|jehňátek|Perníkový|Hra o trůny|Vetřelec|Scully|Akta X|Walter White|Lannister|Bukaterov|Skružný', ' '.join(map(str, r[2:7]))): continue
            if n in TAKE and r[7] == 1 and TAKE[n](r[2], str(r[3])): t = topic(JOIN.get(n, n)); groups[r[1]] = t; add(t, r[1], [str(x) for x in r[2:7]], 1)
    claims = []
    for i, line in enumerate(open(f'{H}/deti/{age}-tvrzeni.txt')):
        if line.strip(): yes, text, fix = line.strip().split('|'); claims.append(['Pravda, nebo lež', age * 100000 + 50000 + i, int(yes), text, fix or text, 1])
    if borrow: claims += [[groups[c[1]], *c[1:5]] for c in big['claims'] if c[1] in groups and names[c[0]] in ('Zvířata', 'Vesmír', 'Státy a světadíly', 'Hlavní města', 'Angličtina') and len(c) < 6]
    guesses = [[('Čísla', 'Roky')[u == 'rok'], a, int(v), u] for a, v, u in (l.strip().split('|') for l in open(f'{H}/deti/{age}-cisla.txt') if l.strip())]
    n = [sum(r[0] == i for r in q) for i in range(len(topics))]
    print(age, len(q), 'otázek,', len(claims), 'tvrzení,', len(guesses), 'čísel:', ', '.join(f'{a} {b}' for a, b in zip(topics, n)))
    return {'kid': True, 'topics': [{'id': f'd{age}-{i}', 'name': x} for i, x in enumerate(topics)], 'q': q, 'guesses': guesses, 'claims': claims, 'orders': [], 'series': []}
out = {str(a): build(a, a > 9) for a in (13, 9) if len(sys.argv) < 2 or str(a) in sys.argv}
json.dump(out, open(P + 'deti.json', 'w'), ensure_ascii=False, separators=(',', ':'))
