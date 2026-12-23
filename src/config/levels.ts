import type { TuneId } from '../audio/tunes';

export type DecorKind =
  'igloo' | 'lamp' | 'snowman' | 'lolly' | 'cane' | 'crystal' | 'pine' | 'gum' | 'cookie';

export interface LevelDef {
  name: string;
  /** Rayon de la planète. */
  R: number;
  /** Indices dans COLORS : une maison par couleur. */
  colors: number[];
  gifts: number;
  grumps: number;
  grumpSpeed: number;
  /** Les boules poursuivent Pompon quand il est proche. */
  chase: boolean;
  time: number;
  ponds: number;
  tune: TuneId;
  sky: [string, string, string];
  aurora?: boolean;
  snow: string;
  tint: string;
  ball: string;
  greens: string[];
  decor: Partial<Record<DecorKind, number>>;
  bells: number;
  mugs: number;
  tip?: string;
  /** Planète secrète : nombre total d'étoiles requis. */
  needStars?: number;
}

export const SUGAR_COUNT = 20;
export const SUGAR_GOAL = 15;
export const CARRY_MAX = 3;

export const LEVELS: LevelDef[] = [
  {
    name: 'Flocon',
    R: 18,
    colors: [0, 1],
    gifts: 4,
    grumps: 1,
    grumpSpeed: 2.6,
    chase: false,
    time: 100,
    ponds: 0,
    tune: 'vent',
    sky: ['#23457f', '#7d86c4', '#ffc6ad'],
    snow: '#ffffff',
    tint: '#cfe0fa',
    ball: '#dfeaff',
    greens: ['#2f8a5a', '#3b9d68'],
    decor: { pine: 12, snowman: 3, lamp: 5, cane: 3 },
    bells: 0,
    mugs: 1,
  },
  {
    name: 'Sapinette',
    R: 19,
    colors: [0, 1, 3],
    gifts: 6,
    grumps: 3,
    grumpSpeed: 2.9,
    chase: false,
    time: 130,
    ponds: 1,
    tune: 'sapin',
    sky: ['#0f4356', '#3a9195', '#ffe2a6'],
    snow: '#fbfff8',
    tint: '#c3e6d8',
    ball: '#8fd0ae',
    greens: ['#1f7552', '#2f8a5a', '#58a878'],
    decor: { pine: 30, snowman: 2, lamp: 5 },
    bells: 0,
    mugs: 1,
    tip: 'Appuie deux fois pour faire un double saut',
  },
  {
    name: 'Berlingot',
    R: 19.5,
    colors: [0, 1, 2, 4],
    gifts: 8,
    grumps: 4,
    grumpSpeed: 3.2,
    chase: true,
    time: 160,
    ponds: 1,
    tune: 'houx',
    sky: ['#8a3b78', '#f08fb0', '#ffe3c4'],
    snow: '#fff5f7',
    tint: '#ffc3d6',
    ball: '#ffb3cc',
    greens: ['#ff8fb3', '#8fd6c4', '#ffb26b'],
    decor: { lolly: 9, cane: 9, gum: 12, pine: 6, lamp: 4 },
    bells: 1,
    mugs: 1,
    tip: 'La clochette endort les boules et attire les étoiles',
  },
  {
    name: 'Glaçon',
    R: 20.5,
    colors: [0, 1, 2, 3],
    gifts: 9,
    grumps: 5,
    grumpSpeed: 3.5,
    chase: true,
    time: 180,
    ponds: 6,
    tune: 'nuit',
    sky: ['#155089', '#5cb5dc', '#e6fbff'],
    snow: '#ffffff',
    tint: '#b4dcf7',
    ball: '#9fdcff',
    greens: ['#4aa3a0', '#6fbfc4'],
    decor: { crystal: 14, igloo: 3, pine: 8, snowman: 4, lamp: 4 },
    bells: 1,
    mugs: 2,
    tip: 'Attention, la glace fait glisser',
  },
  {
    name: 'Pôle Nord',
    R: 22,
    colors: [0, 1, 2, 3, 4],
    gifts: 12,
    grumps: 7,
    grumpSpeed: 3.8,
    chase: true,
    time: 230,
    ponds: 3,
    tune: 'voeux',
    sky: ['#0e1a44', '#2b4a86', '#57b99c'],
    aurora: true,
    snow: '#f6f9ff',
    tint: '#a9c2ee',
    ball: '#5b7fd0',
    greens: ['#2a7f63', '#39937a'],
    decor: { pine: 20, lamp: 8, cane: 7, snowman: 4, gum: 4, igloo: 1 },
    bells: 1,
    mugs: 2,
  },
  {
    name: 'Pain d’épices',
    R: 21,
    colors: [0, 1, 2, 3, 4],
    gifts: 14,
    grumps: 8,
    grumpSpeed: 4.1,
    chase: true,
    time: 240,
    ponds: 2,
    tune: 'joie',
    sky: ['#4a1f3d', '#c9605a', '#ffd08a'],
    snow: '#fff3df',
    tint: '#f0c795',
    ball: '#e2a262',
    greens: ['#3b9d68', '#e8576b', '#f2b24a'],
    decor: { cookie: 12, gum: 14, lolly: 6, cane: 8, pine: 8, lamp: 6 },
    bells: 2,
    mugs: 2,
    needStars: 12,
  },
];

/** Nuit infinie : une planète au hasard, cinq maisons, et le chrono qui ne se recharge qu'en livrant. */
export function endlessLevel(base: LevelDef): LevelDef {
  return {
    ...base,
    name: 'Nuit infinie',
    R: Math.max(21, base.R),
    colors: [0, 1, 2, 3, 4],
    gifts: Infinity,
    grumps: 2,
    grumpSpeed: 3,
    chase: true,
    time: 60,
    bells: 1,
    mugs: 2,
    tip: 'Chaque cadeau livré rallonge la nuit',
    needStars: undefined,
  };
}
