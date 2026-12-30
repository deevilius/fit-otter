import { GUIDES } from '../../src/content/exercises';
import { EXERCISES } from '../../src/db/seed';
import { nameOf, PHRASES } from '../../src/lib/voice';

/** Alles, was die Stimme sagen kann. Zu jedem Stück gehört eine Tondatei in `assets/voice`. */
export const PIECES: string[] = [...new Set([
  ...Object.values(PHRASES),
  // Der Plan erlaubt höchstens zehn Sätze. Ab zwei Minuten Halten zählt nur noch die Anzeige.
  ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `Satz ${n}.`),
  ...[10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110].map((n) => `${n} Sekunden.`),
  ...EXERCISES.map((e) => nameOf(e.name)),
  ...Object.values(GUIDES).flatMap((g) => (g ? [g.cue] : [])),
])];

/** Dateiname ohne Endung, nur Zeichen, die Android in Ressourcen erlaubt. */
export const fileOf = (piece: string) => piece.toLowerCase()
  .replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss').replaceAll('’', '')
  .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
