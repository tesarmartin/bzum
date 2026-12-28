// Starší prohlížeče v televizích (a stránka otevřená přes http://) neznají některé novější funkce. Musí se načíst jako první.
/* eslint-disable @typescript-eslint/no-explicit-any */
const add = (to: any, name: string, value: unknown) => { if (to && !to[name]) Object.defineProperty(to, name, { value, configurable: true, writable: true }); };

function at(this: ArrayLike<unknown>, i: number) { const n = Math.trunc(i) || 0; return this[n < 0 ? this.length + n : n]; }
add(Array.prototype, 'at', at);
add(String.prototype, 'at', at);
add(Object.getPrototypeOf(Int8Array.prototype), 'at', at);
add(Object, 'hasOwn', (o: object, k: PropertyKey) => Object.prototype.hasOwnProperty.call(o, k));
add(Promise, 'allSettled', (list: Iterable<unknown>) => Promise.all([...list].map((p) => Promise.resolve(p).then((value) => ({ status: 'fulfilled', value }), (reason: unknown) => ({ status: 'rejected', reason })))));
add(window, 'queueMicrotask', (f: () => void) => { void Promise.resolve().then(f); });

/** Když se na televizi něco pokazí, je to vidět, místo aby hra jen mlčky stála. */
let box: HTMLDivElement | null = null;
function oops(what: unknown) {
  const text = String((what as Error)?.message ?? what ?? '');
  if (!text || /decode|ResizeObserver|play\(\)|aborted/i.test(text) || !document.querySelector('.studio')) return;
  if (!box) { box = document.createElement('div'); box.className = 'oops'; box.setAttribute('role', 'alert'); document.body.appendChild(box); }
  box.textContent = `Něco se pokazilo. Zkuste obnovit stránku. (${text.slice(0, 160)})`;
}
window.addEventListener('error', (e) => oops(e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => oops(e.reason));
