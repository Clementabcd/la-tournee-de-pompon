/** Couleurs de cadeaux. Chacune a aussi un symbole, pour rester lisible sans distinguer les couleurs. */
export const SHAPES = {
  heart:
    'M12 21C5 15.5 2.5 12 2.5 8.3 2.5 5.3 4.8 3.2 7.5 3.2 9.4 3.2 11.1 4.2 12 5.9 12.9 4.2 14.6 3.2 16.5 3.2 19.2 3.2 21.5 5.3 21.5 8.3 21.5 12 19 15.5 12 21Z',
  star: 'M12 2 15 8.6 22 9.4 16.8 14.2 18.2 21.3 12 17.7 5.8 21.3 7.2 14.2 2 9.4 9 8.6Z',
  moon: 'M15.5 2.5A10 10 0 1 0 21.5 15.5 8.5 8.5 0 0 1 15.5 2.5Z',
  tree: 'M12 1.5 17.5 8.5H15L19 14H16L20.5 19.5H13.7V22.5H10.3V19.5H3.5L8 14H5L9 8.5H6.5Z',
  gem: 'M7 3.5H17L22 9.5 12 21.5 2 9.5Z',
} as const;
export type ShapeId = keyof typeof SHAPES;

export const COLORS: { shape: ShapeId; name: string; hex: string }[] = [
  { shape: 'heart', name: 'cœur', hex: '#e8374a' },
  { shape: 'star', name: 'étoile', hex: '#2f7de0' },
  { shape: 'moon', name: 'lune', hex: '#f5b021' },
  { shape: 'tree', name: 'sapin', hex: '#2f9e5b' },
  { shape: 'gem', name: 'diamant', hex: '#9a55d0' },
];
export const FESTIVE = ['#ff5a5a', '#ffd34d', '#5fe092', '#6cbcff', '#ff9ad2', '#ffffff'];
export const SNOW = ['#ffffff', '#e6f0ff'];
