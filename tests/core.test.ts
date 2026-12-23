import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { TUNES } from '../src/audio/tunes';
import { LEVELS } from '../src/config/levels';
import { OUTFITS } from '../src/config/outfits';
import { mulberry32 } from '../src/core/rng';
import * as rules from '../src/core/rules';
import { emptySave, parseSave } from '../src/core/save';
import { gap, pushOut, randomDirection, slide, tangent, TAU } from '../src/core/sphere';

describe('déplacement sur la sphère', () => {
  it('revient au point de départ après un tour complet', () => {
    const rnd = mulberry32(1),
      n = randomDirection(rnd),
      start = n.clone(),
      dir = tangent(n);
    for (let i = 0; i < 360; i++) slide(n, dir, (TAU * 20) / 360, 20, dir);
    expect(gap(n, start, 20)).toBeLessThan(0.01);
    expect(Math.abs(dir.dot(n))).toBeLessThan(1e-6);
  });
  it('parcourt la distance demandée', () => {
    const n = new Vector3(0, 1, 0),
      from = n.clone();
    slide(n, new Vector3(1, 0, 0), 3, 18);
    expect(gap(n, from, 18)).toBeCloseTo(3, 5);
  });
  it('repousse hors des obstacles, même en plein centre', () => {
    const c = new Vector3(0, 1, 0),
      n = c.clone();
    expect(pushOut(n, c, 2, 18)).toBe(true);
    expect(gap(n, c, 18)).toBeGreaterThan(1.95);
    expect(pushOut(n, c, 1, 18)).toBe(false);
  });
});

describe('sauvegarde', () => {
  it.each([null, '', 'pas du json', '[]', 'null', '42', '{"version":2,"levels":"x","settings":null}'])(
    'résiste à %s',
    (raw) => {
      expect(parseSave(raw)).toEqual(emptySave());
    },
  );
  it('relit ce qu’elle écrit', () => {
    const s = emptySave();
    s.levels[1] = { stars: [1, 0, 1], best: 900 };
    s.outfit = 'elf';
    s.settings.quality = 'low';
    s.settings.music = 0;
    expect(parseSave(JSON.stringify(s))).toEqual(s);
  });
  it('convertit la version 1', () => {
    const s = parseSave('{"stars":[[1,1,0],[1,0,0]],"best":[500,700],"calm":true,"mute":true}');
    expect(s.levels[0]).toEqual({ stars: [1, 1, 0], best: 500 });
    expect(s.levels[1].best).toBe(700);
    expect(s.settings).toMatchObject({ calm: true, muted: true });
  });
  it('refuse les valeurs absurdes', () => {
    const s = parseSave(
      '{"version":2,"outfit":"pirate","levels":[{"stars":[9,"a",0],"best":-5}],"settings":{"music":12}}',
    );
    expect(s.outfit).toBe('classic');
    expect(s.levels[0]).toEqual({ stars: [1, 1, 0], best: 0 });
    expect(s.settings.music).toBe(1);
  });
});

describe('règles', () => {
  it('ouvre les planètes dans l’ordre, et la secrète avec des étoiles', () => {
    const s = emptySave(),
      secret = LEVELS.length - 1;
    expect([0, 1, secret].map((i) => rules.isUnlocked(s, i))).toEqual([true, false, false]);
    expect(rules.nextLevel(s)).toBe(0);
    for (let i = 0; i < secret; i++) s.levels[i].stars = [1, 0, 0];
    expect(rules.isUnlocked(s, secret)).toBe(false);
    expect(rules.nextLevel(s)).toBe(0);
    for (let i = 0; i < 4; i++) s.levels[i].stars = [1, 1, 1];
    expect(rules.isUnlocked(s, secret)).toBe(true);
    expect(rules.nextLevel(s)).toBe(secret);
  });
  it('fait monter la série puis la remet à un', () => {
    expect(rules.nextCombo(2, 3)).toBe(3);
    expect(rules.nextCombo(5, 3)).toBe(5);
    expect(rules.nextCombo(4, 0)).toBe(1);
  });
  it('donne une étoile par objectif et garde les anciennes', () => {
    expect(rules.goals(14, 1)).toEqual([1, 0, 0]);
    expect(rules.goals(15, 0)).toEqual([1, 1, 1]);
    expect(rules.mergeStars([1, 0, 0], [1, 1, 0])).toEqual([1, 1, 0]);
  });
  it('garde toutes les récompenses accessibles', () => {
    expect(Math.max(...OUTFITS.map((o) => o.need))).toBeLessThanOrEqual(LEVELS.length * 3);
    LEVELS.forEach((l) => expect(l.needStars ?? 0).toBeLessThanOrEqual((LEVELS.length - 1) * 3));
  });
});

describe('musiques', () => {
  it.each(Object.entries(TUNES))('%s : la mélodie dure autant que ses accords', (_, t) => {
    expect(t.notes.reduce((n, [, d]) => n + d, 0)).toBeCloseTo(t.chords.length * t.beats, 5);
  });
});
