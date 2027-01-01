// Nápady na otázky od hráčů. Limity a kontrola souborů, stejné pro web i server.
export const IDEA_FILE_MAX = 10 * 1024 * 1024;
/** Pro které hry se otázka hodí. Vybrat jde víc možností najednou. */
export const IDEA_FOR = ['dospělí', 'děti 10–13 let', 'děti 6–9 let'] as const;
/** Z „0,2“ udělá „dospělí, děti 6–9 let“. */
export const ideaFor = (s: string) => IDEA_FOR.filter((_, i) => s.split(',').includes(String(i))).join(', ') || IDEA_FOR[0];
export interface IdeaRow { id: string; at: number; q: string; ans: string; wrong: string; who: string; note: string; contact: string; type: string; size: number; /** Kdy a jak se na nápad odpovědělo. */ sent?: number | null; /** 1 přidaná, 0 nepřidaná, 2 už ji máme, 3 vyřízená bez odpovědi. */ yes?: number | null }
/** Odkud chodí odpovědi na nápady. */
export const MAIL_FROM = 'info@hrajbzum.cz';
export const MAIL_SUBJECT = 'Tvůj nápad do hry Bzum!';
export const isMail = (s: string) => /^[^\s@<>"',;:?&]+@[^\s@<>"',;:?&]+\.[a-z]{2,}$/i.test(s);
/** Typ souboru podle prvních bajtů, ne podle přípony. Co tu není, se nepřijme. */
export function fileType(b: Uint8Array, claimed: string): string {
  const at = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0)), sound = claimed.startsWith('audio/');
  if (b.length < 12) return '';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && at(1, 'PNG')) return 'image/png';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  if (at(0, 'RIFF') && at(8, 'WAVE')) return 'audio/wav';
  if (at(0, 'ID3') || (b[0] === 0xff && (b[1]! & 0xe6) === 0xe2)) return 'audio/mpeg';
  if (at(0, 'OggS')) return 'audio/ogg';
  if (at(4, 'ftyp')) return sound || at(8, 'M4A') ? 'audio/mp4' : 'video/mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return sound ? 'audio/webm' : 'video/webm';
  return '';
}
