import * as THREE from 'three';
import { gap, place, tangent } from '../core/sphere';
import { bell, mug } from '../render/props';
import { dispose, starGeometry } from '../render/toolkit';
import { attract } from './gifts';
import type { Planet } from './planet';
import type { Player } from './player';

export type BonusKind = 'cocoa' | 'bell';
export const BONUS_TIME: Record<BonusKind, number> = { cocoa: 6.5, bell: 8 };
const RESPAWN: Record<BonusKind, number> = { cocoa: 16, bell: 22 };
interface Bonus {
  kind: BonusKind;
  model: THREE.Object3D;
  n: THREE.Vector3;
  wait: number;
}
interface Sweet {
  n: THREE.Vector3;
  forward: THREE.Vector3;
  order: number;
  model: THREE.Mesh;
}

/** Étoiles en sucre, chocolats chauds et clochettes. */
export class Bonuses {
  sweets: Sweet[];
  private items: Bonus[] = [];
  constructor(
    private planet: Planet,
    private start: THREE.Vector3,
  ) {
    const geo = starGeometry(0.24, 0.1),
      material = new THREE.MeshStandardMaterial({
        color: '#ffd34d',
        emissive: '#ff9d1c',
        emissiveIntensity: 0.45,
        roughness: 0.4,
      });
    this.sweets = planet.layout.sweets.map((s) => {
      const model = new THREE.Mesh(geo, material);
      model.castShadow = true;
      planet.root.add(model);
      return { ...s, n: s.n.clone(), model };
    });
    const make = (kind: BonusKind, count: number) => {
      for (let i = 0; i < count; i++) this.add(kind);
    };
    make('cocoa', planet.level.mugs);
    make('bell', planet.level.bells);
  }
  private add(kind: BonusKind) {
    const model = kind === 'cocoa' ? mug() : bell();
    this.planet.root.add(model);
    this.items.push({ kind, model, n: this.spot(this.start), wait: 0 });
  }
  private spot(away: THREE.Vector3) {
    return this.planet.freeSpot(
      1,
      away,
      9,
      this.items.map((b) => b.n),
    );
  }

  update(
    dt: number,
    t: number,
    player: Player,
    active: boolean,
  ): { sweets: THREE.Vector3[]; bonus: { kind: BonusKind; n: THREE.Vector3 }[] } {
    const { R } = this.planet,
      got = { sweets: [] as THREE.Vector3[], bonus: [] as { kind: BonusKind; n: THREE.Vector3 }[] };
    this.sweets = this.sweets.filter((s) => {
      if (active && player.bell > 0) attract(s.n, player.n, dt, R);
      place(
        s.model,
        s.n,
        active && player.bell > 0 ? tangent(s.n) : s.forward,
        R,
        0.62 + Math.sin(t * 3 + s.order * 0.7) * 0.1,
      );
      s.model.rotateY(t * 2.2 + s.order * 0.5);
      if (!active || player.height > 1.7 || gap(s.n, player.n, R) > 1.05) return true;
      s.model.removeFromParent();
      got.sweets.push(s.n);
      return false;
    });
    for (const b of this.items) {
      if (b.wait > 0) {
        b.wait -= dt;
        if (b.wait <= 0) {
          b.n = this.spot(player.n);
          b.model.visible = true;
        }
        continue;
      }
      place(b.model, b.n, tangent(b.n), R, 0.25 + Math.sin(t * 3) * 0.1);
      b.model.rotateY(t);
      if (!active || player.height > 1.5 || gap(b.n, player.n, R) > 1.2) continue;
      b.wait = RESPAWN[b.kind];
      b.model.visible = false;
      got.bonus.push({ kind: b.kind, n: b.n });
    }
    return got;
  }
  /** Nuit infinie : de nouvelles étoiles quand tout est ramassé. */
  refill() {
    const fresh = new Bonuses(this.planet, this.start);
    for (const b of fresh.items) {
      b.model.removeFromParent();
      dispose(b.model);
    }
    this.sweets = fresh.sweets;
  }
}
