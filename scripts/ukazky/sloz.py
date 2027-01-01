"""Složí public/ukazky.json z obrazky.json, zvuky.json a vlastni.json. python3 scripts/ukazky/sloz.py
vlastni.json: [{"q": otázka, "a": správně, "w": [tři špatně], "f": soubor v public/ukazky, "k": "o" obrázek nebo "z" zvuk, "cat": téma, "lv": 1–3 pro dospělé, "lvs": {"13": 1–3, "9": 1–3}, "ages": [0, 13, 9]}]"""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from obtiznost import ages as levels
H = os.path.dirname(os.path.abspath(__file__)); P = H + '/../../public/'; R = random.Random(7)
load = lambda n: json.load(open(f'{H}/{n}')) if os.path.exists(f'{H}/{n}') else []
pics, snds, out = load('obrazky.json'), load('zvuky.json'), load('vlastni.json')
SAME = [{'Nizozemsko', 'Chorvatsko'}, {'Rusko', 'Slovinsko', 'Slovensko', 'Srbsko'}, {'Austrálie', 'Nový Zéland', 'Velká Británie'}, {'Norsko', 'Island', 'Dánsko'}, {'Rumunsko', 'Kolumbie', 'Ekvádor', 'Venezuela'}, {'Polsko', 'Česko'}, {'Irsko', 'Itálie'}, {'Senegal', 'Ghana'}, {'Tunisko', 'Turecko'}, {'Jihoafrická republika', 'Keňa'}, {'Maďarsko', 'Itálie', 'Bulharsko'}, {'Rakousko', 'Lotyšsko'}, {'Belgie', 'Německo'}, {'Spojené státy', 'Malajsie'}, {'Francie', 'Nizozemsko'}]
def wrong(x, pool, n=3, bad=()):
    c = [y for y in pool if y['a'] != x['a'] and y['a'] not in bad]; R.shuffle(c); c.sort(key=lambda y: abs(y['lv'] - x['lv'])); return [y['a'] for y in c[:n]]
for typ, q, cat in (('vlajka', 'Kterému státu patří tahle vlajka?', 'Vlajky'), ('obrys', 'Který stát má tenhle tvar?', 'Mapy')):
    L = [p for p in pics if p['typ'] == typ and not (typ == 'obrys' and p['a'] in ('Maroko', 'Somálsko', 'Izrael', 'Kypr'))]
    for x in L:
        bad = set().union(*[s for s in SAME if x['a'] in s]) if typ == 'vlajka' else set(); pool = [y for y in L if y['part'] == x['part']]
        w = wrong(x, pool, 3, bad); w += wrong(x, [y for y in L if y['a'] not in w], 3 - len(w), bad)
        ages = [0] + ([13] if x['lv'] <= (2 if typ == 'vlajka' else 1) else []) + ([9] if typ == 'vlajka' and x['a'] in ('Česko', 'Slovensko', 'Německo', 'Itálie', 'Francie', 'Velká Británie', 'Spojené státy', 'Japonsko', 'Kanada', 'Rakousko', 'Polsko', 'Švédsko') else [])
        if 9 in ages: w = R.sample([a for a in ('Slovensko', 'Německo', 'Itálie', 'Francie', 'Spojené státy', 'Japonsko', 'Česko', 'Švédsko', 'Brazílie', 'Austrálie') if a != x['a'] and a not in bad], 3)
        out.append({'q': q, 'a': x['a'], 'w': w, 'f': x['f'], 'k': 'o', 'cat': cat, 'lv': x['lv'], 'ages': ages})
K = [p for p in pics if p['typ'] == 'kresba' and p['a'] != 'Žába']; ANIMAL = 'zmvphd'
for x in K:
    pool = [y for y in K if y['part'] == x['part']]; w = wrong(x, pool); w += wrong(x, [y for y in K if y['a'] not in w and (y['part'] in ANIMAL) == (x['part'] in ANIMAL)], 3 - len(w))
    if x['a'] in ('Kachna', 'Labuť', 'Husa'): w = [a for a in ('Kohout', 'Orel', 'Páv', 'Tučňák')][:3]
    out.append({'q': 'Čí je to stín?' if x['part'] in ANIMAL else 'Co se schovává ve stínu?', 'a': x['a'], 'w': w, 'f': x['f'], 'k': 'o', 'fx': 'stin', 'cat': 'Stíny', 'lv': x['lv'], 'ages': [13] + ([9] if x['lv'] < 3 else [])})
FAR = {'Klavír': 'Housle Trubka Xylofon', 'Housle': 'Klavír Trubka Flétna', 'Trubka': 'Housle Klavír Harfa', 'Flétna': 'Klavír Housle Tuba', 'Varhany': 'Klavír Harfa Kytara', 'Harfa': 'Housle Varhany Trubka', 'Zvonkohra': 'Klavír Harfa Housle', 'Xylofon': 'Housle Trubka Varhany', 'Violoncello': 'Flétna Trubka Xylofon', 'Tuba': 'Flétna Housle Harfa', 'Klarinet': 'Klavír Tuba Violoncello', 'Kontrabas': 'Trubka Flétna Klarinet', 'Malý buben': 'Triangl|Tympány|Xylofon', 'Tympány': 'Malý buben|Triangl|Zvonkohra', 'Triangl': 'Malý buben|Xylofon|Tympány'}
for x in snds:
    if x['typ'] == 'nastroj':
        w = FAR[x['a']].split('|') if '|' in FAR[x['a']] else FAR[x['a']].split(); out.append({'q': 'Který nástroj slyšíš?', 'a': x['a'], 'w': w, 'f': x['f'], 'k': 'z', 'cat': 'Nástroje', 'lv': x['lv'], 'ages': [0, 13] + ([9] if x['lv'] == 1 else [])})
    else:
        kid = x['age'] == 9; pool = [y for y in snds if y['typ'] == 'melodie' and (y['age'] == 9) == kid]
        out.append({'q': 'Kterou písničku slyšíš?' if kid else 'Kterou slavnou skladbu slyšíš?', 'a': x['a'], 'w': wrong(x, pool), 'f': x['f'], 'k': 'z', 'cat': 'Melodie', 'lv': x['lv'], 'ages': [0] + ([13] if x['age'] >= 9 else []) + ([9] if kid else [])})
for x in out:
    assert len({x['a'], *x['w']}) == 4, x; assert os.path.exists(P + 'ukazky/' + x['f']), x
for x in out:
    if 'lvs' not in x: x['lvs'] = {k: v for k, v in levels(x).items() if int(k) in x['ages']}
# Ruční zařazení podle úspěšnosti hráčů (jen pro dospělé), klíč „otázka|odpověď“.
hand = json.load(open(H + '/../obtiznost-rucne.json'))
kids = json.load(open(H + '/../deti/obtiznost-hraci.json'))
for x in out:
    x['lv'] = hand.get(f"{x['q']}|{x['a']}", x['lv'])
    for k in x['lvs']: x['lvs'][k] = kids.get(f"{k}|{x['q']}|{x['a']}", x['lvs'][k])
used = {x['f'] for x in out}
for f in os.listdir(P + 'ukazky'):
    if f not in used: print('nepoužité', f); os.remove(P + 'ukazky/' + f)
json.dump(out, open(P + 'ukazky.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), {a: sum(a in x['ages'] for x in out) for a in (0, 13, 9)})
