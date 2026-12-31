// Kulisy studia. Obrázky jsou předem vykreslené v Blenderu (scripts/blender), televize je jen ukazuje, takže nic nepočítá.
import { memo, useEffect, useRef, useState } from 'react';
import type { Scene } from '../game/types.ts';

export type Light = 'main' | 'fast' | 'truth' | 'buzzer' | 'bomb' | 'bet' | 'guess' | 'sabotage' | 'steal' | 'order' | 'race' | 'gold' | 'pie' | 'boil' | 'dare' | 'snap' | 'slow';
export type View = 'quiz' | 'panel';
const BY_TITLE: Record<string, Light> = { 'Rychlé prsty': 'fast', 'Pravda, nebo lež': 'truth', 'Souboj bzučáků': 'buzzer', 'Horká brambora': 'bomb', 'Vsaď si': 'bet', 'Tipni číslo': 'guess', Sabotáže: 'sabotage', Zlodějna: 'steal', 'Seřaď to': 'order', 'Finálový sprint': 'race', 'Dortová bitva': 'pie', 'Bod varu': 'boil', 'Hoď to na druhého': 'dare', Postřeh: 'snap', Odkrývačka: 'slow', 'Poznáš to?': 'guess' };

export function lightFor(s: Scene): Light {
  if (s.k === 'intro') return BY_TITLE[s.title] ?? 'main';
  if (s.k === 'question' || s.k === 'hunt') return s.mode === 'look' ? 'guess' : s.mode;
  if (s.k === 'podium' || s.k === 'scores') return 'gold';
  if (s.k === 'lobby' || s.k === 'vote') return 'main';
  return s.k;
}
export const asset = (f: string) => `${import.meta.env.BASE_URL}show/${f}`;
const back = (view: View, light: Light) => asset(`studio/${view}-${light}.webp`);
const ready = new Set<string>();
/** Obrázek si stáhne a rozbalí dopředu, aby při střihu kamery nic nezaškubalo. */
export function preload(url: string): Promise<void> {
  if (ready.has(url)) return Promise.resolve();
  const i = new Image(); i.src = url;
  return (i.decode ? i.decode() : new Promise<void>((ok, no) => { i.onload = () => ok(); i.onerror = no; })).then(() => { ready.add(url); });
}

export const Studio = memo(function Studio({ view = 'panel', light = 'main', beams = false, party = false }: { view?: View; light?: Light; beams?: boolean; /** Hlediště jásá. */ party?: boolean }) {
  const want = back(view, light);
  const [shown, setShown] = useState<string[]>([want]);
  const last = useRef(want);
  last.current = want;
  useEffect(() => {
    let off: ReturnType<typeof setTimeout> | undefined;
    const go = () => { if (last.current !== want) return; setShown((s) => (s[s.length - 1] === want ? s : [...s.slice(-1), want])); off = setTimeout(() => setShown((s) => s.slice(-1)), 700); };
    preload(want).then(go, go);
    return () => clearTimeout(off);
  }, [want]);
  // Jásající hlediště je druhý obrázek, který se přes klidné jen prolíná. Stáhne se, až když je potřeba.
  const cheer = asset(`studio/${view}-${light}-jasot.webp`), [crowd, setCrowd] = useState('');
  useEffect(() => { if (!party) return; let on = true; preload(cheer).then(() => { if (on) setCrowd(cheer); }, () => {}); return () => { on = false; }; }, [party, cheer]);
  return (
    <div className="studio-bg">
      {shown.map((u) => <img key={u} src={u} alt="" width={1920} height={1080} decoding="async" />)}
      {crowd === cheer && shown[shown.length - 1] === want && <div className={`crowd3 ${party ? 'on' : ''}`}><img src={crowd} alt="" width={1920} height={1080} /></div>}
      {beams && <><i className="ray r0" /><i className="ray r1" /><i className="ray r2" /></>}
    </div>
  );
});
