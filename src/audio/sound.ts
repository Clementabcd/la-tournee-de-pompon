import { TUNES, type Tune, type TuneId } from './tunes';

type Fx =
  | 'jump'
  | 'double'
  | 'land'
  | 'step'
  | 'pick'
  | 'sugar'
  | 'deliver'
  | 'cocoa'
  | 'bell'
  | 'hit'
  | 'pop'
  | 'full'
  | 'tick'
  | 'click'
  | 'win'
  | 'lose'
  | 'boom';
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Musique et bruitages synthétisés avec WebAudio : aucun fichier son à charger. */
export class Sound {
  private ac: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private fxBus!: GainNode;
  private noise!: AudioBuffer;
  private tune: Tune | null = null;
  private note = 0;
  private bar = 0;
  private nextNote = 0;
  private nextBar = 0;
  private quiet = false;
  private levels = { muted: false, music: 0.7, effects: 0.8 };

  /** À appeler depuis un clic ou une touche : les navigateurs l'exigent. */
  unlock() {
    if (this.ac) {
      if (this.ac.state === 'suspended') void this.ac.resume().catch(() => {});
      return;
    }
    try {
      const ac = new AudioContext();
      this.ac = ac;
      this.master = ac.createGain();
      this.master.connect(ac.createDynamicsCompressor()).connect(ac.destination);
      this.musicBus = ac.createGain();
      this.musicBus.connect(this.master);
      this.fxBus = ac.createGain();
      this.fxBus.connect(this.master);
      this.noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.apply();
      this.rewind();
      setInterval(() => this.schedule(), 60);
    } catch {
      this.ac = null;
    }
  }
  setLevels(levels: { muted: boolean; music: number; effects: number }) {
    this.levels = { muted: levels.muted, music: levels.music, effects: levels.effects };
    this.apply();
  }
  /** Baisse la musique pendant la pause. */
  setQuiet(quiet: boolean) {
    this.quiet = quiet;
    this.apply();
  }
  suspend(hidden: boolean) {
    if (this.ac) void (hidden ? this.ac.suspend() : this.ac.resume()).catch(() => {});
  }
  play(id: TuneId) {
    if (this.tune === TUNES[id]) return;
    this.tune = TUNES[id];
    this.rewind();
  }

  private apply() {
    if (!this.ac) return;
    const t = this.ac.currentTime,
      l = this.levels;
    this.master.gain.setTargetAtTime(l.muted ? 0 : 0.9, t, 0.03);
    this.musicBus.gain.setTargetAtTime(l.music * 0.72 * (this.quiet ? 0.3 : 1), t, 0.1);
    this.fxBus.gain.setTargetAtTime(l.effects, t, 0.03);
  }
  private rewind() {
    if (!this.ac || !this.tune) return;
    this.note = this.bar = 0;
    this.nextNote = this.ac.currentTime + 0.15;
    this.nextBar = this.nextNote + (this.tune.pick * 60) / this.tune.bpm;
  }
  private tone(
    f: number,
    t: number,
    dur: number,
    vol: number,
    type: OscillatorType,
    bus: AudioNode,
    slideTo?: number,
  ) {
    const o = this.ac!.createOscillator(),
      g = this.ac!.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  private hiss(
    t: number,
    dur: number,
    vol: number,
    freq: number,
    bus: AudioNode,
    type: BiquadFilterType = 'highpass',
  ) {
    const s = this.ac!.createBufferSource(),
      f = this.ac!.createBiquadFilter(),
      g = this.ac!.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus);
    s.start(t);
    s.stop(t + dur);
  }
  private musicBox(midi: number, t: number, len: number) {
    const f = hz(midi),
      d = Math.min(2, 0.7 + len * 0.5),
      bus = this.musicBus;
    this.tone(f, t, d, 0.2, 'sine', bus);
    this.tone(f * 2, t, d * 0.6, 0.07, 'sine', bus);
    this.tone(f * 4.02, t, d * 0.25, 0.04, 'sine', bus);
  }
  /** Programme les notes un quart de seconde à l'avance pour un tempo stable. */
  private schedule() {
    const ac = this.ac,
      tune = this.tune;
    if (!ac || !tune || ac.state !== 'running') return;
    const beat = 60 / tune.bpm,
      now = ac.currentTime,
      bus = this.musicBus;
    if (Math.min(this.nextNote, this.nextBar) < now - 1) this.rewind();
    while (Math.min(this.nextNote, this.nextBar) < now + 0.25) {
      const notesLeft = this.note < tune.notes.length,
        barsLeft = this.bar < tune.chords.length;
      if (notesLeft && (this.nextNote <= this.nextBar || !barsLeft)) {
        const [midi, len] = tune.notes[this.note++];
        if (midi) this.musicBox(midi, this.nextNote, len * beat);
        this.nextNote += len * beat;
      } else if (barsLeft) {
        const chord = tune.chords[this.bar++],
          t = this.nextBar;
        this.tone(hz(chord[0] - 12), t, beat * 1.6, 0.16, 'triangle', bus);
        for (let k = 1; k < tune.beats; k++)
          for (const m of chord) this.tone(hz(m + 12), t + k * beat, beat * 0.8, 0.028, 'triangle', bus);
        for (let k = 0; k < tune.beats; k++) {
          this.hiss(t + k * beat, 0.07, 0.035, 7500, bus);
          this.hiss(t + (k + 0.5) * beat, 0.04, 0.014, 8500, bus);
        }
        this.nextBar += tune.beats * beat;
      } else {
        const start = Math.max(this.nextBar - tune.pick * beat, this.nextNote) + tune.beats * beat;
        this.note = this.bar = 0;
        this.nextNote = start;
        this.nextBar = start + tune.pick * beat;
        break;
      }
    }
  }
  fx(name: Fx, combo = 1) {
    const ac = this.ac;
    if (!ac || this.levels.muted || ac.state !== 'running') return;
    const t = ac.currentTime,
      bus = this.fxBus;
    const arp = (notes: number[], gap: number, dur: number, vol: number, type: OscillatorType = 'triangle') =>
      notes.forEach((n, i) => this.tone(hz(n), t + i * gap, dur, vol, type, bus));
    switch (name) {
      case 'jump':
        return this.tone(330, t, 0.2, 0.16, 'sine', bus, 760);
      case 'double':
        return this.tone(520, t, 0.24, 0.16, 'sine', bus, 1250);
      case 'land':
        return this.hiss(t, 0.12, 0.14, 900, bus, 'lowpass');
      case 'step':
        return this.hiss(t, 0.05, 0.045, 2600, bus, 'bandpass');
      case 'pick':
        return arp([76, 81, 88], 0.06, 0.25, 0.2);
      case 'sugar':
        return arp([91, 96], 0.05, 0.2, 0.1, 'sine');
      case 'deliver':
        return arp(
          [72, 76, 79, 84, 88].map((n) => n + (combo - 1) * 2),
          0.07,
          0.45,
          0.2,
        );
      case 'cocoa':
        return arp([60, 64, 67, 72, 76, 79, 84], 0.04, 0.3, 0.16);
      case 'bell':
        return arp([96, 91, 96, 91, 100], 0.09, 0.7, 0.13, 'sine');
      case 'hit':
        this.tone(240, t, 0.35, 0.25, 'sawtooth', bus, 70);
        return this.hiss(t, 0.3, 0.4, 1200, bus, 'lowpass');
      case 'pop':
        this.tone(500, t, 0.15, 0.25, 'square', bus, 1200);
        return this.hiss(t, 0.2, 0.3, 1500, bus, 'lowpass');
      case 'full':
        return arp([64, 60], 0.1, 0.15, 0.14);
      case 'tick':
        return this.tone(1250, t, 0.05, 0.13, 'square', bus);
      case 'click':
        return this.tone(700, t, 0.08, 0.12, 'sine', bus, 950);
      case 'win':
        return arp([72, 76, 79, 84, 79, 84, 88, 91, 96], 0.11, 0.8, 0.22);
      case 'lose':
        return arp([72, 71, 69, 67, 64, 60], 0.16, 0.5, 0.18);
      case 'boom':
        this.hiss(t, 0.45, 0.16, 700, bus, 'lowpass');
        return arp([84 + Math.floor(Math.random() * 12)], 0, 0.5, 0.05, 'sine');
    }
  }
}
