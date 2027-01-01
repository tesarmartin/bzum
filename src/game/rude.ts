// Hlídání vulgárních přezdívek. Přezdívku vidí všichni a moderátor ji říká nahlas.

/** Kořeny, které vadí kdekoli ve jméně, i s mezerami, čísly místo písmen a zdvojenými písmeny. */
const ROOTS = /^porno|kokot|curak|curaci?$|picus|picovin|(?<!s)mrd(?!i)|zmrd|kurv|pizd|zjeb|jeba[tkn]|jebn|jebe|vyjeb|pojeb|najeb|ojeb|(?<!c|kni)hovn|nasrat|posrat|vysrat|zasran|posran|nasran|vysran|srack|sraci|prdel|buzerant|buzik|(?<!pri)buzna|sukac|sukat(?!a)|sukani|prcat|prcani|honibrk|pindour|devka|(?<!se)kunda(?!l)|kundicka|penis(?!te)|vagin(?!g)|klitoris|orgasm|(?<!ge)orgie|gangban|incest|masturb|(?<!k)onani|ejakul|dildo|blowjob|bukake|cumshot|pedofil|nekrofil|zoofil|znasil|fuck|bitch|whore|hitler|nacist[aiey]|holokaust|siegheil/;
/** Krátká slova jen samostatně, jinak by neprošla slušná jména (Picasso, Kundera, Analýza). */
const WORDS = new Set('pica pice pici pico picu kundo kundy kunde kundu sex porn porno porna anal anus cunt cock shit slut rape negr negri heil srac sracek sracci sracicka srat seru serte cecky cum fuk'.split(' '));
const DIGITS: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };

/** Zpráva do veřejného chatu: sprostá slova a odkazy se zakryjí. */
export const polite = (text: string) => text.replace(/(https?:\/\/|www\.)\S+|\b[\w-]+\.(cz|com|net|eu|sk|org|ru|io|me|info|xyz|link)\b\S*/gi, '•••').split(' ').map((w) => (rude(w) ? '•••' : w)).join(' ');

export function rude(name: string): boolean {
  const flat = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  // Čísla na konci (Martin 88) se nečtou jako písmena, proto se zkouší jméno s nimi i bez nich.
  return [flat, flat.replace(/[0-9]+$/, ''), flat.replace(/[0134578@$!]/g, (c) => DIGITS[c] ?? c)].some((t) => {
    const words = t.split(/[^a-z]+/).filter(Boolean), once = (w: string) => w.replace(/(.)\1+/g, '$1'), all = once(words.join(''));
    return ROOTS.test(all) || /nigg|pussy(?!c)/.test(words.join('')) || [...words, words.join('')].some((w) => WORDS.has(w) || WORDS.has(once(w)));
  });
}
