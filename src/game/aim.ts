// Terč v Dortové bitvě: přeskakuje po soupeřích a hráč ho zastaví. Televize, mobil i soupeři od počítače
// počítají stejný rozvrh, takže se po síti neposílá každý skok a platí to, co hráč opravdu viděl u sebe.

/** Jak dlouho terč zůstane na k-tém místě. Postupně zrychluje, váhat se nevyplácí. */
const stay = (k: number) => Math.max(210, 480 - k * 13);
/** Kolikátý skok zrovna je `ms` od začátku. */
export function hop(ms: number): number {
  let k = 0;
  for (let t = stay(0); t <= ms; t += stay(k)) k++;
  return k;
}
export const aimed = (order: number[], ms: number) => order[hop(ms) % order.length]!;
