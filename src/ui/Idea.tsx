// Tlačítko a formulář „Mám nápad na otázku“. Nápady čte jen provozovatel ve statistikách.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { IDEA_FILE_MAX, IDEA_FOR, isMail } from '../game/idea.ts';

const EMPTY = { q: '', ans: '', w1: '', w2: '', w3: '', note: '', contact: '', web: '' };
/** Fotku zmenší a uloží znovu. Tím z ní zmizí i místo pořízení. */
async function shrink(f: File): Promise<Blob> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Tuhle fotku neumíme otevřít. Zkus ji uložit jako JPG.')); i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Fotku se nepodařilo připravit.'))), 'image/jpeg', 0.86));
  } finally { URL.revokeObjectURL(url); }
}

export function Idea() {
  const [open, setOpen] = useState(false), [v, setV] = useState(EMPTY), [who, setWho] = useState([0]), [file, setFile] = useState<File | null>(null), [mine, setMine] = useState(false);
  const [state, setState] = useState<'form' | 'busy' | 'done'>('form'), [err, setErr] = useState(''), first = useRef<HTMLTextAreaElement>(null), pick = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!open) return; first.current?.focus({ preventScroll: true }); const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [open]);
  const field = (k: keyof typeof EMPTY, max: number) => ({ value: v[k], maxLength: max, onChange: (e: { target: { value: string } }) => { setErr(''); setV({ ...v, [k]: e.target.value }); } });
  const show = () => { if (state === 'done') { setState('form'); setV({ ...EMPTY, contact: v.contact }); setWho([0]); setFile(null); setMine(false); } setErr(''); setOpen(true); };
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const c = v.contact.trim();
    if (!isMail(c)) return setErr('Tohle nevypadá jako e-mail. Oprav ho, ať ti můžeme odpovědět.');
    if (!who.length) return setErr('Vyber aspoň jednu skupinu, pro kterou otázka je.');
    if (file && !/^(image|audio|video)\//.test(file.type)) return setErr('Přiložit jde jen fotka, zvuk nebo video.');
    if (file && !file.type.startsWith('image/') && file.size > IDEA_FILE_MAX) return setErr(`Soubor je moc velký, vejde se nejvýš ${IDEA_FILE_MAX / 1048576} MB. Zkus kratší ukázku.`);
    setErr(''); setState('busy');
    try {
      const d = new FormData();
      for (const [k, x] of Object.entries(v)) d.append(k, x.trim());
      d.append('who', who.join(','));
      if (file) d.append('file', file.type.startsWith('image/') ? await shrink(file) : file, 'soubor');
      const r = await fetch('/api/napad', { method: 'POST', body: d }).catch(() => null), out = (await r?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!r?.ok || !out?.ok) throw new Error(out?.error ?? 'Nepovedlo se odeslat. Zkontroluj připojení a zkus to znovu.');
      setState('done');
    } catch (x) { setErr((x as Error).message); setState('form'); }
  };
  return <>
    <button className="btn idea" onClick={show}>Mám nápad na otázku</button>
    {open && createPortal(<div className="paybox"><div className={state === 'done' ? '' : 'wideform'} role="dialog" aria-modal="true" aria-label="Mám nápad na otázku">
      {state === 'done' ? <><h2>Díky za nápad!</h2><p>Nápad je odeslaný. Až ho projdeme, napíšeme ti na {v.contact}, jestli jsme otázku přidali.</p><button className="btn gold" onClick={() => setOpen(false)}>Zavřít</button></> : (
      <form className="ideaform" onSubmit={(e) => void send(e)}>
        <h2>Mám nápad na otázku</h2>
        <div className="cols"><div>
        <label>Otázka<textarea ref={first} rows={3} required minLength={8} {...field('q', 200)} /></label>
        <label>Správná odpověď<input required {...field('ans', 80)} /></label>
        <fieldset><legend>Špatné odpovědi <small>nepovinné</small></legend>{(['w1', 'w2', 'w3'] as const).map((k, i) => <input key={k} aria-label={`${i + 1}. špatná odpověď`} {...field(k, 80)} />)}</fieldset>
        </div><div>
        <fieldset><legend>Pro koho je <small>můžeš vybrat víc možností</small></legend><div className="seg many">{IDEA_FOR.map((t, i) => <button type="button" key={t} aria-pressed={who.includes(i)} onClick={() => { setErr(''); setWho(who.includes(i) ? who.filter((x) => x !== i) : [...who, i].sort()); }}><span>{t[0]!.toUpperCase() + t.slice(1).replace(/ .*/, '')}</span>{t.includes(' ') && <span>{t.slice(t.indexOf(' ') + 1)}</span>}</button>)}</div></fieldset>
        <div className="attach"><span>Fotka nebo ukázka <small>nepovinné, zvuk a video do {IDEA_FILE_MAX / 1048576} MB</small></span>
          <input ref={pick} type="file" accept="image/*,audio/*,video/mp4,video/quicktime,video/webm" hidden onChange={(e) => { setErr(''); setFile(e.target.files?.[0] ?? null); setMine(false); e.target.value = ''; }} />
          {file ? <div className="picked"><b>{file.name}</b><button type="button" onClick={() => setFile(null)}>Odebrat</button></div> : <button type="button" className="btn ghost" onClick={() => pick.current?.click()}>Vybrat soubor</button>}
          {file && <label className="tick"><input type="checkbox" required checked={mine} onChange={(e) => setMine(e.target.checked)} /><span>Soubor je můj, nebo ho smím dát do hry. Lidé na něm s tím souhlasí.</span></label>}
        </div>
        <label>Poznámka nebo zdroj <small>nepovinné</small><input {...field('note', 300)} /></label>
        <label>E-mail <small>dáme ti vědět, jestli jsme otázku přidali</small><input required autoComplete="email" inputMode="email" autoCapitalize="off" {...field('contact', 100)} /></label>
        </div></div>
        <label className="trap" aria-hidden="true">Web<input tabIndex={-1} autoComplete="off" {...field('web', 100)} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="ends"><button className="btn gold" disabled={state === 'busy'}>{state === 'busy' ? 'Odesílám…' : 'Odeslat nápad'}</button>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Zavřít</button></div>
        <p className="fine">Nápad uvidí jen provozovatel hry. E-mail použije jen k odpovědi a smaže ho hned po vyřízení, nejpozději za 90 dní. Odesláním souhlasíš, že otázka i soubor můžou být ve hře. Je ti míň než 15? Dej sem e-mail rodičů.</p>
      </form>)}
    </div></div>, document.body)}
  </>;
}
