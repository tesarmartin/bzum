"""Obtížnost ukázek podle věku: stejná vlajka je pro dospělé lehká a pro děti těžká. Volá se ze sloz.py."""
S = lambda s: set(s.split('|'))
FLAG9 = {1: S('Česko|Slovensko|Německo|Itálie'), 3: S('Švédsko|Kanada')}
FLAG13 = {1: S('Česko|Slovensko|Německo|Polsko|Rakousko|Itálie|Francie|Velká Británie|Spojené státy|Japonsko|Kanada')}
MAP13 = {1: S('Česko|Slovensko|Itálie|Velká Británie'), 2: S('Německo|Rakousko|Francie|Španělsko|Norsko|Švédsko|Řecko|Austrálie|Chorvatsko')}
SHADOW9 = S('Labuť|Kachna|Plameňák|Papoušek|Delfín|Velryba|Mravenec|Velbloud|Nosorožec|Hroch|Koza|Jelen|Myš|Mamut|Plachetnice|Sanitka|Budík|Housle|Trubka|Hruška|Citron|Brokolice|Rajče|Kukuřice|Česnek|Cibule|Klokan|Chobotnice|Krab|Netopýr|Ovce')
def ages(x):
    """Obtížnost pro 13 a 9, dospělí mají `lv`."""
    a, c, lv = x['a'], x['cat'], x['lv']
    if c == 'Vlajky': return {'13': 1 if a in FLAG13[1] else 2 if lv == 1 else 3, '9': 1 if a in FLAG9[1] else 3 if a in FLAG9[3] else 2}
    if c == 'Mapy': return {'13': 1 if a in MAP13[1] else 2 if a in MAP13[2] else 3, '9': 3}
    if c == 'Stíny': return {'13': lv, '9': min(3, lv + 1) if lv > 1 else 2 if a in SHADOW9 else 1}
    if c == 'Nástroje': return {'13': 3 if lv == 3 or a in ('Violoncello', 'Tympány', 'Varhany') else lv, '9': 1 if a in ('Klavír', 'Housle', 'Malý buben') else 2}
    if c == 'Melodie': return {'13': 1 if 9 in x['ages'] else 3 if a in ('Óda na radost', 'Vltava') else 2, '9': 2 if a in ('Tichá noc', 'Bratře Kubo') else 1}
    return {}
