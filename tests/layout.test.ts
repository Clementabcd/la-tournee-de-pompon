import { describe, expect, it } from 'vitest';
import { endlessLevel, LEVELS, SUGAR_COUNT } from '../src/config/levels';
import { gap } from '../src/core/sphere';
import { createLayout } from '../src/game/layout';

const cases = [
  ...LEVELS.map((l, i) => ({ name: l.name, level: l, seed: 101 + i * 37 })),
  ...Array.from({ length: 12 }, (_, i) => ({
    name: `nuit infinie ${i}`,
    level: endlessLevel(LEVELS[i % LEVELS.length]),
    seed: 9000 + i * 7919,
  })),
];
describe.each(cases)('planète $name', ({ level, seed }) => {
  const p = createLayout(level, seed);
  it('a une maison par couleur et toutes ses étoiles', () => {
    expect(p.houses.map((h) => h.color)).toEqual(level.colors);
    expect(p.sweets).toHaveLength(SUGAR_COUNT);
  });
  it('laisse le départ et les étoiles accessibles', () => {
    for (const s of p.solids) {
      expect(gap(s.n, p.start, p.R)).toBeGreaterThan(s.r + 0.5);
      for (const q of p.sweets) expect(gap(s.n, q.n, p.R)).toBeGreaterThan(s.r + 0.42);
    }
  });
  it('sépare les maisons', () => {
    p.houses.forEach((a, i) =>
      p.houses.slice(i + 1).forEach((b) => expect(gap(a.n, b.n, p.R)).toBeGreaterThan(7)),
    );
  });
  it('est identique pour une même graine', () => {
    expect(createLayout(level, seed).houses[0].n.toArray()).toEqual(p.houses[0].n.toArray());
  });
});
