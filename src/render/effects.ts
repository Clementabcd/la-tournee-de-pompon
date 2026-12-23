import * as THREE from 'three';
import { pick } from '../core/rng';
import { place, randomDirection, slide } from '../core/sphere';
import { GLOW } from './toolkit';

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const dummy = new THREE.Object3D(),
  up = new THREE.Vector3(),
  right = new THREE.Vector3(),
  color = new THREE.Color();

export interface Burst {
  count: number;
  colors: string[];
  speed: number;
  gravity?: number;
  size?: number;
  life?: number;
}

/** Réserve fixe de petites billes : neige soulevée, confettis, fumée, feux d'artifice. */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private next = 0;
  private items;
  constructor(
    private max: number,
    private calm: boolean,
  ) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.12, 8, 6),
      new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.25 }),
      max,
    );
    this.mesh.frustumCulled = false;
    this.items = Array.from({ length: max }, () => ({
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      left: 0,
      life: 1,
      size: 1,
      gravity: 0,
    }));
    for (let i = 0; i < max; i++) {
      this.mesh.setMatrixAt(i, HIDDEN);
      this.mesh.setColorAt(i, color.set('#ffffff'));
    }
  }
  burst(pos: THREE.Vector3, { count, colors, speed, gravity = 9, size = 1, life = 0.8 }: Burst) {
    if (this.calm) count = Math.ceil(count / 3);
    up.copy(pos).normalize();
    for (let k = 0; k < count; k++) {
      const q = this.items[this.next];
      q.p.copy(pos);
      q.v
        .copy(randomDirection())
        .multiplyScalar(speed * (0.4 + Math.random() * 0.8))
        .addScaledVector(up, speed * 0.6);
      q.left = q.life = life * (0.6 + Math.random() * 0.7);
      q.size = size * (0.6 + Math.random() * 0.9);
      q.gravity = gravity;
      this.mesh.setColorAt(this.next, color.set(pick(colors)));
      this.next = (this.next + 1) % this.max;
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }
  update(dt: number, R: number) {
    dummy.quaternion.identity();
    this.items.forEach((q, i) => {
      if (q.left <= 0) return;
      q.left -= dt;
      if (q.left <= 0) {
        this.mesh.setMatrixAt(i, HIDDEN);
        return;
      }
      q.v.addScaledVector(up.copy(q.p).normalize(), -q.gravity * dt);
      q.p.addScaledVector(q.v, dt);
      if (q.p.length() < R + 0.05) {
        q.p.setLength(R + 0.05);
        q.v.multiplyScalar(0.5);
      }
      dummy.position.copy(q.p);
      dummy.scale.setScalar(q.size * Math.min(1, (q.left / q.life) * 1.8));
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class Footprints {
  readonly mesh: THREE.InstancedMesh;
  private next = 0;
  constructor(private max = 70) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.15, 10).rotateX(-Math.PI / 2).scale(1, 1, 1.3),
      new THREE.MeshBasicMaterial({ color: '#6d86b8', transparent: true, opacity: 0.32, depthWrite: false }),
      max,
    );
    this.mesh.frustumCulled = false;
    this.clear();
  }
  clear() {
    for (let i = 0; i < this.max; i++) this.mesh.setMatrixAt(i, HIDDEN);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  add(n: THREE.Vector3, forward: THREE.Vector3, leftFoot: boolean, R: number) {
    const spot = n.clone();
    slide(spot, new THREE.Vector3().crossVectors(forward, n).multiplyScalar(leftFoot ? 1 : -1), 0.19, R);
    place(dummy, spot, forward, R, 0.03);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    this.mesh.setMatrixAt(this.next, dummy.matrix);
    this.next = (this.next + 1) % this.max;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Neige dans un cube centré sur Pompon ; les flocons sortis d'un côté reviennent de l'autre. */
export class Snowfall {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private static SIZE = 30;
  constructor(private count = 500) {
    const p = Float32Array.from({ length: count * 3 }, () => (Math.random() - 0.5) * Snowfall.SIZE),
      g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.points = new THREE.Points(
      g,
      new THREE.PointsMaterial({ map: GLOW, size: 0.3, transparent: true, opacity: 0.95, depthWrite: false }),
    );
    this.points.frustumCulled = false;
  }
  update(
    dt: number,
    t: number,
    n: THREE.Vector3,
    forward: THREE.Vector3,
    velocity: THREE.Vector3,
    R: number,
  ) {
    const attr = this.points.geometry.attributes.position as THREE.BufferAttribute,
      A = attr.array,
      S = Snowfall.SIZE;
    const wrap = (v: number) => (v > S / 2 ? v - S : v < -S / 2 ? v + S : v);
    right.crossVectors(n, forward);
    const mx = velocity.dot(right) * dt,
      mz = velocity.dot(forward) * dt;
    for (let i = 0; i < this.count; i++) {
      A[i * 3] = wrap(A[i * 3] + Math.sin(t + i) * 0.5 * dt - mx);
      A[i * 3 + 1] = wrap(A[i * 3 + 1] - (1.3 + (i % 5) * 0.25) * dt);
      A[i * 3 + 2] = wrap(A[i * 3 + 2] + Math.cos(t * 0.8 + i) * 0.4 * dt - mz);
    }
    attr.needsUpdate = true;
    place(this.points, n, forward, R, 9);
  }
}
