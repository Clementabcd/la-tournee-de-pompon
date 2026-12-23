import * as THREE from 'three';
import type { LevelDef } from '../config/levels';
import type { Quality } from '../core/save';
import { mulberry32 } from '../core/rng';
import { randomDirection, TAU } from '../core/sphere';
import { Footprints, Particles, Snowfall } from './effects';
import { canvasTexture, GLOW } from './toolkit';

/** Moteur de rendu, lumières, ciel et effets : tout ce qui survit d'une planète à l'autre. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 260);
  readonly calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly particles = new Particles(260, this.calmMotion);
  readonly footprints = new Footprints();
  readonly snow = new Snowfall();
  private hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.6);
  private sun = new THREE.DirectionalLight('#ffecd6', 1.62);
  private sky: LevelDef | null = null;
  private quality: Quality = 'auto';
  private slow = false;
  private frames = { count: 0, time: 0 };
  /** Un menu occupe une partie de l'écran : la scène se décale pour rester visible. */
  private beside = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
    this.scene.add(
      this.hemi,
      this.sun,
      this.sun.target,
      this.stars(),
      this.particles.mesh,
      this.footprints.mesh,
      this.snow.points,
    );
    addEventListener('resize', () => this.resize());
  }
  get portrait() {
    return innerWidth < innerHeight;
  }

  setQuality(q: Quality) {
    this.quality = q;
    this.slow = false;
    this.frames = { count: 0, time: 0 };
    this.applyQuality();
  }
  private get light() {
    return this.quality === 'low' || (this.quality === 'auto' && this.slow);
  }
  private applyQuality() {
    const size = this.light ? 1024 : 2048,
      shadow = this.sun.shadow;
    if (shadow.mapSize.x !== size) {
      shadow.mapSize.set(size, size);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.resize();
  }
  /** En qualité automatique, allège le rendu si l'appareil peine pendant 4 secondes. */
  measure(dt: number) {
    if (this.quality !== 'auto' || this.slow || document.hidden || dt > 0.25) return;
    this.frames.count++;
    this.frames.time += dt;
    if (this.frames.time < 4) return;
    if (this.frames.count / this.frames.time < 42) {
      this.slow = true;
      this.applyQuality();
    }
    this.frames = { count: 0, time: 0 };
  }

  setSky(level: LevelDef) {
    this.sky = level;
    this.hemi.groundColor.set(level.tint);
    this.paintSky();
  }
  setBeside(beside: boolean) {
    this.beside = beside;
    this.frameView();
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.light ? 1 : 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 62 : 50;
    this.frameView();
    this.paintSky();
  }
  private frameView() {
    const w = innerWidth,
      h = innerHeight;
    if (this.beside && w > 820) this.camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    else if (this.beside) this.camera.setViewOffset(w, h, 0, h * 0.24, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
  /** Le soleil suit Pompon pour que la zone de jeu soit toujours éclairée. */
  aimSun(center: THREE.Vector3, forward: THREE.Vector3, right: THREE.Vector3, R: number, front: number) {
    this.sun.target.position.copy(center).multiplyScalar(R);
    this.sun.position
      .copy(this.sun.target.position)
      .addScaledVector(center, 24)
      .addScaledVector(right, 13)
      .addScaledVector(forward, front);
    this.hemi.position.copy(center);
  }
  render() {
    this.renderer.render(this.scene, this.camera);
  }

  private stars() {
    const rnd = mulberry32(7),
      p: number[] = [],
      g = new THREE.BufferGeometry();
    for (let i = 0; i < 900; i++)
      p.push(
        ...randomDirection(rnd)
          .multiplyScalar(120 + rnd() * 60)
          .toArray(),
      );
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return new THREE.Points(
      g,
      new THREE.PointsMaterial({
        map: GLOW,
        size: 2.2,
        color: '#fff6da',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
  }
  private paintSky() {
    const L = this.sky;
    if (!L) return;
    const s = Math.min(1, 1000 / Math.max(innerWidth, innerHeight)),
      W = Math.max(2, Math.round(innerWidth * s)),
      H = Math.max(2, Math.round(innerHeight * s));
    if (this.scene.background instanceof THREE.Texture) this.scene.background.dispose();
    this.scene.background = canvasTexture(W, H, (x) => {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, L.sky[0]);
      g.addColorStop(0.42, L.sky[1]);
      g.addColorStop(0.85, L.sky[2]);
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      if (L.aurora)
        for (let k = 0; k < 3; k++)
          for (let i = 0; i < W; i += 3) {
            const y = H * (0.16 + k * 0.08) + Math.sin((i / W) * 7 + k * 2) * H * 0.06,
              q = x.createLinearGradient(0, y - H * 0.16, 0, y);
            q.addColorStop(0, 'rgba(120,255,200,0)');
            q.addColorStop(
              0.8,
              `rgba(${k === 1 ? '150,220,255' : '120,255,190'},${0.16 + 0.12 * Math.sin(i * 0.05 + k)})`,
            );
            q.addColorStop(1, 'rgba(120,255,200,0)');
            x.fillStyle = q;
            x.fillRect(i, y - H * 0.16, 3, H * 0.16);
          }
      const mx = W * 0.8,
        my = H * 0.2,
        r = Math.min(W, H) * 0.062,
        m = x.createRadialGradient(mx, my, r * 0.8, mx, my, r * 4);
      m.addColorStop(0, 'rgba(255,246,220,.5)');
      m.addColorStop(1, 'rgba(255,246,220,0)');
      x.fillStyle = m;
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff6df';
      x.beginPath();
      x.arc(mx, my, r, 0, TAU);
      x.fill();
      x.fillStyle = 'rgba(226,205,170,.5)';
      for (const [a, b, c] of [
        [-0.35, -0.2, 0.2],
        [0.3, 0.25, 0.26],
        [0.1, -0.5, 0.12],
        [-0.2, 0.5, 0.14],
      ]) {
        x.beginPath();
        x.arc(mx + a * r, my + b * r, c * r, 0, TAU);
        x.fill();
      }
    });
  }
}
