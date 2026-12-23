import * as THREE from 'three';
import { COLORS } from '../config/colors';
import { CARRY_MAX } from '../config/levels';
import { gap, ortho, place, pushOut, slide, tangent, TAU } from '../core/sphere';
import { gift } from '../render/props';
import { bubble, dispose, group, lightBeam } from '../render/toolkit';
import type { Planet } from './planet';
import type { Player } from './player';

export interface Gift {
  color: number;
  n: THREE.Vector3;
  forward: THREE.Vector3;
  model: THREE.Group;
  holder: THREE.Group;
  beam: ReturnType<typeof lightBeam>;
  h: number;
  fall: number;
  push: THREE.Vector3 | null;
  wait: number;
}

/** Les cadeaux posés au sol. */
export class GiftPile {
  readonly items: Gift[] = [];
  spawned = 0;
  constructor(private planet: Planet) {}

  add(color: number, n: THREE.Vector3) {
    const model = gift(color),
      tag = bubble(color, 1),
      beam = lightBeam(COLORS[color].hex),
      holder = group(model, tag, beam);
    tag.position.y = 1.75;
    this.planet.root.add(holder);
    this.items.push({
      color,
      n,
      forward: tangent(n),
      model,
      holder,
      beam,
      h: 0,
      fall: 0,
      push: null,
      wait: 0,
    });
    this.spawned++;
  }
  nearest(n: THREE.Vector3): Gift | undefined {
    return this.items.reduce<Gift | undefined>(
      (a, b) => (!a || b.n.angleTo(n) < a.n.angleTo(n) ? b : a),
      undefined,
    );
  }
  /** Fait tomber toute la pile de Pompon autour de lui. */
  scatter(player: Player) {
    player.stack.forEach((g, i) => {
      g.model.rotation.set(0, 0, 0);
      g.model.position.set(0, 0, 0);
      g.holder.add(g.model);
      g.holder.visible = true;
      g.n = player.n.clone();
      g.push = tangent(g.n)
        .applyAxisAngle(g.n, (i / CARRY_MAX) * TAU + Math.random())
        .multiplyScalar(4);
      g.h = 1.8;
      g.fall = 5;
      g.wait = 1.1;
      this.items.push(g);
    });
    player.stack = [];
  }
  update(dt: number, t: number, magnet: THREE.Vector3 | null, showBeams: boolean) {
    const R = this.planet.R;
    this.items.forEach((g, k) => {
      g.wait -= dt;
      if (g.push) {
        slide(g.n, g.push.clone().normalize(), g.push.length() * dt, R, g.push);
        for (const s of this.planet.layout.solids) if (pushOut(g.n, s.n, s.r + 0.7, R)) ortho(g.push, g.n);
        g.fall -= 22 * dt;
        g.h += g.fall * dt;
        if (g.h <= 0) {
          g.h = 0;
          g.push = null;
          g.forward = tangent(g.n);
        }
      } else if (magnet) attract(g.n, magnet, dt, R);
      ortho(g.forward.applyAxisAngle(g.n, dt * 0.9), g.n).normalize();
      place(g.holder, g.n, g.forward, R, g.h + 0.12 + Math.sin(t * 3 + k) * 0.08);
      g.beam.visible = showBeams && !g.push;
      g.beam.material.opacity = 0.3 + 0.1 * Math.sin(t * 3 + k);
    });
  }
  /** Ramasse les cadeaux à portée ; signale si Pompon a déjà les bras pleins. */
  collect(player: Player): { picked: Gift[]; full: boolean } {
    const picked: Gift[] = [];
    let full = false;
    if (player.height > 1.4 || player.stun) return { picked, full };
    for (let k = this.items.length - 1; k >= 0; k--) {
      const g = this.items[k];
      if (g.wait > 0 || gap(g.n, player.n, this.planet.R) > 1.15) continue;
      if (player.stack.length >= CARRY_MAX) {
        full = true;
        continue;
      }
      this.items.splice(k, 1);
      g.holder.visible = false;
      player.model.stack.add(g.model);
      player.stack.push(g);
      picked.push(g);
    }
    return { picked, full };
  }
  hide() {
    for (const g of this.items) g.holder.visible = false;
  }
  release(g: Gift) {
    g.holder.removeFromParent();
    dispose(g.holder);
  }
}
/** La clochette attire ce qui est à moins de 7 unités. */
export function attract(n: THREE.Vector3, target: THREE.Vector3, dt: number, R: number) {
  const d = gap(n, target, R);
  if (d < 7 && d > 0.3) slide(n, ortho(target.clone(), n).normalize(), Math.min(d, 9 * dt), R);
}
