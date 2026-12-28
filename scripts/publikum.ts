// Publikum ve studiu: potlesk, jásot, smích, zklamané „ó“… Každý divák se počítá zvlášť a dohromady tvoří sál.
// Vychází hotová stereo nahrávka, takže se za hry už nic nepočítá a neběží stovky zvuků najednou.
export const RATE = 24000;
type Stereo = [Float32Array, Float32Array];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const make = (sec: number): Stereo => [new Float32Array(Math.ceil(sec * RATE)), new Float32Array(Math.ceil(sec * RATE))];

/** Rezonance jednoho formantu (dvojpólový filtr). */
function reso(f: number, bw: number) {
  const r = Math.exp((-Math.PI * bw) / RATE), a = 2 * r * Math.cos((2 * Math.PI * f) / RATE), b = -r * r, g = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos((4 * Math.PI * f) / RATE) + r * r);
  let y1 = 0, y2 = 0;
  return (x: number) => { const y = g * x + a * y1 + b * y2; y2 = y1; y1 = y; return y; };
}
const place = (vol: number) => { const p = rnd(0.12, 0.88); return [vol * Math.cos((p * Math.PI) / 2), vol * Math.sin((p * Math.PI) / 2)] as const; };

/** Tleskající lidé. `shape` říká, jaká část sálu v čase 0–1 tleská. */
function claps(out: Stereo, people: number, from: number, to: number, shape: (x: number) => number, vol: number) {
  for (let p = 0; p < people; p++) {
    const [l, r] = place(vol * rnd(0.35, 1)), pace = rnd(0.19, 0.29), f = rnd(750, 2100), keen = Math.random();
    for (let t = from + rnd(0, 0.45); t < to; t += pace * rnd(0.88, 1.12)) {
      if (keen > shape((t - from) / (to - from))) continue;
      const body = reso(f * rnd(0.93, 1.07), 420), air = reso(f * 2.3, 1500), at = Math.floor(t * RATE), amp = rnd(0.7, 1);
      for (let i = 0; i < 900 && at + i < out[0].length; i++) {
        const n = (Math.random() * 2 - 1) * Math.exp(-i / 150) * amp, s = body(n) * 3.2 + air(n) * 1.1;
        out[0][at + i]! += s * l; out[1][at + i]! += s * r;
      }
    }
  }
}

const VOWEL = { a: [760, 1250, 2550], e: [560, 1750, 2500], o: [470, 830, 2450], u: [330, 700, 2350], i: [300, 2250, 2950] } as const;
interface Singer {
  from: number; len: number; vowel: readonly number[]; to?: readonly number[];
  /** Základní tón a jeho průběh v čase 0–1. */
  f0: number; bend: (x: number) => number;
  env: (x: number, t: number) => number;
  /** Podíl šumu (dech, chrapot). */
  breath: number; vol: number;
}
/** Jeden hlas: hlasivky, dech a tři rezonance úst. Muži a ženy se liší výškou i délkou hrdla. */
function voice(out: Stereo, s: Singer) {
  const size = s.f0 > 190 ? rnd(1.1, 1.22) : rnd(0.94, 1.04), [l, r] = place(s.vol);
  const bank = (v: readonly number[]) => v.map((f, i) => reso(f * size * rnd(0.96, 1.04), [90, 120, 190][i]!));
  const A = bank(s.vowel), B = s.to ? bank(s.to) : null;
  const n = Math.floor(s.len * RATE), at = Math.floor(s.from * RATE), wob = rnd(4.5, 6.5), wph = rnd(0, 6);
  let ph = Math.random(), drift = 0, prev = 0;
  for (let i = 0; i < n && at + i < out[0].length; i++) {
    const x = i / n, t = i / RATE;
    drift += (Math.random() - 0.5) * 0.0009; drift *= 0.9996;
    ph += (s.f0 * s.bend(x) * (1 + drift + 0.012 * Math.sin(wph + 6.283 * wob * t))) / RATE;
    if (ph >= 1) ph -= 1;
    // Hladší pulz než pila, zní méně jako bzučák.
    const pulse = ph < 0.6 ? Math.sin((Math.PI * ph) / 0.6) ** 2 : 0, src = (pulse - prev) * 6 * (1 - s.breath) + (Math.random() * 2 - 1) * s.breath * 0.5;
    prev = pulse;
    const e = s.env(x, t);
    let y = 0;
    for (let k = 0; k < 3; k++) { const w = [1, 0.75, 0.4][k]!; y += w * (B ? A[k]!(src * e) * (1 - x) + B[k]!(src * e) * x : A[k]!(src * e)); }
    out[0][at + i]! += y * l; out[1][at + i]! += y * r;
  }
}
const swell = (up: number, down: number) => (x: number) => Math.min(1, x / up) * Math.min(1, (1 - x) / down) ** 1.4;
const person = () => (Math.random() < 0.5 ? rnd(105, 165) : rnd(195, 285));

function chorus(out: Stereo, people: number, f: () => Omit<Singer, 'vol'>, vol: number) { for (let i = 0; i < people; i++) voice(out, { ...f(), vol: vol * rnd(0.4, 1) }); }
function whistle(out: Stereo, from: number, vol: number) {
  const [l, r] = place(vol), top = rnd(1900, 2700); let ph = 0;
  for (let i = 0; i < 0.75 * RATE && from * RATE + i < out[0].length; i++) {
    const x = i / (0.75 * RATE), f = top * (x < 0.4 ? 0.62 + x * 0.95 : 1 - Math.abs(x - 0.62) * 0.8);
    ph += (6.283 * f) / RATE;
    const s = Math.sin(ph) * swell(0.08, 0.2)(x) * (1 + 0.2 * (Math.random() - 0.5)), at = Math.floor(from * RATE) + i;
    out[0][at]! += s * l; out[1][at]! += s * r;
  }
}

/** Ozvěna sálu a srovnání hlasitosti. */
function hall(dry: Stereo, wet: number): Stereo {
  const out = dry.map((x, c) => {
    const y = Float32Array.from(x);
    for (const d of c ? [0.0311, 0.0383, 0.0419, 0.0457] : [0.0297, 0.0371, 0.0411, 0.0437]) {
      const n = Math.floor(d * RATE), buf = new Float32Array(n); let k = 0, low = 0;
      for (let i = 0; i < x.length; i++) { const o = buf[k]!; low = o * 0.6 + low * 0.4; buf[k] = x[i]! + low * 0.76; k = (k + 1) % n; y[i]! += o * wet; }
    }
    return y;
  }) as Stereo;
  // Dunění pod hlasy pryč, na malém reproduktoru by jen chrastilo.
  for (const x of out) { let lp = 0, lp2 = 0; for (let i = 0; i < x.length; i++) { lp += (x[i]! - lp) * 0.035; const h = x[i]! - lp; lp2 += (h - lp2) * 0.035; x[i] = h - lp2; } }
  let top = 0.001;
  for (const x of out) for (const v of x) top = Math.max(top, Math.abs(v));
  const n = out[0].length, fade = 0.12 * RATE;
  for (const x of out) for (let i = 0; i < n; i++) { const v = (x[i]! / top) * 1.7; x[i] = (Math.tanh(v) / 0.94) * Math.min(1, (n - i) / fade); }
  return out;
}

export const CROWD: Record<string, () => Stereo> = {
  /** Krátký potlesk po správné odpovědi. */
  clap: () => { const o = make(2.3); claps(o, 38, 0, 2, (x) => Math.min(1, x * 5) * (x < 0.45 ? 1 : (1 - x) * 1.8), 0.5); return hall(o, 0.14); },
  /** Dlouhý potlesk celého sálu. */
  applause: () => { const o = make(4.6); claps(o, 80, 0, 4.3, (x) => Math.min(1, x * 7) * (x < 0.6 ? 1 : (1 - x) * 2.5), 0.45); whistle(o, 0.8, 0.1); return hall(o, 0.18); },
  cheer: () => {
    const o = make(4.2);
    claps(o, 65, 0.1, 3.9, (x) => Math.min(1, x * 6) * (x < 0.55 ? 1 : (1 - x) * 2.2), 0.4);
    chorus(o, 26, () => ({ from: rnd(0, 0.35), len: rnd(1.1, 2.6), vowel: Math.random() < 0.6 ? VOWEL.e : VOWEL.a, f0: person() * rnd(1.5, 1.9), bend: (x) => 0.86 + 0.24 * Math.sin(Math.PI * Math.min(1, x * 1.3)), env: swell(0.1, 0.5), breath: 0.28 }), 0.75);
    whistle(o, 0.5, 0.12); whistle(o, 1.6, 0.09);
    return hall(o, 0.18);
  },
  /** Zklamané „óó“. */
  aww: () => { const o = make(2.2); chorus(o, 24, () => ({ from: rnd(0, 0.18), len: rnd(1.1, 1.7), vowel: VOWEL.a, to: VOWEL.o, f0: person() * rnd(1.05, 1.25), bend: (x) => 1.12 - 0.42 * x, env: swell(0.12, 0.6), breath: 0.2 }), 1); return hall(o, 0.18); },
  /** Pobavené „úúú“, když někdo někomu provede lumpárnu. */
  ooh: () => { const o = make(2.3); chorus(o, 24, () => ({ from: rnd(0, 0.25), len: rnd(1.3, 1.8), vowel: VOWEL.o, to: VOWEL.u, f0: person() * rnd(1.15, 1.35), bend: (x) => 0.85 + 0.45 * Math.sin(Math.PI * Math.min(1, x * 1.15)), env: swell(0.2, 0.45), breath: 0.18 }), 1); return hall(o, 0.18); },
  /** Leknutí: společný nádech. */
  gasp: () => { const o = make(1.1); chorus(o, 26, () => ({ from: rnd(0, 0.09), len: rnd(0.35, 0.55), vowel: VOWEL.a, f0: person() * 1.5, bend: (x) => 0.9 + 0.35 * x, env: swell(0.25, 0.3), breath: 0.82 }), 1); return hall(o, 0.2); },
  laugh: () => {
    const o = make(3);
    chorus(o, 22, () => {
      const rate = rnd(4.4, 6), begin = rnd(0, 0.5), low = rnd(0.35, 0.6);
      return { from: begin, len: rnd(1.2, 2.4), vowel: Math.random() < 0.7 ? VOWEL.a : VOWEL.e, f0: person() * rnd(1.2, 1.6), bend: (x) => 1.15 - 0.35 * x, breath: 0.34, env: (x, t) => { const k = (t * rate) % 1; return (k < low ? Math.sin((Math.PI * k) / low) ** 1.3 : 0) * swell(0.08, 0.7)(x); } };
    }, 1);
    return hall(o, 0.14);
  },
};
