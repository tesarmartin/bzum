// Dobrovolný dar přes QR platbu. Tlačítko se ukáže, jen když má server nastavený účet (tajná hodnota PODPORA_UCET).
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { payload, toCzech, type Support as Data } from '../game/support.ts';
import { Qr } from './Qr.tsx';

const AMOUNTS: [number | null, string][] = [[50, '50 Kč'], [100, '100 Kč'], [200, '200 Kč'], [null, 'Jiná částka']];
let once: Promise<Data | null> | null = null;
function useSupport() {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => { let on = true; once ??= fetch('/api/podpora').then((r) => (r.ok ? r.json() : null)).catch(() => null); void once.then((d) => { if (on && d?.iban) setData(d); }); return () => { on = false; }; }, []);
  return data;
}
/** Kdo web provozuje. Podnikatel tu musí mít i IČO a sídlo. */
export function Operator() {
  const d = useSupport();
  return d ? <p>Provozovatel: {d.name}{d.ico ? `, IČO ${d.ico}, sídlo ${d.seat}` : ''}.</p> : null;
}
export function Support() {
  const data = useSupport(), [open, setOpen] = useState(false), [amount, setAmount] = useState<number | null>(100), [copied, setCopied] = useState(false), close = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!open) return; close.current?.focus({ preventScroll: true }); const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [open]);
  if (!data) return null;
  const account = toCzech(data.iban);
  return <>
    <button className="btn gold support" onClick={() => setOpen(true)}>Podpoř tento projekt</button>
    {open && createPortal(<div className="paybox" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}><div role="dialog" aria-modal="true" aria-label="Podpoř tento projekt">
      <h2>Podpoř tento projekt</h2>
      <p>Bzum! je zdarma a bez reklam. {data.ico ? 'Jestli tě baví, můžeš přispět na jeho provoz.' : 'Jestli tě baví, můžeš mi poslat dar.'}</p>
      <div className="seg">{AMOUNTS.map(([a, t]) => <button key={t} aria-pressed={amount === a} onClick={() => setAmount(a)}>{t}</button>)}</div>
      <Qr text={payload(data, amount)} label="QR kód pro platbu" />
      <p>Naskenuj kód v aplikaci své banky{amount ? '' : ' a částku zadej sám'}. Když čteš tohle na mobilu, zkopíruj číslo účtu:</p>
      <div className="acct"><b>{account}</b><button onClick={() => { void navigator.clipboard?.writeText(account).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); }).catch(() => {}); }}>{copied ? 'Zkopírováno' : 'Kopírovat'}</button></div>
      {!data.ico && <p>Zpráva pro příjemce: <b>Dar na podporu Bzum</b><br />V QR kódu už je vyplněná.</p>}
      <p className="fine">Příjemce: {data.name}{data.ico ? `, IČO ${data.ico}, sídlo ${data.seat}` : ''}. Je to {data.ico ? 'dobrovolný příspěvek na provoz hry' : 'dobrovolný dar'}, ne platba za službu. Nic tím neodemkneš a hra zůstává pro všechny stejná. Nejde o veřejnou sbírku. {data.ico ? 'Jméno a číslo účtu odesílatele uvidím ve výpisu z banky a použiju je jen pro účetnictví.' : 'Jméno a číslo účtu dárce uvidím ve výpisu z banky a použiju je jen pro evidenci darů.'}</p>
      <button ref={close} className="btn" onClick={() => setOpen(false)}>Zavřít</button>
    </div></div>, document.body)}
  </>;
}
