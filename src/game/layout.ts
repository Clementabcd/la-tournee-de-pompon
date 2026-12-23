import { Vector3 } from 'three';
import { SUGAR_COUNT, type DecorKind, type LevelDef } from '../config/levels';
import { mulberry32, type Rng } from '../core/rng';
import { gap, randomDirection, slide, tangent, TAU, toward } from '../core/sphere';

/** Obstacle circulaire : centre, rayon, hauteur à franchir. */
export interface Solid {
  n: Vector3;
  r: number;
  h: number;
}
export interface Layout {
  R: number;
  start: Vector3;
  houses: { color: number; n: Vector3; forward: Vector3; villager: Vector3 }[];
  ponds: { n: Vector3; r: number }[];
  decor: { kind: DecorKind; n: Vector3; forward: Vector3 }[];
  sweets: { n: Vector3; forward: Vector3; order: number }[];
  solids: Solid[];
}
export const TREE = new Vector3(0, 1, 0);
export const DECOR_SIZE: Record<DecorKind, { r: number; h: number }> = {
  igloo: { r: 1.7, h: 3 },
  lamp: { r: 0.3, h: 3 },
  snowman: { r: 0.75, h: 3 },
  lolly: { r: 0.3, h: 3 },
  cane: { r: 0.3, h: 3 },
  crystal: { r: 0.7, h: 3 },
  cookie: { r: 0.5, h: 2.4 },
  pine: { r: 0.9, h: 3 },
  gum: { r: 0.6, h: 0.8 },
};
/** Les plus encombrants d'abord : ils sont les plus difficiles à caser. */
const ORDER: DecorKind[] = ['igloo', 'lamp', 'cookie', 'snowman', 'lolly', 'cane', 'crystal', 'pine', 'gum'];

/** Dispose maisons, lacs, décor et étoiles en sucre, sans rien afficher. */
export function createLayout(level: LevelDef, seed: number): Layout {
  const { R } = level,
    rnd = mulberry32(seed);
  const taken: { n: Vector3; r: number }[] = [{ n: TREE, r: 4.6 }];
  const solids: Solid[] = [{ n: TREE, r: 1.5, h: 9 }];
  const start = new Vector3(0, Math.cos(7 / R), Math.sin(7 / R));
  taken.push({ n: start, r: 2.5 });
  const clearance = (n: Vector3) => Math.min(...taken.map((t) => gap(t.n, n, R) - t.r));
  const claim = (r: number, tries: number): Vector3 | null => {
    for (let k = 0; k < tries; k++) {
      const n = randomDirection(rnd);
      if (clearance(n) > r) {
        taken.push({ n, r });
        return n;
      }
    }
    return null;
  };

  const houses = level.colors.map((color, k) => {
    const n = k === 0 ? firstHouse(rnd, clearance) : farthest(rnd, clearance);
    taken.push({ n, r: 4.4 });
    const forward = toward(n, k === 0 ? start : TREE);
    const side = new Vector3().crossVectors(n, forward),
      villager = n.clone();
    slide(villager, side.multiplyScalar(0.75).add(forward).normalize(), 2.9, R);
    solids.push({ n, r: 1.85, h: 4 }, { n: villager, r: 0.45, h: 1.2 });
    return { color, n, forward, villager };
  });

  const ponds: Layout['ponds'] = [];
  for (let k = 0; k < level.ponds; k++) {
    const r = 2 + rnd() * 1.3,
      n = claim(r + 0.4, 300);
    if (n) ponds.push({ n, r });
  }

  const decor: Layout['decor'] = [];
  for (const kind of ORDER)
    for (let k = 0; k < (level.decor[kind] ?? 0); k++) {
      const { r, h } = DECOR_SIZE[kind],
        n = claim(r + 0.75, 80);
      if (!n) break;
      decor.push({ kind, n, forward: tangent(n).applyAxisAngle(n, rnd() * TAU) });
      solids.push({ n, r, h });
    }

  // Étoiles par lignes de 5 ; si la place manque, une par une.
  const sweets: Layout['sweets'] = [];
  for (let guard = 0; sweets.length < SUGAR_COUNT && guard < 4000; guard++) {
    const n = randomDirection(rnd),
      f = tangent(n).applyAxisAngle(n, rnd() * TAU),
      line: Vector3[] = [];
    for (let k = 0; k < (guard < 700 ? 5 : 1); k++) {
      line.push(n.clone());
      slide(n, f, 1.7, R, f);
    }
    const blocked = line.some(
      (q) => solids.some((s) => gap(s.n, q, R) < s.r + 0.8) || sweets.some((s) => gap(s.n, q, R) < 1.5),
    );
    if (blocked || sweets.length + line.length > SUGAR_COUNT) continue;
    line.forEach((q, order) => sweets.push({ n: q, forward: tangent(q), order }));
  }
  return { R, start, houses, ponds, decor, sweets, solids };
}
/** Première maison visible dès le départ, pour comprendre le but tout de suite. */
function firstHouse(rnd: Rng, clearance: (n: Vector3) => number): Vector3 {
  for (let t = 0; t < 2000; t++) {
    const n = randomDirection(rnd),
      d = clearance(n);
    if (n.z > 0.3 && n.y > 0.1 && d > 3.6 && d < 7) return n;
  }
  return farthest(rnd, clearance);
}
function farthest(rnd: Rng, clearance: (n: Vector3) => number): Vector3 {
  let best = randomDirection(rnd),
    most = clearance(best);
  for (let t = 0; t < 400; t++) {
    const n = randomDirection(rnd),
      d = clearance(n);
    if (d > most) {
      most = d;
      best = n;
    }
  }
  return best;
}
