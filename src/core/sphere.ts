import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { Rng } from './rng';

/*
 * Toute position au sol est un vecteur unitaire « n » partant du centre de la planète.
 * Les directions sont des vecteurs tangents à la surface en ce point.
 */
export const TAU = Math.PI * 2;
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const x = new Vector3();
const z = new Vector3();
const axis = new Vector3();
const m = new Matrix4();
const q = new Quaternion();

/** Rend v tangent à la surface en n. */
export const ortho = (v: Vector3, n: Vector3) => v.addScaledVector(n, -v.dot(n));

export function tangent(n: Vector3): Vector3 {
  return ortho(Math.abs(n.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0), n).normalize();
}
/** Direction du plus court chemin de n vers target. */
export function toward(n: Vector3, target: Vector3): Vector3 {
  const d = ortho(target.clone(), n);
  return d.lengthSq() < 1e-10 ? tangent(n) : d.normalize();
}
/** Distance au sol entre deux points. */
export const gap = (a: Vector3, b: Vector3, R: number) => a.angleTo(b) * R;

/** Avance n le long de la surface, et transporte les vecteurs « carry » avec lui. */
export function slide(n: Vector3, dir: Vector3, dist: number, R: number, ...carry: Vector3[]) {
  axis.crossVectors(n, dir);
  if (axis.lengthSq() < 1e-12) return;
  q.setFromAxisAngle(axis.normalize(), dist / R);
  n.applyQuaternion(q).normalize();
  for (const v of carry) ortho(v.applyQuaternion(q), n);
}
/** Repousse n hors du cercle de rayon r centré en c. Renvoie vrai s'il y a eu contact. */
export function pushOut(n: Vector3, c: Vector3, r: number, R: number): boolean {
  if (n.distanceTo(c) * R >= r) return false;
  const d = n.clone().sub(c);
  if (d.lengthSq() < 1e-10) d.copy(tangent(c));
  n.copy(c)
    .add(d.setLength(r / R))
    .normalize();
  return true;
}
/** Pose un objet debout sur la surface, tourné vers « forward ». */
export function place(o: Object3D, n: Vector3, forward: Vector3, R: number, h = 0) {
  x.crossVectors(n, forward).normalize();
  z.crossVectors(x, n);
  o.quaternion.setFromRotationMatrix(m.makeBasis(x, n, z));
  o.position.copy(n).multiplyScalar(R + h);
}
export function randomDirection(rnd: Rng = Math.random): Vector3 {
  const y = 1 - 2 * rnd();
  const a = rnd() * TAU;
  const s = Math.sqrt(1 - y * y);
  return new Vector3(Math.cos(a) * s, y, Math.sin(a) * s);
}
