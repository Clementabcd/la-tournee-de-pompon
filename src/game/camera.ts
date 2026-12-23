import { Vector3 } from 'three';
import { clamp, damp, ortho, randomDirection } from '../core/sphere';
import type { Stage } from '../render/stage';
import { TREE } from './layout';
import type { Planet } from './planet';
import type { Player } from './player';

export type Shot = 'follow' | 'stroll' | 'mirror' | 'party';
const right = new Vector3(),
  wantPos = new Vector3(),
  wantLook = new Vector3(),
  tmp = new Vector3(),
  NORTH = new Vector3(0, 0, -1);

export class CameraRig {
  shake = 0;
  /** Temps restant du mouvement d'approche au début d'une partie. */
  intro = 0;
  private n = new Vector3(0, 1, 0);
  private forward = new Vector3(0, 0, -1);
  private pos = new Vector3();
  private look = new Vector3();
  private up = new Vector3(0, 1, 0);
  private ready = false;

  constructor(private stage: Stage) {}
  snap(player: Player) {
    this.n.copy(player.n);
    this.forward.copy(player.heading);
  }

  update(dt: number, shot: Shot, player: Player, planet: Planet, partyAngle: number) {
    const { R } = planet,
      tall = this.stage.portrait,
      { n } = this;
    n.lerp(player.n, damp(12, dt)).normalize();
    ortho(this.forward.lerp(player.heading, damp(9, dt)), n).normalize();
    right.crossVectors(this.forward, n);
    let rate = 7,
      z = 1;
    const up = shot === 'party' ? TREE : n;
    if (shot === 'stroll') {
      rate = 3;
      z = tall ? 1.35 : 1;
      wantPos
        .copy(n)
        .multiplyScalar(R + 6.5 * z)
        .addScaledVector(right, 13.5 * z)
        .addScaledVector(this.forward, 7 * z);
      wantLook.copy(n).multiplyScalar(R - (tall ? 1 : 2));
    } else if (shot === 'mirror') {
      // garde-robe : de face et de près
      rate = 4;
      z = tall ? 1.5 : 1.15;
      wantPos
        .copy(player.n)
        .multiplyScalar(R + 2.2)
        .addScaledVector(player.facing, 5 * z);
      wantLook.copy(player.n).multiplyScalar(R + 1.35);
    } else if (shot === 'party') {
      rate = 1.8;
      z = tall ? 1.6 : 1;
      wantPos.set(Math.sin(partyAngle) * 19 * z, R + 7 * z, Math.cos(partyAngle) * 19 * z);
      wantLook.set(0, R + (tall ? 0 : 2.6), 0);
    } else {
      z = tall ? 1.1 : 1;
      rate = this.intro > 0 ? 3 : 16;
      this.intro = Math.max(0, this.intro - dt);
      wantPos
        .copy(n)
        .multiplyScalar(R + 10.2 * z + player.height * 0.3)
        .addScaledVector(this.forward, -9.6 * z);
      wantLook
        .copy(n)
        .multiplyScalar(R + 1.1 + player.height * 0.3)
        .addScaledVector(this.forward, 2.9);
    }
    if (!this.ready) {
      this.pos.copy(wantPos);
      this.look.copy(wantLook);
      this.up.copy(up);
      this.ready = true;
    }
    this.pos.lerp(wantPos, damp(rate, dt));
    this.look.lerp(wantLook, damp(rate, dt));
    this.up.lerp(up, damp(shot === 'party' ? 3 : 10, dt)).normalize();
    if (this.pos.length() < R + 1.6) this.pos.setLength(R + 1.6);

    const cam = this.stage.camera;
    cam.position.copy(this.pos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.6);
      cam.position.addScaledVector(randomDirection(), this.shake * 0.35);
    }
    cam.up.copy(this.up);
    cam.lookAt(this.look);
    if (shot === 'party') this.stage.aimSun(TREE, NORTH, right.crossVectors(NORTH, TREE), R, -14);
    else this.stage.aimSun(n, this.forward, right, R, shot === 'mirror' ? 0 : -5);
    this.fadeTree(dt, shot, player, planet);
  }
  /** Le grand sapin devient translucide quand il cache Pompon. */
  private fadeTree(dt: number, shot: Shot, player: Player, planet: Planet) {
    const cam = this.stage.camera.position,
      line = tmp.copy(player.model.position).sub(cam),
      length = line.length();
    line.divideScalar(length);
    const center = TREE.clone()
        .multiplyScalar(planet.R + 3.5)
        .sub(cam),
      along = clamp(center.dot(line), 0, length);
    const hidden =
      shot === 'follow' && along < length - 1 && center.addScaledVector(line, -along).length() < 4.2;
    planet.tree.opacity += ((hidden ? 0.3 : 1) - planet.tree.opacity) * damp(8, dt);
  }
}
