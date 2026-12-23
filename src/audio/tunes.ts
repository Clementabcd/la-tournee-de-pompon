/**
 * Chants de Noël traditionnels, tous dans le domaine public.
 * Notes : majuscule = octave 5, minuscule = octave 6, « , » = octave 4, « # » dièse, « _ » bémol, R = silence.
 * Le nombre est la durée en temps. Un accord par mesure ; « pick » est la levée en temps.
 */
export type TuneId = 'vent' | 'sapin' | 'houx' | 'nuit' | 'voeux' | 'joie';
interface Source {
  bpm: number;
  beats: number;
  pick: number;
  key: number;
  notes: string;
  chords: string;
}
export interface Tune {
  bpm: number;
  beats: number;
  pick: number;
  notes: [midi: number, beats: number][];
  chords: [number, number, number][];
}

const SOURCES: Record<TuneId, Source> = {
  vent: {
    bpm: 176,
    beats: 4,
    pick: 0,
    key: 0,
    notes:
      'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2 E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 G1 G1 F1 D1 C4',
    chords: 'C C C C F C D G C C C C F C G C',
  },
  sapin: {
    bpm: 104,
    beats: 3,
    pick: 1,
    key: 0,
    notes:
      'C1 F.75 F.25 F1 G1 A.75 A.25 A1.5 A.5 G.5 A.5 B_1 E1 G1 F1 C1 F.75 F.25 F1 G1 A.75 A.25 A1.5 A.5 G.5 A.5 B_1 E1 G1 F1 R.5 c.5 c.5 A.5 d1.5 c.5 c.5 B_.5 B_1.5 B_.5 B_.5 G.5 c1.5 B_.5 B_.5 A.5 A1 C1 F.75 F.25 F1 G1 A.75 A.25 A1.5 A.5 G.5 A.5 B_1 E1 G1 F1',
    chords: 'F F C F F F C F F Gm C F F F C F',
  },
  houx: {
    bpm: 168,
    beats: 4,
    pick: 0,
    key: 0,
    notes:
      'G1.5 F.5 E1 D1 C1 D1 E1 C1 D.5 E.5 F.5 D.5 E1.5 D.5 C1 ,B1 C2 G1.5 F.5 E1 D1 C1 D1 E1 C1 D.5 E.5 F.5 D.5 E1.5 D.5 C1 ,B1 C2 D1.5 E.5 F1 D1 E1.5 F.5 G1 D1 E.5 F#.5 G1 A.5 B.5 c1 B1 A1 G2 G1.5 F.5 E1 D1 C1 D1 E1 C1 A.5 A.5 A.5 A.5 G1.5 F.5 E1 D1 C2',
    chords: 'C C G C C C G C G C G G C C F C',
  },
  nuit: {
    bpm: 112,
    beats: 3,
    pick: 0,
    key: -2,
    notes:
      'G1.5 A.5 G1 E3 G1.5 A.5 G1 E3 d2 d1 B3 c2 c1 G3 A2 A1 c1.5 B.5 A1 G1.5 A.5 G1 E3 A2 A1 c1.5 B.5 A1 G1.5 A.5 G1 E3 d2 d1 f1.5 d.5 B1 c3 e3 c1.5 G.5 E1 G1.5 F.5 D1 C3 R3',
    chords: 'C C C C G G C C F F C C F F C C G G C C C G C C',
  },
  voeux: {
    bpm: 168,
    beats: 3,
    pick: 1,
    key: -5,
    notes:
      'G1 c1 c.5 d.5 c.5 B.5 A1 A1 A1 d1 d.5 e.5 d.5 c.5 B1 G1 G1 e1 e.5 f.5 e.5 d.5 c1 A1 G.5 G.5 A1 d1 B1 c2 G1 c1 c1 c1 B2 B1 c1 B1 A1 G2 d1 e1 d1 c1 g1 G1 G.5 G.5 A1 d1 B1 c2',
    chords: 'C F D G E Am G C C G D G C C G C',
  },
  joie: {
    bpm: 92,
    beats: 2,
    pick: 0,
    key: 0,
    notes:
      'c1 B.75 A.25 G1.5 F.5 E1 D1 C1.5 G.5 A1.5 A.5 B1.5 B.5 c1.5 c.5 c.5 B.5 A.5 G.5 G.75 F.25 E.5 c.5 c.5 B.5 A.5 G.5 G.75 F.25 E.5 E.5 E.5 E.5 E.5 E.25 F.25 G1.5 F.25 E.25 D.5 D.5 D.5 D.25 E.25 F1.5 E.25 D.25 C.5 c1 A.5 G.75 F.25 E.5 F.5 E1 D1 C2',
    chords: 'C G G C F G C C C C C C C G G F C G C',
  },
};
const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function parseTune(s: Source): Tune {
  const notes = s.notes.split(' ').map((token): [number, number] => {
    const m = token.match(/^(,?)([A-GRa-g])([#_]?)([\d.]+)$/);
    if (!m) throw new Error(`Note illisible : ${token}`);
    const letter = m[2].toUpperCase();
    if (letter === 'R') return [0, Number(m[4])];
    const octave = m[1] ? 60 : m[2] === letter ? 72 : 84;
    return [octave + SEMITONES[letter] + (m[3] === '#' ? 1 : m[3] === '_' ? -1 : 0) + s.key, Number(m[4])];
  });
  const chords = s.chords.split(' ').map((c): [number, number, number] => {
    const root = 48 + SEMITONES[c[0]] + s.key;
    return [root, root + (c[1] === 'm' ? 3 : 4), root + 7];
  });
  return { bpm: s.bpm, beats: s.beats, pick: s.pick, notes, chords };
}
export const TUNES = Object.fromEntries(
  Object.entries(SOURCES).map(([id, s]) => [id, parseTune(s)]),
) as Record<TuneId, Tune>;
