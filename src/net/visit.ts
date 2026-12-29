// Počítadlo návštěv. Nic se v zařízení neukládá a neposílá se nic, podle čeho by šel člověk poznat: jen druh stránky, odkud přišel a jestli má mobil.
import { useEffect } from 'react';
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

/** Dokud je stránka vidět, jednou za minutu se ohlásí, aby šlo spočítat, kolik lidí je na webu. Číslo je náhodné a s každým otevřením jiné. */
export function usePresence() {
  useEffect(() => {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
    const seen = () => { if (document.visibilityState === 'visible') void fetch('/api/tady', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => {}); };
    const bye = () => { navigator.sendBeacon?.('/api/tady', JSON.stringify({ id, gone: true })); };
    seen();
    const t = setInterval(seen, 60_000);
    document.addEventListener('visibilitychange', seen); window.addEventListener('pagehide', bye);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', seen); window.removeEventListener('pagehide', bye); bye(); };
  }, []);
}
