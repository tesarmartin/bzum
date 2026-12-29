// Počítadlo návštěv. Nic se v zařízení neukládá a neposílá se nic, podle čeho by šel člověk poznat: jen druh stránky, odkud přišel a jestli má mobil.
import type { SOURCES } from '../game/visits.ts';

function source(): (typeof SOURCES)[number] {
  const q = new URLSearchParams(location.search);
  if (q.get('z') === 'reklama') return 'reklama';
  let host = '';
  try { host = document.referrer ? new URL(document.referrer).hostname : ''; } catch { /* podivný odkaz */ }
  if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
  if (q.has('fbclid') || /(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/.test(host) || /^android-app:\/\/com\.facebook/.test(document.referrer)) return 'facebook';
  if (/(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\.[a-z.]+$|(^|\.)seznam\.cz$/.test(host)) return 'vyhledavac';
  return host ? 'odjinud' : 'primo';
}
export function countVisit() {
  try {
    const p = location.pathname, page = p === '/' ? 'uvod' : /^\/navod\/?$/.test(p) ? 'navod' : p === '/demo' ? 'ukazka' : /^\/\d{4}\/?$/.test(p) ? 'mobil' : '';
    // Obnovení stránky, tlačítko Zpět a přechod uvnitř webu nejsou nová návštěva.
    const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (!page || (nav && nav.type !== 'navigate') || document.referrer.startsWith(location.origin)) return;
    void fetch('/api/navsteva', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ page, src: source(), phone: matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600 }) }).catch(() => {});
  } catch { /* počítadlo nesmí nikdy nic rozbít */ }
}
