import * as THREE from 'three';
import type { LevelDef } from '../config/levels';
import { mulberry32 } from '../core/rng';
import { clamp, damp, gap, ortho, place, randomDirection, TAU, toward } from '../core/sphere';
import { villager } from '../render/characters';
import { BigTree, DECOR, house, lampLight } from '../render/props';
import { bake, bubble, dispose, group, PAINTED } from '../render/toolkit';
import { createLayout, TREE, type Layout } from './layout';

export interface House {
  color: number;
  n: THREE.Vector3;
  forward: THREE.Vector3;
  model: THREE.Group;
  bubble: THREE.Sprite;
  villager: { n: THREE.Vector3; facing: THREE.Vector3; model: THREE.Group };
  /** Secondes de joie restantes après une livraison. */
  joy: number;
  smoke: number;
}
const LAKE = new THREE.MeshStandardMaterial({ color: '#8fd3f2', roughness: 0.12, metalness: 0.15 });
LAKE.userData.shared = true;

/** Une planète construite : décor, maisons et grand sapin. */
export class Planet {
  readonly root = new THREE.Group();
  readonly R: number;
  readonly layout: Layout;
  readonly houses: House[];
  readonly tree = new BigTree();

  constructor(
    readonly level: LevelDef,
    seed: number,
  ) {
    const layout = (this.layout = createLayout(level, seed)),
      R = (this.R = level.R),
      rnd = mulberry32(seed + 5000);
    this.root.add(this.tree, this.ground(), this.atmosphere());
    place(this.tree, TREE, new THREE.Vector3(0, 0, 1), R);
    this.houses = layout.houses.map((h) => {
      const built: House = {
        color: h.color,
        n: h.n,
        forward: h.forward,
        model: house(h.color),
        bubble: bubble(h.color, 1.7),
        villager: { n: h.villager, facing: toward(h.villager, layout.start), model: villager(h.color) },
        joy: 0,
        smoke: rnd(),
      };
      place(built.model, h.n, h.forward, R);
      this.root.add(built.model, built.bubble, built.villager.model);
      return built;
    });
    for (const { n, r } of layout.ponds) {
      const lake = new THREE.Mesh(new THREE.SphereGeometry(R + 0.035, 40, 6, 0, TAU, 0, r / R), LAKE);
      lake.receiveShadow = true;
      lake.quaternion.setFromUnitVectors(TREE, n);
      this.root.add(lake);
    }
    const scenery = group();
    for (const d of layout.decor) {
      const o = DECOR[d.kind](rnd, level.greens);
      scenery.add(o);
      place(o, d.n, d.forward, R);
      if (d.kind === 'lamp') {
        const light = lampLight();
        place(light, d.n, d.forward, R);
        this.root.add(light);
      }
    }
    this.root.add(bake(scenery));
  }
  onIce(n: THREE.Vector3) {
    return this.layout.ponds.some((p) => gap(p.n, n, this.R) < p.r);
  }

  /** Un point libre au hasard, éventuellement loin de quelqu'un et à l'écart d'autres points. */
  freeSpot(radius: number, away?: THREE.Vector3, distance = 0, avoid: THREE.Vector3[] = []): THREE.Vector3 {
    for (let k = 0; k < 500; k++) {
      const n = randomDirection();
      if (
        this.isFree(n, radius) &&
        (!away || gap(n, away, this.R) > distance) &&
        avoid.every((a) => gap(a, n, this.R) > 3)
      )
        return n;
    }
    return randomDirection();
  }
  isFree(n: THREE.Vector3, radius: number) {
    return this.layout.solids.every((s) => gap(s.n, n, this.R) > s.r + radius + 0.5);
  }

  /** Anime villageois, bulles et cheminées. smoke() est appelé à chaque volute. */
  update(
    dt: number,
    t: number,
    visitor: THREE.Vector3,
    wanted: Set<number>,
    party: boolean,
    smoke: (p: THREE.Vector3) => void,
  ) {
    for (const h of this.houses) {
      const v = h.villager;
      h.joy = Math.max(0, h.joy - dt);
      if (!party) {
        const look = gap(v.n, visitor, this.R) < 9 ? toward(v.n, visitor) : h.forward;
        ortho(v.facing.lerp(look, damp(4, dt)), v.n).normalize();
        place(
          v.model,
          v.n,
          v.facing,
          this.R,
          h.joy > 0
            ? Math.abs(Math.sin(t * 9 + h.color)) * 0.55
            : Math.abs(Math.sin(t * 2.4 + h.color * 2)) * 0.05,
        );
      }
      h.bubble.scale.setScalar(1.7 + (wanted.has(h.color) ? 0.35 + 0.2 * Math.sin(t * 7) : 0));
      h.bubble.position.copy(h.n).multiplyScalar(this.R + 5.6 + Math.sin(t * 2 + h.color) * 0.12);
      h.smoke += dt;
      if (h.smoke > 0.7) {
        h.smoke = 0;
        smoke(h.model.localToWorld(new THREE.Vector3(0.85, 4.4, -0.6)));
      }
    }
  }
  dispose() {
    this.root.removeFromParent();
    dispose(this.root);
  }

  /** Sol peint par sommet : neige nuancée et chemins du sapin aux maisons. */
  private ground() {
    const { level: L, R } = this,
      geo = new THREE.SphereGeometry(R, 220, 140),
      p = geo.attributes.position,
      colors = new Float32Array(p.count * 3);
    const v = new THREE.Vector3(),
      snow = new THREE.Color(L.snow),
      tint = new THREE.Color(L.tint),
      path = new THREE.Color('#e3c6a4'),
      c = new THREE.Color();
    const roads = this.layout.houses.map((h) => {
      const end = h.n.clone().multiplyScalar(R).addScaledVector(h.forward, 1.9).normalize();
      return {
        end,
        axis: new THREE.Vector3().crossVectors(TREE, end).normalize(),
        length: TREE.angleTo(end),
      };
    });
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const shade =
        0.5 +
        0.25 * (Math.sin(v.x * 7 + v.z * 3) + Math.sin(v.y * 8 - v.x * 5)) +
        0.1 * Math.sin(v.z * 23 + v.y * 17);
      let d = 99;
      for (const r of roads)
        d = Math.min(
          d,
          v.angleTo(TREE) < r.length && v.angleTo(r.end) < r.length
            ? Math.abs(Math.asin(clamp(v.dot(r.axis), -1, 1))) * R
            : v.angleTo(r.end) * R,
        );
      c.copy(snow)
        .lerp(tint, clamp(shade * 1.15, 0, 1))
        .lerp(
          path,
          (1 - THREE.MathUtils.smoothstep(d + 0.2 * Math.sin(v.x * 40 + v.y * 31), 0.45, 0.95)) * 0.75,
        );
      c.toArray(colors, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const m = new THREE.Mesh(geo, PAINTED);
    m.receiveShadow = true;
    return m;
  }
  private atmosphere() {
    return new THREE.Mesh(
      new THREE.SphereGeometry(this.R * 1.13, 64, 40),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { tint: { value: new THREE.Color(this.level.sky[2]) } },
        vertexShader:
          'varying vec3 vN, vE; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vE = p.xyz; gl_Position = projectionMatrix * p; }',
        fragmentShader:
          'uniform vec3 tint; varying vec3 vN, vE; void main() { float f = max(0., dot(normalize(vN), normalize(vE))); gl_FragColor = vec4(tint, pow(f * 2.1, 2.5) * .42); }',
      }),
    );
  }
}
