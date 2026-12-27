// Terč: běhá po všech místech, zrychluje a rozvrh sedí pro televizi i mobil.
import { aimed, hop } from '../src/game/aim.ts';
const fail = (m: string) => { console.error('CHYBA:', m); process.exit(1); };
const order = [3, 5, 8], seen = new Set<number>();
let last = 0;
for (let ms = 0; ms < 8000; ms += 5) { const k = hop(ms); if (k < last || k > last + 1) fail('terč skáče'); last = k; seen.add(aimed(order, ms)); }
if (hop(0) !== 0 || seen.size !== 3 || last < 20 || last > 40) fail(`špatný rozvrh terče (${last})`);
console.log('Terč v pořádku, skoků za 8 s:', last);
