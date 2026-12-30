/** Za skrytá písmena nechává prázdné místo, stejně velké jako mezera, ať není vidět, kolik jich je. Slova se nelámou. */
export function Masked({ q }: { q: string }) {
  return <span className="letters">{q.split(' ').map((w, i) => <span key={i} className="word">{[...w].map((c, k) => (c === '_' ? <i key={k} className="gap" /> : <u key={k}>{c}</u>))}</span>)}</span>;
}
