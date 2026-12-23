import { LEVELS, SUGAR_GOAL } from '../config/levels';
import type { SaveData, Stars } from './save';

/** Règles du jeu sans rendu ni DOM, pour pouvoir les tester. */
export const COMBO_WINDOW = 9;
export const COMBO_MAX = 5;
export const TOUR_TIME_BONUS = 6;

export const nextCombo = (combo: number, windowLeft: number) =>
  windowLeft > 0 ? Math.min(COMBO_MAX, combo + 1) : 1;
export const deliveryPoints = (combo: number) => 100 * combo;
export const timePoints = (seconds: number) => Math.ceil(Math.max(0, seconds)) * 5;
/** En nuit infinie, chaque livraison rapporte de moins en moins de temps. */
export const endlessTimeBonus = (done: number) => Math.max(3, 9 - done * 0.2);
/** Une boule de plus toutes les 4 livraisons, jusqu'à 10. */
export const endlessGrumps = (done: number) => Math.min(10, 2 + Math.floor(done / 4));

export const goals = (sweets: number, drops: number): Stars => [
  1,
  sweets >= SUGAR_GOAL ? 1 : 0,
  drops === 0 ? 1 : 0,
];
export const mergeStars = (a: Stars, b: Stars): Stars => [a[0] | b[0], a[1] | b[1], a[2] | b[2]];
export const countStars = (s: Stars) => s[0] + s[1] + s[2];
export const totalStars = (save: SaveData) => save.levels.reduce((n, l) => n + countStars(l.stars), 0);

export function isUnlocked(save: SaveData, i: number): boolean {
  const need = LEVELS[i].needStars;
  if (need !== undefined) return totalStars(save) >= need;
  return i === 0 || save.levels[i - 1].stars[0] === 1;
}
export const endlessUnlocked = (save: SaveData) => save.levels[0].stars[0] === 1;
/** Première planète ouverte pas encore terminée, sinon la première. */
export function nextLevel(save: SaveData): number {
  const i = LEVELS.findIndex((_, k) => isUnlocked(save, k) && save.levels[k].stars[0] === 0);
  return Math.max(0, i);
}
