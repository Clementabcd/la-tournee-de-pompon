import * as THREE from 'three';
import { COLORS } from '../config/colors';
import type { DecorKind } from '../config/levels';
import { pick, type Rng } from '../core/rng';
import { TAU } from '../core/sphere';
import {
  at,
  bake,
  ball,
  box,
  cone,
  cyl,
  glow,
  group,
  lightPool,
  lit,
  mesh,
  PAINTED,
  ring,
  rot,
  starGeometry,
} from './toolkit';

type Profile = [number, number][];
const lathe = (pts: Profile, c: string, y: number, s = 1) =>
  mesh(
    new THREE.LatheGeometry(
      pts.map(([a, b]) => new THREE.Vector2(a, b)),
      22,
    ),
    c,
    0,
    y,
    0,
    s,
  );
const SKIRT: Profile = [
  [0, 0],
  [0.55, 0.02],
  [1, -0.08],
  [1.02, 0.02],
  [0.8, 0.28],
  [0.45, 0.75],
  [0.12, 1.18],
  [0, 1.24],
];
const CAP: Profile = [
  [0.72, 0.4],
  [0.76, 0.38],
  [0.68, 0.56],
  [0.42, 0.86],
  [0.14, 1.22],
  [0, 1.3],
];

export function gift(color: number) {
  const c = COLORS[color].hex,
    r = '#fff4dc';
  const g = group(
    box(0.72, 0.56, 0.72, 0.07, c, 0, 0.28),
    box(0.78, 0.13, 0.78, 0.05, c, 0, 0.56),
    box(0.15, 0.66, 0.8, 0.03, r, 0, 0.315),
    box(0.8, 0.66, 0.15, 0.03, r, 0, 0.315),
    ball(r, 0.075, 0, 0.68, 0),
  );
  for (const s of [-1, 1])
    g.add(
      rot(mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 16), r, s * 0.14, 0.74, 0, 1.1, 0.8, 1), 0, 0, s * 0.4),
    );
  return bake(g);
}
export function mug() {
  const g = group(
    cyl('#e8374a', 0.34, 0.28, 0.5, 0, 0.3, 0, 22),
    cyl('#fff4dc', 0.35, 0.345, 0.1, 0, 0.42, 0, 22),
    cyl('#6b3a22', 0.3, 0.3, 0.02, 0, 0.555, 0, 22),
    ring('#e8374a', 0.15, 0.05, 0.38, 0.3, 0),
  );
  g.add(
    box(0.16, 0.13, 0.16, 0.04, '#fffaf5', -0.08, 0.6, 0.06),
    rot(box(0.15, 0.13, 0.15, 0.04, '#ffd7de', 0.1, 0.6, -0.05), 0, 0.6),
  );
  return bake(g).add(at(glow('#ffb37a', 2.2, 0.5), 0, 0.5, 0));
}
export function bell() {
  const g = group(
    lathe(
      [
        [0.42, 0],
        [0.44, 0.06],
        [0.33, 0.16],
        [0.28, 0.42],
        [0.2, 0.6],
        [0, 0.66],
      ],
      '#f7c23c',
      0.12,
    ),
    ball('#c98a1b', 0.1, 0, 0.12, 0),
    ring('#f7c23c', 0.08, 0.03, 0, 0.84, 0),
    ball('#e8374a', 0.07, 0, 0.72, 0.16),
  );
  for (const s of [-1, 1])
    g.add(rot(ball('#e8374a', 0.13, s * 0.15, 0.75, 0.13, 1.3, 0.8, 0.5), 0, 0, s * 0.35));
  return bake(g).add(at(glow('#ffe27a', 2.4, 0.55), 0, 0.5, 0));
}

function pine(c: string, size: number) {
  const g = group(cyl('#7a4a2e', 0.17, 0.22, 0.7, 0, 0.2, 0));
  for (const [s, y] of [
    [1.12, 0.55],
    [0.88, 1.3],
    [0.62, 1.98],
  ])
    g.add(lathe(SKIRT, c, y, s), lathe(CAP, '#ffffff', y, s));
  g.scale.setScalar(size);
  return g;
}
function snowman() {
  const g = group(
    ball('#ffffff', 0.72, 0, 0.55, 0),
    ball('#ffffff', 0.52, 0, 1.4, 0),
    ball('#ffffff', 0.39, 0, 2.05, 0),
    rot(cone('#f58a2e', 0.075, 0.4, 0, 2.03, 0.52, 10), Math.PI / 2),
  );
  for (const s of [-1, 1])
    g.add(
      ball('#2b2b3a', 0.055, s * 0.14, 2.14, 0.35),
      rot(cyl('#7a4a2e', 0.035, 0.045, 0.8, s * 0.75, 1.55, 0, 6), 0, 0, -s * 1.1),
    );
  for (const y of [1.2, 1.42, 1.62]) g.add(ball('#2b2b3a', 0.055, 0, y, 0.5));
  g.add(
    rot(ring('#2f9e5b', 0.33, 0.1, 0, 1.78, 0), Math.PI / 2),
    mesh(new THREE.SphereGeometry(0.38, 18, 10, 0, TAU, 0, 1.5), '#e8374a', 0, 2.2, 0),
    ball('#fff4dc', 0.13, 0, 2.64, 0),
  );
  return g;
}
const lamp = () =>
  group(
    cyl('#38435f', 0.22, 0.28, 0.25, 0, 0.1, 0),
    cyl('#38435f', 0.06, 0.08, 2.4, 0, 1.3, 0),
    box(0.42, 0.5, 0.42, 0.08, lit('#ffd98a'), 0, 2.7),
    rot(cone('#38435f', 0.4, 0.3, 0, 3.08, 0, 4), 0, Math.PI / 4),
    ball('#ffffff', 0.19, 0, 3.16, 0, 1.3, 0.6, 1.3),
    ring('#2f9e5b', 0.2, 0.06, 0, 2.2, 0.1),
    ball('#e8374a', 0.07, 0, 2.03, 0.14),
  );
export const lampLight = () =>
  group(at(glow('#ffcf80', 2.4, 0.75), 0, 2.7, 0), lightPool('#ffc268', 2.8, 0.6));

class Portion extends THREE.Curve<THREE.Vector3> {
  constructor(
    private whole: THREE.Curve<THREE.Vector3>,
    private from: number,
    private to: number,
  ) {
    super();
  }
  override getPoint(t: number, v = new THREE.Vector3()) {
    return this.whole.getPoint(this.from + (this.to - this.from) * t, v);
  }
}
function cane(c: string, size: number) {
  const pts: THREE.Vector3[] = [],
    N = 15,
    g = group();
  for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(0, i * 0.25, 0));
  for (let i = 1; i <= 8; i++) {
    const a = Math.PI - ((i * Math.PI) / 8) * 1.05;
    pts.push(new THREE.Vector3(0.42 + Math.cos(a) * 0.42, 2 + Math.sin(a) * 0.42, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts),
    end = curve.getPoint(1);
  for (let i = 0; i < N; i++)
    g.add(
      mesh(
        new THREE.TubeGeometry(new Portion(curve, i / N, (i + 1) / N), 3, 0.13, 10),
        i % 2 ? '#ffffff' : c,
      ),
    );
  g.add(ball(c, 0.13, end.x, end.y, end.z));
  g.scale.setScalar(size);
  return g;
}
function lolly(c: string) {
  const g = group(
      cyl('#ffffff', 0.07, 0.07, 2, 0, 0.9, 0),
      rot(cyl(c, 0.72, 0.72, 0.24, 0, 2.3, 0, 28), Math.PI / 2),
    ),
    p: THREE.Vector3[] = [];
  for (let i = 0; i <= 50; i++) {
    const a = i * 0.36,
      r = 0.04 + i * 0.0125;
    p.push(new THREE.Vector3(Math.cos(a) * r, 2.3 + Math.sin(a) * r, 0));
  }
  for (const s of [-1, 1])
    g.add(
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 90, 0.055, 6), '#ffffff', 0, 0, s * 0.12),
    );
  return g;
}
function crystal(rnd: Rng) {
  const g = group();
  for (let i = 0; i < 4; i++) {
    const h = 0.8 + rnd() * 1.3,
      a = i * 1.7;
    g.add(
      rot(
        cyl(i % 2 ? '#a5e4ff' : '#d8f6ff', 0.02, 0.3, h, Math.cos(a) * 0.32, h * 0.4, Math.sin(a) * 0.32, 5),
        Math.sin(a) * 0.35,
        0,
        -Math.cos(a) * 0.35,
      ),
    );
  }
  return g;
}
const gumdrop = (c: string) =>
  group(
    mesh(new THREE.SphereGeometry(0.55, 20, 12, 0, TAU, 0, Math.PI / 2), c, 0, 0, 0, 1, 1.4, 1),
    ball('#ffffff', 0.14, 0.1, 0.72, 0.05, 1.6, 0.5, 1.4),
  );
function igloo() {
  const g = group(
    mesh(new THREE.SphereGeometry(1.5, 26, 14, 0, TAU, 0, Math.PI / 2), '#eef7ff', 0, -0.1, 0),
    rot(cyl('#dcedfc', 0.72, 0.72, 1.1, 0, 0.1, 1.35, 22), Math.PI / 2),
    rot(cyl('#34507e', 0.52, 0.52, 1.14, 0, 0.1, 1.36, 22), Math.PI / 2),
  );
  for (const a of [0.55, 0.95, 1.3])
    g.add(rot(ring('#b5d3ee', 1.5 * Math.sin(a), 0.025, 0, 1.5 * Math.cos(a) - 0.1, 0), Math.PI / 2));
  return g;
}
/** Bonhomme en pain d'épices. */
function cookie(button: string) {
  const dough = '#b56a35',
    icing = '#fff4e2';
  const g = group(ball(dough, 0.44, 0, 1.72, 0, 1, 1, 0.42), ball(dough, 0.46, 0, 0.95, 0, 1, 1.2, 0.4));
  for (const s of [-1, 1])
    g.add(
      rot(ball(dough, 0.2, s * 0.5, 1.18, 0, 1.9, 0.9, 0.85), 0, 0, s * 0.35),
      rot(ball(dough, 0.22, s * 0.25, 0.3, 0, 0.95, 1.9, 0.8), 0, 0, s * 0.18),
      ball('#3a2018', 0.055, s * 0.15, 1.8, 0.17),
      rot(box(0.06, 0.22, 0.06, 0.025, icing, s * 0.72, 1.25, 0.14), 0, 0, s * 0.35),
      rot(box(0.3, 0.06, 0.06, 0.025, icing, s * 0.29, 0.22, 0.15), 0, 0, s * 0.18),
    );
  g.add(
    rot(ring(icing, 0.16, 0.03, 0, 1.66, 0.17, Math.PI), 0, 0, Math.PI),
    ball(button, 0.07, 0, 1.18, 0.18),
    ball(button, 0.07, 0, 0.92, 0.19),
  );
  return g;
}

const SWEETS = ['#ff6f91', '#ffb347', '#6fd0c0', '#b98cf0', '#ff5a5a'];
export const DECOR: Record<DecorKind, (rnd: Rng, greens: string[]) => THREE.Group> = {
  igloo: igloo,
  lamp: lamp,
  snowman: snowman,
  lolly: (r) => lolly(pick(SWEETS, r)),
  cane: (r) => cane(pick(['#e8374a', '#e8374a', '#2f9e5b'], r), 0.8 + r() * 0.5),
  crystal: crystal,
  cookie: (r) => cookie(pick(SWEETS, r)),
  pine: (r, greens) => pine(pick(greens, r), 0.75 + r() * 0.5),
  gum: (r) => gumdrop(pick(SWEETS, r)),
};

export function house(color: number) {
  const c = COLORS[color].hex,
    wall = ['#ffe9cf', '#e9f2ff', '#fff0c9', '#e6f5df', '#f3e6fb'][color],
    wood = '#8a5636',
    light = lit('#ffd77a');
  const gable = new THREE.Shape();
  gable.moveTo(-1.45, 0);
  gable.lineTo(1.45, 0);
  gable.lineTo(0, 1.5);
  const g = group(
    box(3, 2.5, 2.7, 0.16, wall, 0, 0.95),
    mesh(new THREE.ExtrudeGeometry(gable, { depth: 2.6, bevelEnabled: false }), wall, 0, 2.05, -1.3),
  );
  const slope = Math.atan2(1.6, 1.75),
    L = 2.55,
    bulbs = ['#ff5a5a', '#ffd54a', '#5fd38a', '#6cb8ff'];
  for (const s of [-1, 1]) {
    g.add(
      rot(box(L, 0.22, 3.3, 0.1, c, s * 0.93, 2.78), 0, 0, -s * slope),
      rot(box(L * 0.56, 0.22, 3.36, 0.1, '#ffffff', s * 0.55, 3.3), 0, 0, -s * slope),
    );
    for (const z of [-1.1, -0.35, 0.4, 1.1])
      g.add(ball('#ffffff', 0.24, s * (1.13 + 0.12 * Math.sin(z * 5)), 2.72, z, 1.1, 0.7, 1.4));
    g.add(
      box(0.72, 0.78, 0.1, 0.04, wood, s * 0.92, 1.25, 1.34),
      box(0.56, 0.62, 0.1, 0.03, light, s * 0.92, 1.25, 1.37),
      box(0.06, 0.62, 0.12, 0.02, wood, s * 0.92, 1.25, 1.38),
      box(0.56, 0.06, 0.12, 0.02, wood, s * 0.92, 1.25, 1.38),
      box(0.86, 0.14, 0.24, 0.06, '#ffffff', s * 0.92, 0.86, 1.42),
      box(0.1, 0.62, 0.6, 0.03, light, s * 1.49, 1.25, 0),
    );
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      g.add(
        ball(
          lit(bulbs[(k + (s > 0 ? 2 : 0)) % 4]),
          0.085,
          s * (0.12 + t * 1.68),
          3.72 - t * 1.62 - Math.sin(t * Math.PI * 2.5) ** 2 * 0.1,
          1.68,
        ),
      );
    }
  }
  g.add(
    box(0.95, 1.6, 0.16, 0.07, wood, 0, 0.72, 1.34),
    box(0.76, 1.44, 0.16, 0.06, c, 0, 0.7, 1.4),
    ball('#ffd77a', 0.06, 0.24, 0.7, 1.5),
    ring('#2f9e5b', 0.2, 0.065, 0, 1.1, 1.52),
    ball('#e8374a', 0.065, 0, 0.92, 1.57),
  );
  g.add(
    box(0.55, 1.3, 0.55, 0.05, '#b3543f', 0.85, 3.5, -0.6),
    box(0.7, 0.2, 0.7, 0.09, '#ffffff', 0.85, 4.15, -0.6),
    ball(light, 0.24, 0, 2.75, 1.27, 1, 1, 0.4),
    box(1.4, 0.16, 0.7, 0.07, '#c9b8a8', 0, 0.06, 1.75),
  );
  return bake(g).add(at(lightPool('#ffc268', 3.4, 0.5), 0, 0.12, 1.6));
}

/** Grand sapin : ses boules s'allument au fil des livraisons. */
export class BigTree extends THREE.Group {
  private leaves: THREE.MeshStandardMaterial;
  private bulbs: THREE.InstancedMesh;
  private bulbCount: number;
  private star = at(
    new THREE.Mesh(starGeometry(0.62, 0.22), new THREE.MeshBasicMaterial({ color: '#8b7d62' })),
    0,
    7.75,
    0,
  );
  private halo = at(glow('#ffe08a', 7, 0), 0, 7.75, 0);
  private light = lightPool('#ffc873', 7, 0);
  private static ON = ['#ff5252', '#ffd34d', '#58e08c', '#64baff', '#ff8ed0'].map((c) => new THREE.Color(c));
  private static OFF = new THREE.Color('#5d6f78');
  constructor() {
    super();
    const tiers = [
        [2.9, 1.2],
        [2.35, 3],
        [1.75, 4.6],
        [1.1, 6],
      ],
      g = group(cyl('#7a4a2e', 0.5, 0.7, 1.6, 0, 0.5, 0)),
      spots: Profile3 = [];
    for (const [s, y] of tiers) {
      g.add(lathe(SKIRT, '#1f7a4f', y, s), lathe(CAP, '#ffffff', y, s));
      const n = Math.round(s * 5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + s;
        spots.push([Math.cos(a) * s, y + 0.02 + Math.sin(i * 2.1) * 0.05, Math.sin(a) * s]);
      }
    }
    const body = bake(g);
    this.leaves = PAINTED.clone();
    this.leaves.userData = {};
    this.leaves.transparent = true;
    (body.children[0] as THREE.Mesh).material = this.leaves;
    this.bulbCount = spots.length;
    this.bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.2, 14, 10),
      new THREE.MeshBasicMaterial(),
      this.bulbCount,
    );
    spots.forEach((p, i) => {
      this.bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p));
      this.bulbs.setColorAt(i, BigTree.OFF);
    });
    this.add(body, this.bulbs, this.star, this.halo, this.light);
  }
  get opacity() {
    return this.leaves.opacity;
  }
  set opacity(v: number) {
    this.leaves.opacity = v;
  }
  /** progress va de 0 (éteint) à 1 (tout est allumé, étoile comprise). */
  setLit(progress: number, time: number) {
    const c = new THREE.Color(),
      full = progress >= 1;
    for (let i = 0; i < this.bulbCount; i++)
      this.bulbs.setColorAt(
        i,
        i < progress * this.bulbCount
          ? c.copy(BigTree.ON[i % 5]).multiplyScalar(0.8 + 0.3 * Math.sin(time * 4 + i * 1.7))
          : BigTree.OFF,
      );
    this.bulbs.instanceColor!.needsUpdate = true;
    this.light.material.opacity = Math.min(1, progress) * 0.5;
    this.star.material.color.set(full ? '#ffe27a' : '#8b7d62');
    this.star.rotation.y = time * 0.8;
    this.halo.material.opacity = full ? 0.85 : 0;
  }
}
type Profile3 = [number, number, number][];
