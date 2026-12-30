// Obrázek nebo zvuk k otázce, stejný na televizi i na mobilu.
import type { Media as Data } from '../game/types.ts';
import { mediaUrl } from '../audio/sounds.ts';

export function Media({ m, shown, on, className = '' }: { m: Data; /** Už je vidět správná odpověď. */ shown: boolean; /** Ukázka právě hraje. */ on: boolean; className?: string }) {
  if (m.kind === 'z') return <div className={`media sound ${on ? 'on' : ''} ${className}`} role="img" aria-label="Zvuková ukázka">{Array.from({ length: 15 }, (_, i) => <i key={i} style={{ animationDelay: `${-((i * 0.37) % 1.1)}s`, animationDuration: `${0.7 + ((i * 7) % 5) * 0.13}s` }} />)}</div>;
  return <div className={`media pic ${m.fx === 'stin' ? 'cutout' : ''} ${m.fx === 'stin' && !shown ? 'dark' : ''} ${shown ? 'shown' : ''} ${className}`}><img src={mediaUrl(m.src)} alt="Obrázek k otázce" /></div>;
}
