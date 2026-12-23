import { Vector3 } from 'three';
import { damp, gap, ortho, place, pushOut, slide, tangent, TAU, toward } from '../core/sphere';
import { GrumpModel } from '../render/characters';
import type { Planet } from './planet';
import type { Player } from './player';

const RESPAWN = 7;
interface Grump {
  model: GrumpModel;
  n: Vector3;
  dir: Vector3;
  turnIn: number;
  turn: number;
  gone: number;
}
export type Contact = { kind: 'squash' | 'hit'; at: Vector3; stomped: boolean };

/** Les boules de neige grognonnes. */
export class Grumps {
  private items: Grump[] = [];
  constructor(
    private planet: Planet,
    player: Vector3,
  ) {
    for (let i = 0; i < planet.level.grumps; i++) this.add(player);
  }
  get count() {
    return this.items.length;
  }
  add(player: Vector3) {
    const model = new GrumpModel(),
      n = this.planet.freeSpot(1, player, 13);
    this.planet.root.add(model);
    this.items.push({
      model,
      n,
      dir: tangent(n).applyAxisAngle(n, Math.random() * TAU),
      turnIn: 0,
      turn: 0,
      gone: 0,
    });
  }
  hide() {
    for (const g of this.items) g.model.visible = false;
  }

  update(dt: number, t: number, player: Player | null, speed: number): Contact[] {
    const { R, level, layout } = this.planet,
      contacts: Contact[] = [],
      asleep = !!player && player.bell > 0;
    for (const g of this.items) {
      if (g.gone > 0) {
        g.gone -= dt;
        if (g.gone <= 0 && player) {
          g.n.copy(this.planet.freeSpot(1, player.n, 13));
          g.dir = tangent(g.n);
          g.model.visible = true;
        }
        continue;
      }
      if (asleep) {
        // endormie : elle respire doucement et ne fait plus mal
        g.model.scale.set(1.05, 0.86 + Math.sin(t * 2.5) * 0.05, 1.05);
        continue;
      }
      g.model.scale.setScalar(1);
      g.turnIn -= dt;
      if (g.turnIn <= 0) {
        g.turnIn = 1.5 + Math.random() * 2.5;
        g.turn = (Math.random() - 0.5) * 1.4;
      }
      g.dir.applyAxisAngle(g.n, g.turn * dt);
      if (player && level.chase && gap(g.n, player.n, R) < 7 && !player.invincible && !player.safe)
        g.dir.lerp(toward(g.n, player.n), damp(0.9, dt));
      ortho(g.dir, g.n).normalize();
      const v = speed * (player && !player.moved ? 0.3 : 1);
      slide(g.n, g.dir, v * dt, R, g.dir);
      g.model.ball.rotation.x += (v * dt) / 0.8;
      for (const s of layout.solids)
        if (pushOut(g.n, s.n, s.r + 0.9, R)) {
          const out = toward(g.n, s.n).negate(),
            into = g.dir.dot(out);
          if (into < 0) g.dir.addScaledVector(out, -1.7 * into);
        }
      ortho(g.dir, g.n).normalize();
      place(g.model, g.n, g.dir, R, Math.abs(Math.sin(t * 5)) * 0.06);
      if (!player || gap(g.n, player.n, R) > 1.2) continue;
      const stomped = player.fall < 0 && player.height > 0.75;
      if (stomped || (player.invincible && player.height < 1.6)) {
        g.gone = RESPAWN;
        g.model.visible = false;
        contacts.push({ kind: 'squash', at: g.n.clone(), stomped });
      } else if (player.height < 1.5 && player.safe <= 0)
        contacts.push({ kind: 'hit', at: g.n.clone(), stomped: false });
    }
    return contacts;
  }
}
