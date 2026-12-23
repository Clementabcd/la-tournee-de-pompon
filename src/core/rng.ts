export type Rng = () => number;
/** Générateur pseudo-aléatoire déterministe : la même graine donne la même planète. */
export function mulberry32(seed: number): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <T>(list: readonly T[], rnd: Rng = Math.random): T =>
  list[Math.floor(rnd() * list.length)];
