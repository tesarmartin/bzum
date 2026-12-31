# Odhad obtížnosti (1 lehká, 2 střední, 3 těžká) pro každou otázku v public/otazky.json; osmý údaj v řádku.
# V každém tématu vyjde 40 % lehkých, 40 % středních a 20 % těžkých. Odhad se skládá z toho, jak běžná jsou slova
# v otázce a odpovědi (balíček wordfreq), jak brzy je fakt v tabulce (známé věci jsou nahoře) a na co se otázka ptá.
# Spuštění: pip install wordfreq; python3 scripts/obtiznost.py        Ruční úpravy: scripts/obtiznost-rucne.json
import json, re, os
from collections import defaultdict, Counter
from wordfreq import zipf_frequency as zf
P='public/otazky.json'; d=json.load(open(P)); ids=[t['id'] for t in d['topics']]
hand=json.load(open('scripts/obtiznost-rucne.json')) if os.path.exists('scripts/obtiznost-rucne.json') else {}
LANG={'anglictina':'en','nemcina':'de','spanelstina-italstina':None,'slovencina':'sk'}
word=lambda s:[w for w in re.findall(r'[^\W\d_]+',str(s)) if len(w)>1]
STOP={'der','die','das','to','the','sa','of','and','na','ve','v','do','pro','il','la','el','les'}
def freq(ws,l='cs'):
    f=sorted(zf(w,l) for w in ws if w.lower() not in STOP)
    return sum(f[:2])/len(f[:2]) if f else 3.5
YEAR=re.compile(r'^(Ve kterém roce|Do kterého roku|V jakém období|Ve kterém z těchto let)')
def kind(t,q):
    """Přirážka podle typu otázky: letopočty a drobnosti jsou těžší, výběr z nabídky lehčí."""
    if t=='pocitani' or t=='jednotky': return 0
    if YEAR.search(q): return .34
    if re.search(r'okres',q): return .3
    if q.startswith('Kolik sousedních'): return .34
    if re.search(r'protonové číslo',q): return .3
    if re.search(r'\bnej|jako (první|poslední)',q): return .16
    if q.startswith(('Kdo z nich pochází','Která z těchto postav','Které z těchto zvířat','Kdo z nich se')): return -.08
    if q.startswith(('Jak se anglicky','Jak se německy','Jak se španělsky','Jak se italsky','Jak se slovensky','Které cizí slovo')): return .06
    if q.startswith(('Kterému státu patří','Které rčení znamená','Jak začíná')): return .06
    if q.startswith(('Co se stalo v','Co se v českých')): return .2
    return 0
def sums(q):
    n=[float(x.replace(' ','').replace(',','.')) for x in re.findall(r'\d+(?:,\d+)?',q)]
    s=sum(len(str(int(x)).rstrip('0') or '1') for x in n)+.12*sum(len(str(int(x))) for x in n)
    if 'procent' in q: s+=0 if n and n[0] in (10,50,25) else 1.6
    if 'krát' in q: s+=.6 + (.6 if n and max(n)>12 else 0)
    if 'minus' in q or 'děleno' in q: s+=.4
    if 'římsk' in q: s=1.6+.35*len(re.findall(r'[IVXLCDM]',re.sub(r'\b(Jak|Které)\b','',q)))+.8*sum(len(str(int(x)))>2 for x in n)
    if 'den bude' in q: s+=1.2
    if re.search(r'odmocnin|na druhou',q): s+=1.2
    return s
ZN=[x.strip() for l in open('scripts/obtiznost-znam.txt') if l[0]!='#' for x in l.strip().split(';') if x.strip()]
TE=[l.strip() for l in open('scripts/obtiznost-tezke.txt') if l[0]!='#' and l.strip()]
KN=re.compile(r'(?<!\w)(?:'+'|'.join(re.escape(x)+(r'(?!\w)' if len(x)<5 else '') for x in ZN)+')')
SLOVA={'anglictina','nemcina','slovencina','cizi-slova','spanelstina-italstina','prislovi','pravopis','pocitani','jednotky'}
def known(T,r):
    if T in SLOVA: return 0
    if any(r[2].startswith(x) for x in TE): return .6
    a,b=bool(KN.search(r[2])),bool(KN.search(str(r[3])))
    if YEAR.search(r[2]): return -.12 if a else 0          # i u známé věci je rok těžší
    return -.42 if a and b else -.28 if a or b else 0
rank=lambda v:{k:i/max(1,len(v)-1) for i,(k,_) in enumerate(sorted(v.items(),key=lambda x:x[1]))}
by=defaultdict(list)
for i,r in enumerate(d['q']): by[r[0]].append(i)
for t,ix in by.items():
    T=ids[t]; rows=[d['q'][i][:7] for i in ix]
    cnt=Counter(w for r in rows for w in set(word(r[2]))); lim=max(3,len(rows)*.05)
    if T in ('pocitani',): score={i:sums(r[2]) for i,r in zip(ix,rows)}
    else:
        F={}
        for i,r in zip(ix,rows):
            sub=[w for w in word(r[2]) if cnt[w]<=lim]; ans=word(r[3])
            if T in LANG:
                m=re.search(r'„(.*?)“',r[2]); cz=r[2].startswith('Co znamená'); foreign=word(r[3] if not cz else m[1]); home=word(m[1] if not cz else r[3])
                l=LANG[T] or ('es' if 'španěl' in r[2] else 'it')
                F[i]=-(.6*freq(foreign,l)+.4*freq(home))
            else: F[i]=-(.55*freq(sub or ans)+.45*freq(ans or sub))
        fr=rank(F); g=sorted({r[1] for r in rows}); pos={x:k/max(1,len(g)-1) for k,x in enumerate(g)}
        w=.3 if T in LANG or T in('cizi-slova',) else .55
        score={i:w*pos[r[1]]+(1-w)*fr[i]+kind(T,r[2])+known(T,r) for i,r in zip(ix,rows)}
    order=sorted(ix,key=lambda i:score[i]); n=len(order)
    for k,i in enumerate(order): d['q'][i]=d['q'][i][:7]+[1 if k<n*.4 else 2 if k<n*.8 else 3]
for i,r in enumerate(d['q']):
    k=f'{r[2]}|{r[3]}'   # u opakovaných zadání rozhoduje i správná odpověď
    if k in hand or r[2] in hand: d['q'][i]=r[:7]+[hand.get(k,hand.get(r[2]))]
D=lambda x: json.dumps(x,ensure_ascii=False,separators=(',',':'))
open(P,'w').write('{"topics":'+D(d['topics'])+',\n'+',\n'.join('"%s":[\n%s\n]'%(q,',\n'.join(D(r) for r in d[q])) for q in ('q','guesses','claims','orders','series'))+'}\n')
print(Counter(r[7] for r in d['q']))
