// Dobrovolný dar přes QR platbu. Tlačítko se ukáže, jen když má server nastavený účet (tajná hodnota PODPORA_UCET).
import { useEffect, useRef, useState } from 'react';
import { payload, toCzech, type Support as Data } from '../game/support.ts';
import { Qr } from './Qr.tsx';

const AMOUNTS: [number | null, string][] = [[50, '50 Kč'], [100, '100 Kč'], [200, '200 Kč'], [null, 'Jiná částka']];
export function Support() {
  const [data, setData] = useState<Data | null>(null), [open, setOpen] = useState(false), [amount, setAmount] = useState<number | null>(100), [copied, setCopied] = useState(false), close = useRef<HTMLButtonElement>(null);
  useEffect(() => { let on = true; void fetch('/api/podpora').then((r) => (r.ok ? r.json() : null)).then((d: Data | null) => { if (on && d?.iban) setData(d); }).catch(() => {}); return () => { on = false; }; }, []);
  useEffect(() => { if (!open) return; close.current?.focus(); const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [open]);
  if (!data) return null;
  const account = toCzech(data.iban);
  return <>
    <button className="btn gold support" onClick={() => setOpen(true)}>Podpoř tento projekt</button>
    {open && <div className="paybox" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}><div role="dialog" aria-modal="true" aria-label="Podpoř tento projekt">
      <h2>Podpoř tento projekt</h2>
      <p>Bzum! je zdarma a bez reklam. Jestli tě baví, můžeš přispět na jeho provoz.</p>
      <div className="seg">{AMOUNTS.map(([a, t]) => <button key={t} aria-pressed={amount === a} onClick={() => setAmount(a)}>{t}</button>)}</div>
      <Qr text={payload(data, amount)} label="QR kód pro platbu" />
      <p>Naskenuj kód v aplikaci své banky{amount ? '' : ' a částku zadej sám'}. Na tomhle mobilu použij číslo účtu:</p>
      <div className="acct"><b>{account}</b><button onClick={() => { void navigator.clipboard?.writeText(account).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); }).catch(() => {}); }}>{copied ? 'Zkopírováno' : 'Kopírovat'}</button></div>
      <p className="fine">Příjemce: {data.name}. Je to dobrovolný dar, ne platba za službu. Nic tím neodemkneš a hra zůstává pro všechny stejná. Nejde o veřejnou sbírku. Jméno a číslo účtu dárce uvidím ve výpisu z banky a použiju je jen pro evidenci darů.</p>
      <button ref={close} className="btn" onClick={() => setOpen(false)}>Zavřít</button>
    </div></div>}
  </>;
}
