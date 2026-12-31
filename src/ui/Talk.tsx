// Reakce a chat: bubliny nad postavami a ovládání na mobilu.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CHAT_MAX, REACTIONS, type PhoneView, type Talk } from '../game/types.ts';
import type { PlayerLink } from '../net/link.ts';
import { Avatar } from './Avatar.tsx';
import type { Spot } from './shots.ts';

/** Reakce vedle hlavy postavy. Velikost jde s postavou, takže sedí na televizi i v mobilu. */
export function Bubble({ t, at }: { t: Talk; at: Spot }) {
  return <div className="say3" style={{ left: at.x + at.s * 0.36, top: at.y - at.s * 1.5, fontSize: at.s * 0.46 }}><span>{REACTIONS[t.r!]?.e}</span></div>;
}
/** Zprávy v řadě dole. S `all` i reakce, když postavy zrovna nejsou vidět. */
export function TalkBar({ talk: list, players, all }: { all: boolean; talk: Talk[]; players: { seat: number; name: string; avatar: number }[] }) {
  const talk = all ? list : list.filter((t) => t.text);
  if (!talk.length) return null;
  return <ul className="talkbar">{talk.slice(-3).map((t) => { const p = players.find((x) => x.seat === t.seat); return p && <li key={t.id}><Avatar kind={p.avatar} size={56} /><b>{p.name}</b><span className={t.text ? '' : 'big'}>{t.text ?? REACTIONS[t.r!]?.e}</span></li>; })}</ul>;
}

const WHY = { deti: 'V dětské hře se posílají jen reakce.', otazka: 'Psát jde až po otázce, ať se nenapovídá.' };
/** Tlačítko v hlavičce mobilu. `closed` zavře okénko, jakmile je potřeba odpovídat. */
export function TalkButton({ view, link, closed }: { view: PhoneView; link: PlayerLink; closed: string }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(''), last = view.chat.log.at(-1), [seen, setSeen] = useState(last?.id ?? 0), log = useRef<HTMLUListElement>(null);
  const mine = view.me?.seat, fresh = !open && view.chat.log.filter((x) => x.id > seen && x.seat !== mine).length;
  useEffect(() => { if (closed) setOpen(false); }, [closed]);
  useEffect(() => { if (open && last) setSeen(last.id); if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [open, last?.id]);
  const send = (e: FormEvent) => { e.preventDefault(); if (!text.trim() || view.chat.off) return; link.send({ t: 'chat', text: text.trim() }); setText(''); if (closed) setOpen(false); /* ať jde hned odpovědět */ };
  return <>
    <button type="button" className="talkbtn" aria-expanded={open} aria-label={fresh ? `Reakce a chat, nové zprávy: ${fresh}` : 'Reakce a chat'} onClick={() => setOpen(!open)}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 4.500h16v11.500H11l-5 4v-4H4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M8.500 10h.01M12 10h.01M15.500 10h.01" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" /></svg>{!!fresh && <i>{fresh}</i>}</button>
    {open && <div className="talkbox" role="dialog" aria-label="Reakce a chat">
      <div className="reacts">{REACTIONS.map((r, i) => <button type="button" key={r.name} aria-label={r.name} onClick={() => { navigator.vibrate?.(20); link.send({ t: 'react', r: i }); if (view.chat.off || view.running) setOpen(false); }}>{r.e}</button>)}</div>
      {view.chat.off ? <p>{WHY[view.chat.off] ?? 'Psát teď nejde.'}</p> : <>
        {view.chat.log.length > 0 && <ul ref={log}>{view.chat.log.map((x) => <li key={x.id} className={x.seat === mine ? 'mine' : ''}><b>{x.seat === mine ? 'Ty' : x.name}</b> {x.text}</li>)}</ul>}
        <form onSubmit={send}><input value={text} maxLength={CHAT_MAX} placeholder="Napiš zprávu" aria-label="Zpráva" autoComplete="off" enterKeyHint="send" onChange={(e) => setText(e.target.value)} /><button disabled={!text.trim()}>Poslat</button></form>
      </>}
      <button type="button" className="shut" onClick={() => setOpen(false)}>Zavřít</button>
    </div>}
  </>;
}
