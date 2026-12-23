import * as THREE from 'three';
import type { Sound } from '../audio/sound';
import { COLORS, FESTIVE, SNOW } from '../config/colors';
import { endlessLevel, LEVELS, SUGAR_COUNT, SUGAR_GOAL } from '../config/levels';
import { outfitById, OUTFITS } from '../config/outfits';
import type { Input } from '../core/input';
import { pick } from '../core/rng';
import * as rules from '../core/rules';
import type { SaveStore } from '../core/save';
import { gap, place, slide, TAU, toward } from '../core/sphere';
import type { Stage } from '../render/stage';
import { dispose } from '../render/toolkit';
import { Bonuses, BONUS_TIME } from './bonuses';
import { CameraRig, type Shot } from './camera';
import { GiftPile, type Gift } from './gifts';
import { Grumps } from './grumps';
import { Planet, type House } from './planet';
import { Player } from './player';

export type State = 'menu' | 'mirror' | 'play' | 'pause' | 'won' | 'party' | 'lost';
export type Mode = 'tour' | 'endless';
export interface HudInfo {
  mode: Mode;
  time: number | null;
  done: number;
  total: number;
  progress: number;
  sweets: number;
  score: number;
  bag: number[];
  cocoa: number;
  bell: number;
}
export interface TourResult {
  level: number;
  score: number;
  best: number;
  record: boolean;
  stars: [number, number, number];
  sweets: number;
  drops: number;
  newOutfits: string[];
  secretOpened: boolean;
}
/** Ce que le jeu demande à l'interface, pour qu'il ne touche jamais au DOM. */
export interface GameView {
  hud(info: HudInfo): void;
  say(text: string): void;
  hint(text: string): void;
  won(result: TourResult): void;
  lost(left: number): void;
  endlessOver(result: { gifts: number; score: number; record: boolean; bestGifts: number }): void;
}
interface Flight {
  model: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  up: THREE.Vector3;
  t: number;
  end(): void;
}

export class Game {
  state: State = 'menu';
  mode: Mode = 'tour';
  level = 0;
  input: Input | null = null;
  readonly player: Player;
  planet!: Planet;
  gifts!: GiftPile;
  grumps!: Grumps;
  bonuses!: Bonuses;
  time = 0;
  done = 0;
  score = 0;
  sweets = 0;
  drops = 0;
  private combo = 0;
  private comboLeft = 0;
  private clock = 0;
  private nextDrop = 0;
  private nextFullNotice = 0;
  private tipLeft = 0;
  private partyTime = 0;
  private nextFirework = 0;
  private flights: Flight[] = [];
  private timers: { left: number; run(): void }[] = [];
  private camera: CameraRig;
  private arrows: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];

  constructor(
    private stage: Stage,
    private sound: Sound,
    private store: SaveStore,
    private view: GameView,
  ) {
    this.player = new Player(stage, sound);
    this.camera = new CameraRig(stage);
    this.arrows = guideArrows(3);
    stage.scene.add(...this.arrows);
    this.dress();
    this.load(rules.nextLevel(store.data));
  }
  get calm() {
    return this.mode === 'tour' && this.store.data.settings.calm;
  }
  dress(id = this.store.data.outfit) {
    this.player.model.wear(outfitById(id));
  }

  // ---------- déroulement ----------
  private load(level: number, mode: Mode = 'tour') {
    this.planet?.dispose();
    this.level = level;
    this.mode = mode;
    const def = mode === 'endless' ? endlessLevel(LEVELS[level]) : LEVELS[level];
    this.planet = new Planet(def, mode === 'endless' ? Math.floor(Math.random() * 1e9) : 101 + level * 37);
    this.stage.scene.add(this.planet.root);
    this.player.reset(this.planet.layout.start);
    this.gifts = new GiftPile(this.planet);
    this.grumps = new Grumps(this.planet, this.player.n);
    this.bonuses = new Bonuses(this.planet, this.planet.layout.start);
    Object.assign(this, {
      time: def.time,
      done: 0,
      score: 0,
      sweets: 0,
      drops: 0,
      combo: 0,
      comboLeft: 0,
      nextDrop: 0,
      nextFullNotice: 0,
      tipLeft: 4,
      flights: [],
      timers: [],
    });
    for (let i = 0; i < Math.min(5, def.gifts); i++) this.spawnGift();
    this.stage.footprints.clear();
    this.stage.setSky(def);
    this.camera.snap(this.player);
    this.camera.shake = 0;
    this.sound.play(def.tune);
  }
  start(level: number, mode: Mode = 'tour') {
    this.load(level, mode);
    this.camera.intro = 1.6;
    this.input?.reset();
    this.sound.setQuiet(false);
    this.setState('play');
  }
  restart() {
    this.start(this.mode === 'endless' ? Math.floor(Math.random() * LEVELS.length) : this.level, this.mode);
  }
  /** Retour aux menus, avec une planète neuve en arrière-plan. */
  showMenu(mirror = false) {
    if (this.state !== 'menu' && this.state !== 'mirror') this.load(rules.nextLevel(this.store.data));
    this.sound.setQuiet(false);
    this.setState(mirror ? 'mirror' : 'menu');
  }
  pause() {
    if (this.state !== 'play') return false;
    this.input?.reset();
    this.sound.setQuiet(true);
    this.setState('pause');
    return true;
  }
  resume() {
    if (this.state !== 'pause') return;
    this.sound.setQuiet(false);
    this.setState('play');
  }
  private setState(s: State) {
    this.state = s;
    this.stage.setBeside(s === 'menu' || s === 'mirror' || s === 'party');
  }

  private spawnGift() {
    const { level: def, layout, R } = this.planet,
      i = this.gifts.spawned;
    if (i >= def.gifts) return;
    const color = this.mode === 'endless' ? pick(def.colors) : def.colors[i % def.colors.length],
      { player } = this;
    let n = this.planet.freeSpot(
      0.8,
      undefined,
      0,
      this.gifts.items.map((g) => g.n),
    );
    if (i === 0) {
      // le tout premier est à côté de Pompon
      const near = layout.start.clone();
      slide(
        near,
        new THREE.Vector3()
          .crossVectors(player.heading, near)
          .multiplyScalar(0.8)
          .addScaledVector(player.heading, -0.1)
          .normalize(),
        5,
        R,
      );
      if (this.planet.isFree(near, 0.3)) n = near;
    }
    this.gifts.add(color, n);
  }

  // ---------- boucle ----------
  update(dt: number) {
    if (this.state === 'pause') return;
    this.clock += dt;
    const t = this.clock,
      { player, planet, stage } = this,
      R = planet.R,
      playing = this.state === 'play',
      party = this.state === 'party';
    this.input?.update(dt);
    for (const timer of [...this.timers])
      if ((timer.left -= dt) <= 0) {
        this.timers.splice(this.timers.indexOf(timer), 1);
        timer.run();
      }
    if (playing) this.countDown(dt);

    if (party) this.dance(dt, t);
    else
      player.update(
        dt,
        t,
        planet,
        playing ? this.input : null,
        this.state === 'menu' ? [0.16, 0.75] : [0, 0],
      );
    if (!party) this.meetGrumps(dt, t, playing);
    this.gifts.update(dt, t, playing && player.bell > 0 ? player.n : null, !party);
    if (this.state === 'play') {
      this.collect();
      this.deliverNearby(t);
    }
    this.takeBonuses(dt, t, this.state === 'play');
    this.fly(dt);
    planet.update(dt, t, player.n, new Set(player.stack.map((g) => g.color)), party, (p) =>
      stage.particles.burst(p, {
        count: 1,
        colors: ['#ffffff'],
        speed: 0.5,
        gravity: -1.4,
        size: 1.7,
        life: 1.4,
      }),
    );
    planet.tree.setLit(this.mode === 'endless' ? (this.done % 10) / 10 : this.done / planet.level.gifts, t);
    stage.particles.update(dt, R);
    stage.snow.update(dt, t, player.n, player.drift, player.velocity, R);
    const shot: Shot = party
      ? 'party'
      : this.state === 'menu'
        ? 'stroll'
        : this.state === 'mirror'
          ? 'mirror'
          : 'follow';
    this.camera.update(dt, shot, player, planet, this.partyAngle);
    this.guide(t);
    if (this.state === 'play') {
      this.view.hint(this.currentHint(dt));
      this.view.hud(this.hudInfo());
    }
  }
  private countDown(dt: number) {
    if (this.comboLeft > 0) this.comboLeft -= dt;
    if (!this.player.moved || this.calm) return;
    const before = Math.ceil(this.time);
    this.time = Math.max(0, this.time - dt);
    if (Math.ceil(this.time) !== before && this.time < 10 && this.time > 0) this.sound.fx('tick');
    if (this.time === 0) this.lose();
  }
  private meetGrumps(dt: number, t: number, playing: boolean) {
    const { player, planet, stage } = this,
      speed = planet.level.grumpSpeed + (this.mode === 'endless' ? Math.min(1.8, this.done * 0.05) : 0);
    for (const c of this.grumps.update(dt, t, playing ? player : null, speed)) {
      if (c.kind === 'squash') {
        this.score += 50;
        this.sound.fx('pop');
        this.view.say('Pouf ! +50');
        stage.particles.burst(c.at.multiplyScalar(planet.R + 0.8), {
          count: 26,
          colors: SNOW,
          speed: 6,
          size: 1.8,
        });
        if (c.stomped) player.bounce();
      } else if (player.safe <= 0) {
        player.stun = 0.75;
        player.safe = 2.6;
        player.velocity.copy(toward(player.n, c.at)).multiplyScalar(-9);
        this.camera.shake = stage.calmMotion ? 0 : 0.5;
        this.sound.fx('hit');
        stage.particles.burst(player.world(planet.R, 1), { count: 18, colors: SNOW, speed: 5 });
        const lost = player.stack.length;
        this.drops += lost;
        this.gifts.scatter(player);
        this.view.say(lost > 1 ? 'Oups, les cadeaux !' : lost ? 'Oups, le cadeau !' : 'Aïe !');
      }
    }
  }
  private collect() {
    const { picked, full } = this.gifts.collect(this.player);
    for (const g of picked) {
      this.sound.fx('pick');
      this.stage.particles.burst(this.player.world(this.planet.R, 1.8), {
        count: 12,
        colors: [COLORS[g.color].hex, '#fff4dc'],
        speed: 3,
      });
    }
    if (full && this.clock > this.nextFullNotice) {
      this.nextFullNotice = this.clock + 2.5;
      this.sound.fx('full');
      this.view.say('Trois cadeaux, c’est le maximum');
    }
  }
  private deliverNearby(t: number) {
    if (t < this.nextDrop) return;
    for (const h of this.planet.houses) {
      const g =
        gap(h.n, this.player.n, this.planet.R) < 4 && this.player.stack.find((s) => s.color === h.color);
      if (g) {
        this.nextDrop = t + 0.28;
        this.deliver(g, h);
        return;
      }
    }
  }
  private deliver(g: Gift, h: House) {
    const { player, planet, stage } = this,
      from = g.model.getWorldPosition(new THREE.Vector3());
    player.stack.splice(player.stack.indexOf(g), 1);
    planet.root.add(g.model);
    g.model.quaternion.copy(player.model.quaternion);
    this.gifts.release(g);
    this.combo = rules.nextCombo(this.combo, this.comboLeft);
    this.comboLeft = rules.COMBO_WINDOW;
    const points = rules.deliveryPoints(this.combo),
      endless = this.mode === 'endless';
    this.score += points;
    if (!this.calm) this.time += endless ? rules.endlessTimeBonus(this.done) : rules.TOUR_TIME_BONUS;
    this.done++;
    h.joy = 3;
    this.sound.fx('deliver', this.combo);
    this.view.say(this.combo > 1 ? `Livré ! Série de ${this.combo}, +${points}` : `Livré ! +${points}`);
    this.flights.push({
      model: g.model,
      from,
      to: h.model.localToWorld(new THREE.Vector3(0, 1, 1.5)),
      up: h.n,
      t: 0,
      end: () =>
        stage.particles.burst(h.model.localToWorld(new THREE.Vector3(0, 1.6, 1.8)), {
          count: 26,
          colors: FESTIVE,
          speed: 5,
          gravity: 8,
          size: 1.1,
          life: 1.1,
        }),
    });
    this.spawnGift();
    if (endless) {
      if (this.grumps.count < rules.endlessGrumps(this.done)) this.grumps.add(player.n);
    } else if (this.done >= planet.level.gifts) this.win();
  }
  private fly(dt: number) {
    this.flights = this.flights.filter((f) => {
      f.t = Math.min(1, f.t + dt / 0.55);
      f.model.position.lerpVectors(f.from, f.to, f.t).addScaledVector(f.up, Math.sin(f.t * Math.PI) * 2.2);
      f.model.rotateY(dt * 9);
      f.model.scale.setScalar(1 - f.t * 0.5);
      if (f.t < 1) return true;
      f.end();
      f.model.removeFromParent();
      dispose(f.model);
      return false;
    });
  }
  private takeBonuses(dt: number, t: number, active: boolean) {
    const { player, planet, stage } = this,
      got = this.bonuses.update(dt, t, player, active);
    for (const n of got.sweets) {
      this.sweets++;
      this.score += 10;
      this.sound.fx('sugar');
      stage.particles.burst(n.clone().multiplyScalar(planet.R + 0.7), {
        count: 7,
        colors: ['#ffd34d', '#fff2b8'],
        speed: 2.6,
        gravity: 5,
        size: 0.7,
        life: 0.5,
      });
      if (this.mode === 'tour' && this.sweets === SUGAR_GOAL)
        this.view.say('15 étoiles en sucre : objectif atteint !');
    }
    if (active && this.mode === 'endless' && !this.bonuses.sweets.length) {
      this.bonuses.refill();
      this.score += 100;
      this.view.say('Toutes les étoiles ! +100');
    }
    for (const b of got.bonus) {
      player[b.kind] = BONUS_TIME[b.kind];
      this.sound.fx(b.kind);
      this.view.say(b.kind === 'cocoa' ? 'Chocolat chaud ! Pompon fonce' : 'Ding ! Les boules s’endorment');
      stage.particles.burst(b.n.clone().multiplyScalar(planet.R + 0.6), {
        count: 16,
        colors: ['#ff9d5a', '#ffd34d', '#ffffff'],
        speed: 4,
      });
    }
  }

  // ---------- fins de partie ----------
  private later(left: number, run: () => void) {
    this.timers.push({ left, run });
  }
  private win() {
    this.setState('won');
    const { data } = this.store,
      i = this.level,
      before = rules.totalStars(data),
      secretWasOpen = rules.isUnlocked(data, LEVELS.length - 1);
    if (!this.calm) this.score += rules.timePoints(this.time);
    const stars = rules.goals(this.sweets, this.drops),
      record = this.score > data.levels[i].best;
    data.levels[i] = {
      stars: rules.mergeStars(stars, data.levels[i].stars),
      best: Math.max(this.score, data.levels[i].best),
    };
    this.store.write();
    const result: TourResult = {
      level: i,
      score: this.score,
      best: data.levels[i].best,
      record,
      stars,
      sweets: this.sweets,
      drops: this.drops,
      newOutfits: unlockedBetween(before, rules.totalStars(data)),
      secretOpened: !secretWasOpen && rules.isUnlocked(data, LEVELS.length - 1),
    };
    this.later(0.9, () => {
      this.partyTime = 0;
      this.nextFirework = 0.4;
      this.player.cocoa = this.player.bell = 0;
      this.gifts.hide();
      this.grumps.hide();
      this.sound.fx('win');
      this.setState('party');
      this.later(2.4, () => this.view.won(result));
    });
  }
  private lose() {
    this.setState('lost');
    this.sound.fx('lose');
    if (this.mode === 'tour') {
      const left = this.planet.level.gifts - this.done;
      this.later(0.8, () => this.view.lost(left));
      return;
    }
    const best = this.store.data.endless,
      record = this.score > best.score;
    this.store.data.endless = {
      score: Math.max(best.score, this.score),
      gifts: Math.max(best.gifts, this.done),
    };
    this.store.write();
    this.later(0.8, () =>
      this.view.endlessOver({
        gifts: this.done,
        score: this.score,
        record,
        bestGifts: this.store.data.endless.gifts,
      }),
    );
  }
  private get partyAngle() {
    return 0.4 + (this.stage.calmMotion ? 0 : this.partyTime * 0.16);
  }
  private dance(dt: number, t: number) {
    this.partyTime += dt;
    const { player, planet, stage } = this,
      R = planet.R,
      guests: THREE.Object3D[] = planet.houses.map((h) => h.villager.model),
      middle = (guests.length + 1) >> 1;
    player.velocity.set(0, 0, 0);
    guests.splice(middle, 0, player.model);
    guests.forEach((g, i) => {
      const a = this.partyAngle + (i - middle) * 0.5,
        s = 5.4 / R,
        n = new THREE.Vector3(Math.sin(a) * Math.sin(s), Math.cos(s), Math.cos(a) * Math.sin(s));
      place(
        g,
        n,
        toward(n, new THREE.Vector3(Math.sin(a), 0.4, Math.cos(a))),
        R,
        Math.abs(Math.sin(t * 6 + i)) * 0.5,
      );
    });
    player.model.visible = true;
    player.model.pose({
      time: t,
      walk: 0,
      pace: 0,
      airborne: false,
      squash: 0,
      dizzy: false,
      flip: 0,
      carrying: false,
      dancing: true,
    });
    this.nextFirework -= dt;
    if (this.nextFirework > 0 || this.partyTime > 14) return;
    this.nextFirework = stage.calmMotion ? 1.6 : 0.55;
    const a = Math.random() * TAU,
      c = pick(FESTIVE);
    stage.particles.burst(new THREE.Vector3(Math.sin(a) * 7, R + 8 + Math.random() * 4, Math.cos(a) * 7), {
      count: 30,
      colors: [c, '#ffffff', c],
      speed: 6,
      gravity: 4,
      size: 1.4,
      life: 1.3,
    });
    this.sound.fx('boom');
  }

  // ---------- aides au joueur ----------
  /** Flèches vers les maisons des cadeaux portés, sinon vers le cadeau le plus proche. */
  private guide(t: number) {
    const { player, planet } = this,
      R = planet.R;
    for (const a of this.arrows) a.visible = false;
    if (this.state !== 'play') return;
    const nearest = this.gifts.nearest(player.n);
    const targets = player.stack.length
      ? [...new Set(player.stack.map((g) => g.color))].map((color) => ({
          color,
          n: planet.houses.find((h) => h.color === color)!.n,
        }))
      : nearest
        ? [nearest]
        : [];
    targets.forEach((target, i) => {
      if (gap(target.n, player.n, R) < 2.2) return;
      const n = player.n.clone(),
        arrow = this.arrows[i];
      slide(n, toward(n, target.n), 1.65 + Math.sin(t * 6) * 0.1, R);
      arrow.visible = true;
      arrow.material.color.set(COLORS[target.color].hex);
      place(arrow, n, toward(n, target.n), R, 0.3);
    });
  }
  private currentHint(dt: number): string {
    const { player, planet } = this,
      touch = this.input?.touch;
    if (this.mode === 'tour' && this.level === 0) {
      if (!player.moved)
        return touch ? 'Glisse le pouce à gauche pour avancer' : 'Avance avec les flèches ou ZQSD';
      if (this.done >= 2) return '';
      if (this.done === 1)
        return touch
          ? 'Le bouton Saut évite les boules grognonnes'
          : 'Espace pour sauter par-dessus les boules grognonnes';
      return player.stack.length
        ? 'Porte-le à la maison qui a le même symbole'
        : 'Suis la flèche et ramasse le cadeau';
    }
    if (player.moved) this.tipLeft -= dt;
    return this.tipLeft > 0
      ? (planet.level.tip ?? `${planet.level.gifts} cadeaux à livrer sur ${planet.level.name}`)
      : '';
  }
  private hudInfo(): HudInfo {
    const { player } = this,
      total = this.planet.level.gifts;
    return {
      mode: this.mode,
      time: this.calm ? null : Math.ceil(this.time),
      done: this.done,
      total,
      progress: this.mode === 'endless' ? (this.done % 10) / 10 : this.done / total,
      sweets: Math.min(this.sweets, this.mode === 'endless' ? Infinity : SUGAR_COUNT),
      score: this.score,
      bag: player.stack.map((g) => g.color),
      cocoa: player.cocoa / BONUS_TIME.cocoa,
      bell: player.bell / BONUS_TIME.bell,
    };
  }
}

const unlockedBetween = (before: number, after: number) =>
  OUTFITS.filter((o) => o.need > before && o.need <= after).map((o) => o.name);

function guideArrows(count: number) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.46);
  s.lineTo(0.34, -0.1);
  s.quadraticCurveTo(0.36, -0.2, 0.24, -0.17);
  s.lineTo(0, -0.08);
  s.lineTo(-0.24, -0.17);
  s.quadraticCurveTo(-0.36, -0.2, -0.34, -0.1);
  s.lineTo(0, 0.46);
  const geometry = new THREE.ShapeGeometry(s).rotateX(Math.PI / 2).scale(1.25, 1.25, 1.25);
  return Array.from({ length: count }, () => {
    const m = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthTest: false }),
    );
    m.renderOrder = 5;
    m.visible = false;
    return m;
  });
}
