import { Vector3 } from 'three';
import { SNOW } from '../config/colors';
import type { Input } from '../core/input';
import { damp, ortho, place, pushOut, slide, toward } from '../core/sphere';
import type { Sound } from '../audio/sound';
import { Pompon } from '../render/characters';
import type { Stage } from '../render/stage';
import type { Planet } from './planet';
import type { Gift } from './gifts';
import { TREE } from './layout';

const SPEED = 7.6,
  STROLL = 3.6,
  GRAVITY = 25,
  JUMP = 9.6,
  DOUBLE_JUMP = 8.6;
const right = new Vector3(),
  dir = new Vector3(),
  tmp = new Vector3();

/** Pompon : déplacement sur la sphère, sauts, états temporaires et pile de cadeaux. */
export class Player {
  readonly model = new Pompon();
  readonly n = new Vector3(0, 1, 0);
  /** Direction « devant » de la caméra. */
  readonly heading = new Vector3(0, 0, -1);
  readonly facing = new Vector3(0, 0, -1);
  readonly velocity = new Vector3();
  /** Repère transporté sans rotation, pour la neige. */
  readonly drift = new Vector3(0, 0, -1);
  stack: Gift[] = [];
  height = 0;
  fall = 0;
  stun = 0;
  safe = 0;
  cocoa = 0;
  bell = 0;
  moved = false;
  walk = 0;
  private jumps = 0;
  private flip = 0;
  private squash = 0;
  private step = 0;

  constructor(
    private stage: Stage,
    private sound: Sound,
  ) {
    stage.scene.add(this.model);
  }

  reset(start: Vector3) {
    this.n.copy(start);
    this.heading.copy(toward(start, TREE));
    this.facing.copy(this.heading);
    this.drift.copy(this.heading);
    this.velocity.set(0, 0, 0);
    this.stack = [];
    this.model.stack.clear();
    this.height =
      this.fall =
      this.stun =
      this.safe =
      this.cocoa =
      this.bell =
      this.jumps =
      this.flip =
      this.squash =
        0;
    this.moved = false;
    this.model.visible = true;
  }
  world(R: number, h: number) {
    return this.n.clone().multiplyScalar(R + h);
  }
  get invincible() {
    return this.cocoa > 0;
  }

  update(dt: number, t: number, planet: Planet, input: Input | null, stroll: [number, number]) {
    const { n } = this,
      R = planet.R,
      [ix, iy] = input ? input.direction() : stroll;
    for (const k of ['stun', 'safe', 'cocoa', 'bell'] as const) this[k] = Math.max(0, this[k] - dt);
    if (input && (ix || iy)) this.moved = true;
    const icy = this.height < 0.1 && planet.onIce(n);

    this.heading.applyAxisAngle(n, -ix * 1.5 * dt);
    right.crossVectors(this.heading, n);
    dir.set(0, 0, 0);
    if (!this.stun) dir.addScaledVector(this.heading, iy).addScaledVector(right, ix);
    const max = (input ? SPEED : STROLL) * (this.cocoa > 0 ? 1.5 : 1);
    this.velocity.lerp(tmp.copy(dir).multiplyScalar(max), damp(icy ? 1.3 : 11, dt));
    const speed = this.velocity.length();
    if (speed > 0.02)
      slide(
        n,
        tmp.copy(this.velocity).normalize(),
        speed * dt,
        R,
        this.velocity,
        this.heading,
        this.facing,
        this.drift,
      );
    for (const s of planet.layout.solids) if (this.height < s.h) pushOut(n, s.n, s.r + 0.42, R);
    ortho(this.velocity, n);
    for (const v of [this.heading, this.facing, this.drift]) ortho(v, n).normalize();
    if (dir.lengthSq() > 0.01) {
      if (this.facing.dot(dir) < -0.8 * dir.length()) this.facing.addScaledVector(right, 0.3); // demi-tour : évite de passer par zéro
      ortho(this.facing.lerp(tmp.copy(dir).normalize(), damp(12, dt)), n).normalize();
    }
    this.jumpAndFall(dt, R, input);

    const pace = Math.min(1, speed / 7),
      airborne = this.height > 0;
    if (pace > 0.05) this.walk += dt * (4 + speed * 1.6);
    const step = Math.floor(this.walk / Math.PI);
    if (!airborne && speed > 1 && step !== this.step) {
      this.step = step;
      if (input) this.sound.fx('step');
      if (!icy) this.stage.footprints.add(n, this.facing, step % 2 === 1, R);
    }
    if (
      (this.cocoa > 0 || this.model.sparkles) &&
      speed > 2 &&
      Math.random() < dt * (this.cocoa > 0 ? 30 : 12)
    )
      this.stage.particles.burst(this.world(R, 0.3), {
        count: 1,
        colors: ['#ffd34d', '#ff9d5a', '#ffffff'],
        speed: 1,
        gravity: 1,
        size: 0.8,
      });
    place(this.model, n, this.facing, R, this.height);
    this.model.pose({
      time: t,
      walk: this.walk,
      pace,
      airborne,
      squash: this.squash,
      dizzy: this.stun > 0,
      flip: this.flip,
      carrying: this.stack.length > 0,
    });
    this.model.visible = !(this.safe > 0 && !this.stun && Math.sin(t * 28) > 0.45);
  }
  private jumpAndFall(dt: number, R: number, input: Input | null) {
    const puff = (count: number, speed: number) =>
      this.stage.particles.burst(this.world(R, this.height + 0.1), { count, colors: SNOW, speed });
    if (input?.takeJump(!this.stun && this.jumps < 2)) {
      const second = this.height > 0;
      this.jumps = second ? 2 : 1;
      this.fall = second ? DOUBLE_JUMP : JUMP;
      this.height = Math.max(0.02, this.height);
      if (second) this.flip = 1;
      this.sound.fx(second ? 'double' : 'jump');
      puff(6, 2);
    }
    this.flip = Math.max(0, this.flip - dt * 2.4);
    this.squash *= Math.exp(-9 * dt);
    if (this.height <= 0) return;
    this.fall -= GRAVITY * dt;
    this.height += this.fall * dt;
    if (this.height > 0) return;
    this.height = this.fall = this.jumps = 0;
    this.squash = 1;
    this.sound.fx('land');
    puff(9, 2.4);
  }
  /** Rebond après avoir écrasé une boule ; rend le double saut. */
  bounce() {
    this.fall = 8.5;
    this.jumps = 1;
  }
}
