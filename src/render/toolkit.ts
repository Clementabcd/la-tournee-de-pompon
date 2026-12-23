import * as THREE from 'three';
import { clamp, TAU } from '../core/sphere';
import { COLORS, SHAPES } from '../config/colors';

/* Petite boîte à outils pour modeler en code. Les ressources marquées « shared » survivent au changement de planète. */
const shared = <T extends { userData: Record<string, unknown> }>(o: T): T => {
  o.userData.shared = true;
  return o;
};

const standard = new Map<string, THREE.MeshStandardMaterial>();
const basic = new Map<string, THREE.MeshBasicMaterial>();
export function mat(color: string): THREE.MeshStandardMaterial {
  let m = standard.get(color);
  if (!m) standard.set(color, (m = shared(new THREE.MeshStandardMaterial({ color, roughness: 0.82 }))));
  return m;
}
/** Couleur lumineuse, insensible aux ombres. */
export function lit(color: string): THREE.MeshBasicMaterial {
  let m = basic.get(color);
  if (!m) basic.set(color, (m = shared(new THREE.MeshBasicMaterial({ color }))));
  return m;
}
export const PAINTED = shared(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
const PAINTED_LIT = shared(new THREE.MeshBasicMaterial({ vertexColors: true }));

export type Paint = string | THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
export function mesh(g: THREE.BufferGeometry, m: Paint, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
  const o = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
}
export function group(...children: THREE.Object3D[]) {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
}
export function rot<T extends THREE.Object3D>(o: T, x: number, y = 0, z = 0): T {
  o.rotation.set(x, y, z);
  return o;
}
export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}
export const ball = (c: Paint, r: number, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx) =>
  mesh(new THREE.SphereGeometry(r, 20, 14), c, x, y, z, sx, sy, sz);
export const cyl = (
  c: Paint,
  top: number,
  bottom: number,
  h: number,
  x: number,
  y: number,
  z: number,
  seg = 16,
) => mesh(new THREE.CylinderGeometry(top, bottom, h, seg), c, x, y, z);
export const cone = (c: Paint, r: number, h: number, x: number, y: number, z: number, seg = 14) =>
  mesh(new THREE.ConeGeometry(r, h, seg), c, x, y, z);
export const ring = (c: Paint, r: number, tube: number, x: number, y: number, z: number, arc = TAU) =>
  mesh(new THREE.TorusGeometry(r, tube, 8, 22, arc), c, x, y, z);

/** Boîte aux bords arrondis. */
export function box(w: number, h: number, d: number, r: number, c: Paint, x = 0, y = 0, z = 0) {
  const g = new THREE.BoxGeometry(w, h, d, 5, 5, 5),
    p = g.attributes.position,
    n = g.attributes.normal;
  const v = new THREE.Vector3(),
    core = new THREE.Vector3();
  const corner = (a: number, half: number) => {
    const t = a / (2 * half) + 0.5;
    return t < 0.41 ? -half + (r * t) / 0.4 : t > 0.59 ? half - (r * (1 - t)) / 0.4 : a;
  };
  for (let i = 0; i < p.count; i++) {
    v.set(corner(p.getX(i), w / 2), corner(p.getY(i), h / 2), corner(p.getZ(i), d / 2));
    core.set(
      clamp(v.x, r - w / 2, w / 2 - r),
      clamp(v.y, r - h / 2, h / 2 - r),
      clamp(v.z, r - d / 2, d / 2 - r),
    );
    v.sub(core).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, core.x + v.x * r, core.y + v.y * r, core.z + v.z * r);
  }
  return mesh(g, c, x, y, z);
}

/** Fusionne un groupe en un ou deux maillages peints par sommet : très peu d'appels de rendu. */
export function bake(root: THREE.Object3D): THREE.Group {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(),
    out = new THREE.Group(),
    matrix = new THREE.Matrix4();
  for (const glowing of [false, true]) {
    const P: number[] = [],
      N: number[] = [],
      C: number[] = [],
      I: number[] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.material instanceof THREE.MeshBasicMaterial !== glowing) return;
      const g = (o.geometry as THREE.BufferGeometry)
        .clone()
        .applyMatrix4(matrix.multiplyMatrices(inverse, o.matrixWorld));
      const p = g.attributes.position,
        n = g.attributes.normal,
        c = (o.material as THREE.MeshStandardMaterial).color,
        base = P.length / 3;
      for (let i = 0; i < p.count; i++) {
        P.push(p.getX(i), p.getY(i), p.getZ(i));
        N.push(n.getX(i), n.getY(i), n.getZ(i));
        C.push(c.r, c.g, c.b);
      }
      const count = g.index ? g.index.count : p.count;
      for (let i = 0; i < count; i++) I.push(base + (g.index ? g.index.getX(i) : i));
      g.dispose();
    });
    if (!P.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    const m = new THREE.Mesh(g, glowing ? PAINTED_LIT : PAINTED);
    m.castShadow = m.receiveShadow = !glowing;
    out.add(m);
  }
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
  return out;
}
/** Libère la mémoire graphique d'un objet, sauf les matériaux et géométries partagés. */
export function dispose(root: THREE.Object3D) {
  root.traverse((o) => {
    const { geometry, material } = o as THREE.Mesh;
    if (geometry && !geometry.userData.shared && !(o instanceof THREE.Sprite)) geometry.dispose();
    for (const m of Array.isArray(material) ? material : material ? [material] : [])
      if (!m.userData.shared) m.dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const GLOW = canvasTexture(128, 128, (x) => {
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
});
const BEAM = canvasTexture(4, 128, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(255,255,255,.75)');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 128);
});
const BUBBLES = COLORS.map((c) =>
  canvasTexture(128, 128, (x) => {
    x.fillStyle = '#fffaf0';
    x.beginPath();
    x.arc(64, 56, 50, 0, TAU);
    x.fill();
    x.beginPath();
    x.moveTo(48, 98);
    x.lineTo(64, 124);
    x.lineTo(80, 98);
    x.fill();
    x.lineWidth = 7;
    x.strokeStyle = c.hex;
    x.beginPath();
    x.arc(64, 56, 46, 0, TAU);
    x.stroke();
    x.translate(34, 26);
    x.scale(2.5, 2.5);
    x.fillStyle = c.hex;
    x.fill(new Path2D(SHAPES[c.shape]));
  }),
);

const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const;
export function glow(color: string, size: number, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, opacity, ...additive }));
  s.scale.setScalar(size);
  return s;
}
/** Bulle portant le symbole d'une couleur de cadeau. */
export function bubble(color: number, size: number) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: BUBBLES[color], transparent: true, alphaTest: 0.3 }),
  );
  s.scale.setScalar(size);
  return s;
}
/** Halo de lumière posé au sol. */
export function lightPool(color: string, radius: number, opacity: number) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: GLOW, color, opacity, ...additive }),
  );
  m.position.y = 0.12;
  return m;
}
export function lightBeam(color: string) {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.42, 7, 16, 1, true),
    new THREE.MeshBasicMaterial({ map: BEAM, color, opacity: 0.35, side: THREE.DoubleSide, ...additive }),
  );
  m.position.y = 3.5;
  return m;
}
export function starGeometry(r: number, depth: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2,
      q = i % 2 ? r * 0.52 : r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  return new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize: r * 0.16,
    bevelThickness: depth * 0.5,
    bevelSegments: 3,
  }).translate(0, 0, -depth / 2);
}
