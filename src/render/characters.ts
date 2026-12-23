import * as THREE from 'three';
import type { HatId, Outfit } from '../config/outfits';
import { TAU } from '../core/sphere';
import {
  at,
  bake,
  ball,
  box,
  cone,
  cyl,
  dispose,
  glow,
  group,
  lit,
  mesh,
  ring,
  rot,
  starGeometry,
} from './toolkit';

const SIDES = [-1, 1];

function addFace(g: THREE.Group, y: number, z: number, w: number) {
  for (const s of SIDES) {
    g.add(
      ball('#2b1a1a', 0.078, s * w, y, z, 1, 1.25, 0.6),
      ball(lit('#ffffff'), 0.026, s * w + 0.022, y + 0.04, z + 0.05),
    );
    g.add(ball('#ff9d9d', 0.085, s * (w + 0.13), y - 0.15, z - 0.05, 1, 0.65, 0.4));
  }
}
const scarf = (c: string, y: number) =>
  group(
    rot(mesh(new THREE.TorusGeometry(0.3, 0.105, 10, 22), c, 0, y, 0, 1, 1, 1.1), Math.PI / 2),
    rot(box(0.17, 0.42, 0.1, 0.045, c, 0.2, y - 0.2, 0.33), -0.25, 0, 0.15),
  );

/** Chapeaux, dans le repère de la tête (sommet du crâne vers y = 0,85). */
function hat(id: HatId): THREE.Group {
  const g = group();
  const brim = (c: string, r = 0.3) =>
    rot(mesh(new THREE.TorusGeometry(r, 0.09, 10, 24), c, 0, 0.74, -0.02), Math.PI / 2);
  switch (id) {
    case 'santa':
      g.add(
        brim('#fff8ea'),
        rot(cone('#e02f44', 0.31, 0.5, 0, 0.98, -0.03, 20), -0.12, 0, 0.1),
        rot(cone('#e02f44', 0.13, 0.32, 0.12, 1.2, -0.06), -0.2, 0, -1.1),
        ball('#fff8ea', 0.11, 0.28, 1.2, -0.08),
      );
      break;
    case 'elf':
      g.add(
        brim('#f5b021'),
        rot(cone('#2f9e5b', 0.31, 0.7, 0, 1.08, -0.03, 20), -0.1),
        ball('#f5b021', 0.09, 0, 1.44, -0.07),
      );
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        g.add(ball('#e8374a', 0.055, Math.cos(a) * 0.37, 0.68, Math.sin(a) * 0.37));
      }
      break;
    case 'muffs':
      g.add(mesh(new THREE.TorusGeometry(0.53, 0.05, 8, 26, Math.PI), '#3f6fb0', 0, 0.4, 0));
      for (const s of SIDES)
        g.add(
          ball('#8fd0ff', 0.19, s * 0.54, 0.36, 0.02, 0.7, 1, 1),
          ball('#ffffff', 0.12, s * 0.63, 0.36, 0.02, 0.6, 1, 1),
        );
      break;
    case 'top':
      g.add(
        cyl('#2e3a58', 0.42, 0.42, 0.06, 0, 0.8, 0, 24),
        cyl('#2e3a58', 0.27, 0.25, 0.44, 0, 1.03, 0, 24),
        cyl('#e8374a', 0.262, 0.262, 0.1, 0, 0.89, 0, 24),
      );
      break;
    case 'holly':
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        g.add(
          rot(
            ball(
              i % 2 ? '#2f9e5b' : '#23804a',
              0.11,
              Math.cos(a) * 0.35,
              0.72,
              Math.sin(a) * 0.35,
              1.5,
              0.6,
              0.8,
            ),
            0,
            -a,
            0.4,
          ),
        );
        if (i % 3 === 0) g.add(ball('#e8374a', 0.06, Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4));
      }
      break;
    case 'crown':
      g.add(cyl('#f7c23c', 0.31, 0.29, 0.16, 0, 0.82, 0, 24));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        g.add(
          cone('#f7c23c', 0.1, 0.24, Math.cos(a) * 0.23, 0.99, Math.sin(a) * 0.23, 8),
          ball(i % 2 ? '#e8374a' : '#3f8ff0', 0.05, Math.cos(a) * 0.31, 0.83, Math.sin(a) * 0.31),
        );
      }
      break;
    case 'halo':
      g.add(rot(ring(lit('#ffe27a'), 0.36, 0.035, 0, 1.12, 0), Math.PI / 2));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        g.add(
          rot(
            mesh(starGeometry(0.1, 0.05), lit('#ffd34d'), Math.cos(a) * 0.36, 1.12, Math.sin(a) * 0.36),
            0,
            -a + Math.PI / 2,
          ),
        );
      }
      break;
    case 'none':
  }
  return g;
}

export interface PomponPose {
  time: number;
  walk: number;
  pace: number;
  airborne: boolean;
  squash: number;
  dizzy: boolean;
  flip: number;
  carrying: boolean;
  dancing?: boolean;
}

export class Pompon extends THREE.Group {
  readonly stack = new THREE.Group();
  sparkles = false;
  private body = new THREE.Group();
  private head: THREE.Group;
  private nose: THREE.Sprite;
  private limbs: Record<'legL' | 'legR' | 'armL' | 'armR', THREE.Group>;
  private clothes: { onBody: THREE.Group; onHead: THREE.Group } | null = null;

  constructor() {
    super();
    const fur = '#a9683c',
      light = '#f2d3ae',
      dark = '#6b4028';
    const torso = bake(
      group(
        ball(fur, 0.42, 0, 0.66, 0, 1, 1.06, 0.92),
        ball(light, 0.3, 0, 0.62, 0.17, 1, 1.1, 0.85),
        ball('#fff6ea', 0.13, 0, 0.55, -0.4),
      ),
    );
    const h = group(
      ball(fur, 0.5, 0, 0.38, 0, 1.04, 0.96, 0.95),
      ball(light, 0.27, 0, 0.22, 0.35, 1.15, 0.82, 0.85),
      box(0.13, 0.025, 0.03, 0.012, '#8a4a3a', 0, 0.1, 0.575),
    );
    addFace(h, 0.43, 0.435, 0.2);
    h.add(ball(lit('#ff3b3f'), 0.125, 0, 0.31, 0.6), ball(lit('#ffc9c2'), 0.035, 0.035, 0.36, 0.7));
    for (const s of SIDES) {
      h.add(
        rot(ball(fur, 0.15, s * 0.55, 0.52, -0.05, 1.5, 0.75, 0.5), 0, 0, s * 0.35),
        rot(ball('#f0b5a0', 0.1, s * 0.56, 0.52, 0.02, 1.4, 0.6, 0.4), 0, 0, s * 0.35),
      );
      const horn = (pts: [number, number][]) =>
        mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x * s, y, 0))),
            8,
            0.055,
            8,
          ),
          dark,
        );
      h.add(
        horn([
          [0.24, 0.78],
          [0.36, 1.02],
          [0.42, 1.3],
        ]),
        horn([
          [0.35, 1],
          [0.5, 1.08],
          [0.6, 1.24],
        ]),
        ball(dark, 0.058, s * 0.42, 1.3, 0),
        ball(dark, 0.058, s * 0.6, 1.24, 0),
      );
    }
    this.head = at(bake(h), 0, 0.98, 0);
    this.nose = at(glow('#ff5a4a', 1, 0.6), 0, 0.31, 0.72);
    this.head.add(this.nose);
    const limb = (x: number, y: number, z: number, r: number, l: number) =>
      at(
        bake(
          group(
            mesh(new THREE.CapsuleGeometry(r, l, 4, 10), fur, 0, -l / 2, 0),
            ball(dark, r * 1.18, 0, -l, 0.03, 1, 0.8, 1.15),
          ),
        ),
        x,
        y,
        z,
      );
    this.limbs = {
      legL: limb(-0.19, 0.36, 0, 0.13, 0.22),
      legR: limb(0.19, 0.36, 0, 0.13, 0.22),
      armL: limb(-0.4, 0.86, 0.03, 0.1, 0.26),
      armR: limb(0.4, 0.86, 0.03, 0.1, 0.26),
    };
    this.body.add(torso, this.head, ...Object.values(this.limbs), this.stack);
    this.add(this.body);
  }
  wear(o: Outfit) {
    if (this.clothes)
      for (const g of Object.values(this.clothes)) {
        g.removeFromParent();
        dispose(g);
      }
    this.clothes = { onBody: bake(scarf(o.scarf, 0.98)), onHead: bake(hat(o.hat)) };
    this.body.add(this.clothes.onBody);
    this.head.add(this.clothes.onHead);
    this.stack.position.y = 1.86 + o.lift;
    this.sparkles = o.hat === 'halo';
  }
  pose(p: PomponPose) {
    const { legL, legR, armL, armR } = this.limbs,
      t = p.time,
      w = Math.sin(p.walk) * p.pace;
    legL.rotation.x = p.airborne ? 0.7 : w * 1.05;
    legR.rotation.x = p.airborne ? -0.5 : -w * 1.05;
    const raised = p.carrying ? -2.55 : p.airborne ? -2.4 : 0,
      wave = p.dancing ? Math.sin(t * 12) * 0.3 : 0;
    armL.rotation.set(p.dancing ? -2.6 + wave : raised || -w * 0.9, 0, -0.35);
    armR.rotation.set(p.dancing ? -2.6 - wave : raised || w * 0.9, 0, 0.35);
    this.body.position.y = Math.abs(Math.cos(p.walk)) * 0.1 * p.pace + Math.sin(t * 2.6) * 0.012;
    this.body.scale.set(1 + p.squash * 0.2, 1 - p.squash * 0.24, 1 + p.squash * 0.2);
    this.body.rotation.set(p.pace * 0.12, (p.dizzy ? t * 16 : 0) + p.flip * TAU, w * 0.06);
    this.head.rotation.set(-p.pace * 0.08 + Math.sin(t * 1.7) * 0.03, 0, Math.sin(t * 1.3) * 0.05 + w * 0.04);
    this.nose.material.opacity = 0.5 + 0.2 * Math.sin(t * 5);
    this.stack.children.forEach((g, i) => {
      g.position.set(Math.sin(t * 7 + i) * 0.035 * (i + 1) * (0.3 + p.pace), i * 0.56, 0);
      g.rotation.set(0, i * 0.35, Math.sin(t * 6 + i * 0.8) * 0.05 * (0.3 + p.pace));
    });
  }
}

const FOLK = [
  { fur: '#f7efe8', belly: '#ffffff', ear: 'long', beak: false, scarf: '#e8374a' },
  { fur: '#3a4a66', belly: '#ffffff', ear: 'none', beak: true, scarf: '#2f7de0' },
  { fur: '#e98238', belly: '#fff1df', ear: 'point', beak: false, scarf: '#f5b021' },
  { fur: '#c79663', belly: '#f6dfc0', ear: 'round', beak: false, scarf: '#2f9e5b' },
  { fur: '#b9bccb', belly: '#f3f3f8', ear: 'point', beak: false, scarf: '#9a55d0' },
];
/** Lapin, pingouin, renard, ours ou chat, selon la couleur de la maison. */
export function villager(color: number) {
  const o = FOLK[color];
  const g = group(
    ball(o.fur, 0.42, 0, 0.5, 0, 1, 1.08, 0.92),
    ball(o.belly, 0.32, 0, 0.47, 0.15, 1, 1.1, 0.85),
    scarf(o.scarf, 0.86),
    ball(o.fur, 0.46, 0, 1.2, 0, 1.06, 0.95, 0.95),
  );
  if (o.beak)
    g.add(
      ball(o.belly, 0.36, 0, 1.15, 0.14, 1.05, 0.9, 0.9),
      rot(cone('#f59a23', 0.1, 0.2, 0, 1.1, 0.53, 12), Math.PI / 2),
    );
  else
    g.add(
      ball(o.belly, 0.2, 0, 1.06, 0.33, 1.15, 0.8, 0.8),
      ball('#4a2c2c', 0.06, 0, 1.13, 0.5, 1.2, 0.8, 0.8),
    );
  addFace(g, 1.25, 0.41, 0.18);
  for (const s of SIDES) {
    if (o.ear === 'long')
      g.add(
        rot(ball(o.fur, 0.13, s * 0.18, 1.85, 0, 1, 2.7, 0.7), 0, 0, -s * 0.14),
        rot(ball('#ffb9b9', 0.08, s * 0.18, 1.85, 0.065, 1, 2.9, 0.6), 0, 0, -s * 0.14),
      );
    if (o.ear === 'round')
      g.add(
        ball(o.fur, 0.17, s * 0.34, 1.58, 0, 1, 1, 0.6),
        ball('#f0b59a', 0.1, s * 0.34, 1.58, 0.07, 1, 1, 0.5),
      );
    if (o.ear === 'point')
      g.add(
        rot(
          mesh(new THREE.ConeGeometry(0.17, 0.36, 14), o.fur, s * 0.28, 1.66, 0, 1, 1, 0.6),
          0,
          0,
          -s * 0.25,
        ),
        rot(
          mesh(new THREE.ConeGeometry(0.1, 0.24, 14), '#ffc7b5', s * 0.28, 1.64, 0.06, 1, 1, 0.5),
          0,
          0,
          -s * 0.25,
        ),
      );
    g.add(
      rot(ball(o.fur, 0.13, s * 0.42, 0.7, 0.08, 0.8, 1.7, 0.8), 0, 0, s * 0.7),
      ball(o.beak ? '#f59a23' : o.fur, 0.15, s * 0.19, 0.08, 0.12, 1, 0.6, 1.4),
    );
  }
  return bake(g);
}

/** Boule de neige grognonne : la boule roule, le visage reste droit. */
export class GrumpModel extends THREE.Group {
  readonly ball: THREE.Group;
  constructor() {
    super();
    const b = group(ball('#ffffff', 0.8, 0, 0, 0)),
      f = group();
    for (let i = 0; i < 16; i++) {
      const y = 1 - (2 * (i + 0.5)) / 16,
        r = Math.sqrt(1 - y * y),
        a = i * 2.4;
      b.add(
        ball(i % 2 ? '#dfeafc' : '#ffffff', 0.24, Math.cos(a) * r * 0.66, y * 0.66, Math.sin(a) * r * 0.66),
      );
    }
    for (const s of SIDES)
      f.add(
        ball('#26324d', 0.12, s * 0.27, 0.12, 0.8, 1, 1.25, 0.6),
        ball(lit('#ffffff'), 0.038, s * 0.27 + 0.03, 0.18, 0.87),
        rot(box(0.34, 0.1, 0.1, 0.045, '#26324d', s * 0.28, 0.36, 0.8), 0, 0, s * 0.42),
        ball('#ffa9b4', 0.1, s * 0.48, -0.08, 0.7, 1, 0.6, 0.5),
      );
    f.add(
      rot(cone('#f58a2e', 0.1, 0.42, 0, 0, 1, 12), Math.PI / 2),
      rot(ring('#26324d', 0.13, 0.03, 0, -0.32, 0.78, Math.PI), 0.1),
    );
    f.add(
      rot(
        group(
          cyl('#33405e', 0.5, 0.5, 0.07, 0, 0.78, 0),
          cyl('#33405e', 0.3, 0.34, 0.42, 0, 1, 0),
          cyl('#e8374a', 0.345, 0.35, 0.12, 0, 0.86, 0),
        ),
        0,
        0,
        -0.14,
      ),
    );
    this.ball = at(bake(b), 0, 0.8, 0);
    this.add(this.ball, at(bake(f), 0, 0.8, 0));
  }
}
