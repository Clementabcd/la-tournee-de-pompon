const MOVES: Record<string, [number, number]> = {
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};
const JUMP_BUFFER = 0.14;

export interface InputHandlers {
  playing(): boolean;
  pauseToggle(): void;
  mute(): void;
  menuMove(step: number): void;
  menuConfirm(): void;
}

/** Clavier (positions physiques, donc ZQSD et WASD), tactile et manette. */
export class Input {
  touch = matchMedia('(pointer: coarse)').matches;
  private keys = new Set<string>();
  private stick = { id: null as number | null, x: 0, y: 0, ox: 0, oy: 0 };
  private pad = { x: 0, y: 0, buttons: [] as boolean[], menuY: 0 };
  private jump = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private stickEl: HTMLElement,
    jumpEl: HTMLElement,
    private on: InputHandlers,
  ) {
    addEventListener('keydown', (e) => this.keydown(e));
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.reset());
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel'] as const)
      canvas.addEventListener(t, (e) => {
        if (e.pointerId === this.stick.id) this.release();
      });
    jumpEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.jump = JUMP_BUFFER;
    });
    if (this.touch) this.enableTouch();
  }
  reset() {
    this.keys.clear();
    this.release();
    this.jump = 0;
  }

  /** Direction demandée, de longueur 1 au plus. */
  direction(): [number, number] {
    let x = this.stick.x + this.pad.x,
      y = this.stick.y + this.pad.y;
    for (const k of this.keys) {
      x += MOVES[k][0];
      y += MOVES[k][1];
    }
    const l = Math.hypot(x, y);
    return l > 1 ? [x / l, y / l] : [x, y];
  }
  /** Vrai une seule fois par appui ; l'appui reste valable un court instant. */
  takeJump(ready: boolean): boolean {
    if (this.jump <= 0 || !ready) return false;
    this.jump = 0;
    return true;
  }
  update(dt: number) {
    this.jump = Math.max(0, this.jump - dt);
    this.pollPad();
  }

  private keydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (this.on.playing()) {
      if (MOVES[e.code]) {
        this.keys.add(e.code);
        e.preventDefault();
      }
      if (e.code === 'Space') {
        if (!e.repeat) this.jump = JUMP_BUFFER;
        e.preventDefault();
      }
    }
    if (e.repeat) return;
    if (key === 'escape' || key === 'p') this.on.pauseToggle();
    if (key === 'm') this.on.mute();
  }
  private enableTouch() {
    this.touch = true;
    document.body.classList.add('touch');
  }
  private down(e: PointerEvent) {
    if (!this.on.playing() || e.pointerType === 'mouse') return;
    this.enableTouch();
    if (this.stick.id !== null || e.clientX > innerWidth * 0.6) {
      this.jump = JUMP_BUFFER;
      return;
    }
    Object.assign(this.stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* pointeur déjà relâché */
    }
    this.draw();
  }
  private move(e: PointerEvent) {
    if (e.pointerId !== this.stick.id) return;
    const x = (e.clientX - this.stick.ox) / 52,
      y = (this.stick.oy - e.clientY) / 52,
      l = Math.max(1, Math.hypot(x, y));
    this.stick.x = x / l;
    this.stick.y = y / l;
    this.draw();
  }
  private release() {
    Object.assign(this.stick, { id: null, x: 0, y: 0 });
    this.draw();
  }
  private draw() {
    const { id, x, y, ox, oy } = this.stick,
      el = this.stickEl;
    el.classList.toggle('held', id !== null);
    el.style.left = id === null ? '' : `${ox}px`;
    el.style.top = id === null ? '' : `${oy}px`;
    (el.firstElementChild as HTMLElement).style.transform = `translate(${x * 34}px, ${-y * 34}px)`;
  }
  private pollPad() {
    let pad: Gamepad | null = null;
    try {
      pad = navigator.getGamepads().find((p) => p?.connected) ?? null;
    } catch {
      /* manettes interdites par la page hôte */
    }
    if (!pad) {
      this.pad.x = this.pad.y = 0;
      return;
    }
    const dead = (v: number) => (Math.abs(v) < 0.2 ? 0 : v),
      b = pad.buttons.map((k) => k.pressed),
      was = this.pad.buttons;
    const hit = (i: number) => b[i] && !was[i];
    const x = dead(pad.axes[0] ?? 0) + (b[15] ? 1 : 0) - (b[14] ? 1 : 0),
      y = -dead(pad.axes[1] ?? 0) + (b[12] ? 1 : 0) - (b[13] ? 1 : 0);
    if (this.on.playing()) {
      this.pad.x = x;
      this.pad.y = y;
      if (hit(0)) this.jump = JUMP_BUFFER;
    } else {
      this.pad.x = this.pad.y = 0;
      const step = Math.abs(y) > 0.5 ? -Math.sign(y) : Math.abs(x) > 0.5 ? Math.sign(x) : 0;
      if (step && step !== this.pad.menuY) this.on.menuMove(step);
      this.pad.menuY = step;
      if (hit(0)) this.on.menuConfirm();
    }
    if (hit(9)) this.on.pauseToggle();
    this.pad.buttons = b;
  }
}
