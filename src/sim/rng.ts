/** Générateur pseudo-aléatoire déterministe (sfc32). L'état est sérialisable : [a, b, c, d] en uint32. */
export type RngState = [number, number, number, number];

export function seedRng(seed: number): RngState {
  // splitmix32 pour étaler la graine
  let s = seed >>> 0;
  const next = (): number => {
    s = (s + 0x9e3779b9) >>> 0;
    let t = s ^ (s >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t ^= t >>> 15;
    t = Math.imul(t, 0x735a2d97);
    return (t ^ (t >>> 15)) >>> 0;
  };
  const st: RngState = [next(), next(), next(), next()];
  for (let i = 0; i < 12; i++) nextU32(st);
  return st;
}

export function nextU32(r: RngState): number {
  const t = (((r[0] + r[1]) >>> 0) + r[3]) >>> 0;
  r[3] = (r[3] + 1) >>> 0;
  r[0] = (r[1] ^ (r[1] >>> 9)) >>> 0;
  r[1] = (r[2] + ((r[2] << 3) >>> 0)) >>> 0;
  r[2] = ((r[2] << 21) | (r[2] >>> 11)) >>> 0;
  r[2] = (r[2] + t) >>> 0;
  return t;
}

/** Réel dans [0, 1). */
export function rand(r: RngState): number {
  return nextU32(r) / 4294967296;
}

/** Entier dans [min, max] inclus. */
export function randInt(r: RngState, min: number, max: number): number {
  return min + (nextU32(r) % (max - min + 1));
}

export function chance(r: RngState, p: number): boolean {
  return rand(r) < p;
}

export function pick<T>(r: RngState, arr: readonly T[]): T {
  return arr[nextU32(r) % arr.length]!;
}
