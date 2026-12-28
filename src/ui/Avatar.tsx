// Portréty soutěžících: výřezy z postav vykreslených v Blenderu.
export type Face = 'ok' | 'radost' | 'smutek';
const PHOTO = import.meta.glob<string>('../assets/postavy/*.webp', { eager: true, query: '?url', import: 'default' });
export function Avatar({ kind, face = 'ok', size, className }: { kind: number; face?: Face; size?: number | string; className?: string }) {
  const src = PHOTO[`../assets/postavy/${kind}-${face}.webp`] ?? PHOTO['../assets/postavy/0-ok.webp'];
  return <svg className={className} viewBox="0 0 100 124" width={size} aria-hidden="true"><image href={src} width="100" height="124" /></svg>;
}
