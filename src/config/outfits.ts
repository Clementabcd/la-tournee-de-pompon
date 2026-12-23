export type HatId = 'none' | 'santa' | 'elf' | 'muffs' | 'top' | 'holly' | 'crown' | 'halo';
export interface Outfit {
  id: string;
  name: string;
  hat: HatId;
  scarf: string;
  /** Étoiles totales nécessaires. */
  need: number;
  /** Hauteur ajoutée sous la pile de cadeaux. */
  lift: number;
}
export const OUTFITS: Outfit[] = [
  { id: 'classic', name: 'Écharpe rouge', hat: 'none', scarf: '#e8374a', need: 0, lift: 0 },
  { id: 'santa', name: 'Bonnet de Noël', hat: 'santa', scarf: '#2f9e5b', need: 2, lift: 0.4 },
  { id: 'elf', name: 'Petit lutin', hat: 'elf', scarf: '#f5b021', need: 4, lift: 0.45 },
  { id: 'muffs', name: 'Cache-oreilles', hat: 'muffs', scarf: '#6fb7ef', need: 6, lift: 0.1 },
  { id: 'top', name: 'Haut-de-forme', hat: 'top', scarf: '#33405e', need: 8, lift: 0.45 },
  { id: 'holly', name: 'Couronne de houx', hat: 'holly', scarf: '#c22a3e', need: 10, lift: 0.1 },
  { id: 'crown', name: 'Couronne dorée', hat: 'crown', scarf: '#9a55d0', need: 13, lift: 0.3 },
  { id: 'halo', name: 'Pluie d’étoiles', hat: 'halo', scarf: '#ffd34d', need: 18, lift: 0.35 },
];
export const outfitById = (id: string) => OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];
