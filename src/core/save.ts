import { LEVELS } from '../config/levels';
import { OUTFITS } from '../config/outfits';

export type Quality = 'auto' | 'high' | 'low';
export type Stars = [number, number, number];
export interface Settings {
  calm: boolean;
  muted: boolean;
  music: number;
  effects: number;
  quality: Quality;
}
export interface SaveData {
  version: 2;
  levels: { stars: Stars; best: number }[];
  endless: { score: number; gifts: number };
  outfit: string;
  settings: Settings;
}
const KEY = 'pompon';

export function emptySave(): SaveData {
  return {
    version: 2,
    levels: LEVELS.map(() => ({ stars: [0, 0, 0], best: 0 })),
    endless: { score: 0, gifts: 0 },
    outfit: 'classic',
    settings: { calm: false, muted: false, music: 0.7, effects: 0.8, quality: 'auto' },
  };
}
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
const num = (v: unknown, max = Number.MAX_SAFE_INTEGER) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : null;
const stars = (v: unknown): Stars => {
  const a = Array.isArray(v) ? v : [];
  return [a[0] ? 1 : 0, a[1] ? 1 : 0, a[2] ? 1 : 0];
};

/** Lit n'importe quelle donnée stockée sans jamais échouer, et convertit les sauvegardes de la version 1. */
export function parseSave(raw: string | null): SaveData {
  const s = emptySave();
  let d: Record<string, unknown>;
  try {
    d = obj(JSON.parse(raw ?? '{}'));
  } catch {
    return s;
  }
  if (d.version === 2) {
    const levels = Array.isArray(d.levels) ? d.levels : [];
    s.levels = s.levels.map((_, i) => ({
      stars: stars(obj(levels[i]).stars),
      best: num(obj(levels[i]).best) ?? 0,
    }));
    const e = obj(d.endless);
    s.endless = { score: num(e.score) ?? 0, gifts: num(e.gifts) ?? 0 };
    if (OUTFITS.some((o) => o.id === d.outfit)) s.outfit = d.outfit as string;
    const o = obj(d.settings);
    s.settings.calm = o.calm === true;
    s.settings.muted = o.muted === true;
    s.settings.music = num(o.music, 1) ?? s.settings.music;
    s.settings.effects = num(o.effects, 1) ?? s.settings.effects;
    if (o.quality === 'high' || o.quality === 'low') s.settings.quality = o.quality;
  } else {
    const oldStars = Array.isArray(d.stars) ? d.stars : [];
    const best = Array.isArray(d.best) ? d.best : [];
    s.levels = s.levels.map((_, i) => ({ stars: stars(oldStars[i]), best: num(best[i]) ?? 0 }));
    s.settings.calm = d.calm === true;
    s.settings.muted = d.mute === true;
  }
  return s;
}

export class SaveStore {
  readonly data: SaveData;
  constructor() {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      /* stockage bloqué : on joue sans sauvegarde */
    }
    this.data = parseSave(raw);
  }
  write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* idem */
    }
  }
}
