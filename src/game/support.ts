/** Údaje pro QR platbu. Bez platného účtu se podpora na stránce vůbec neukáže. */
export interface Support { iban: string; name: string; /** Vyplněné, když příspěvky jdou na podnikatele. */ ico?: string; seat?: string }

/** IČO má osm číslic a poslední je kontrolní. */
export function validIco(raw: string): string | null {
  const s = raw.replace(/\s/g, '').padStart(8, '0');
  if (!/^\d{8}$/.test(s) || s === '00000000') return null;
  return (11 - ([...s.slice(0, 7)].reduce((r, d, i) => r + +d * (8 - i), 0) % 11)) % 10 === +s[7]! ? s : null;
}

/** Český účet (123-456/0100) nebo IBAN převede na IBAN. Překlep pozná podle kontrolních součtů a vrátí null. */
export function toIban(raw: string): string | null {
  const s = raw.replace(/\s/g, '').toUpperCase(), mod = (t: string) => [...t.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))].reduce((r, d) => (r * 10 + +d) % 97, 0);
  if (/^CZ\d{22}$/.test(s)) return mod(s.slice(4) + s.slice(0, 4)) === 1 ? s : null;
  const m = /^(?:(\d{1,6})-)?(\d{2,10})\/(\d{4})$/.exec(s);
  if (!m) return null;
  const pre = (m[1] ?? '').padStart(6, '0'), no = m[2]!.padStart(10, '0'), w = [6, 3, 7, 9, 10, 5, 8, 4, 2, 1], sum = (t: string) => [...t].reduce((r, d, i) => r + +d * w[i + 10 - t.length]!, 0) % 11 === 0;
  if (!sum(pre) || !sum(no)) return null;
  const bban = m[3]! + pre + no;
  return `CZ${String(98 - mod(`${bban}CZ00`)).padStart(2, '0')}${bban}`;
}
export const toCzech = (iban: string) => { const pre = iban.slice(8, 14).replace(/^0+/, ''), no = iban.slice(14).replace(/^0+/, ''); return `${pre ? `${pre}-` : ''}${no}/${iban.slice(4, 8)}`; };
/** Formát QR Platba (Short Payment Descriptor), který čtou české bankovní aplikace. */
export const payload = (s: Support, amount: number | null) => ['SPD*1.0', `ACC:${s.iban}`, ...(amount ? [`AM:${amount.toFixed(2)}`] : []), 'CC:CZK', s.ico ? 'MSG:PRISPEVEK BZUM' : 'MSG:DAR NA PODPORU BZUM', ''].join('*').slice(0, -1);
