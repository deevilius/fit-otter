import type { Equipment, Exercise, Joint, MuscleGroup } from '../db/types';
import type { Wishes } from './planRules';

/** Ein Begriff aus dem Freitext und wofür er steht. */
export interface Term {
  word: string;
  muscles: MuscleGroup[];
  joints: Joint[];
  exerciseIds: string[];
  equipment: Equipment[];
}

export type Meaning = 'more' | 'pain' | 'avoid' | 'other';
export interface Reading {
  term: Term;
  meaning: Meaning;
}

// Wortanfang oder Wortteil, in Kleinschreibung. Ein Begriff kann Muskel und Gelenk zugleich meinen.
const BODY: { pattern: RegExp; muscles?: MuscleGroup[]; joints?: Joint[] }[] = [
  { pattern: /(?<!\p{L})brust\p{L}*/u, muscles: ['chest'] },
  { pattern: /(?<!\p{L})(\p{L}*[^d\P{L}])?rücken\p{L}*|bandscheibe\p{L}*|(?<!\p{L})lws(?!\p{L})|(?<!\p{L})ischias\p{L}*|hexenschuss\p{L}*/u, muscles: ['back'], joints: ['lower_back'] },
  { pattern: /(?<!\p{L})schulter\p{L}*/u, muscles: ['shoulders'], joints: ['shoulder'] },
  { pattern: /(?<!\p{L})bizeps\p{L}*/u, muscles: ['biceps'] },
  { pattern: /(?<!\p{L})trizeps\p{L}*/u, muscles: ['triceps'] },
  { pattern: /(?<!\p{L})(ober)?arme?n?(?!\p{L})/u, muscles: ['biceps', 'triceps'] },
  { pattern: /(?<!\p{L})(beine?n?(?!\p{L})|beinmusk\p{L}*|oberschenkel\p{L}*)/u, muscles: ['quads', 'hamstrings'] },
  { pattern: /(?<!\p{L})(po(?!\p{L})|popo\p{L}*|gesäß\p{L}*|hintern?(?!\p{L})|glute\p{L}*)/u, muscles: ['glutes'] },
  { pattern: /(?<!\p{L})waden?\p{L}*/u, muscles: ['calves'] },
  { pattern: /(?<!\p{L})(bauch\p{L}*|core(?!\p{L})|sixpack|rumpf\p{L}*)/u, muscles: ['core'] },
  { pattern: /(?<!\p{L})ell(en)?bogen\p{L}*/u, joints: ['elbow'] },
  { pattern: /(?<!\p{L})handgelenk\p{L}*/u, joints: ['wrist'] },
  { pattern: /(?<!\p{L})(hüft\p{L}*|leisten?(?!\p{L}))/u, joints: ['hip'] },
  { pattern: /(?<!\p{L})knien?(?!\p{L})|(?<!\p{L})(knie(kehle|schmerz|problem|verletz|beschwer|op|gelenk|scheibe)|meniskus|kreuzband)\p{L}*/u, joints: ['knee'] },
  { pattern: /(?<!\p{L})(sprunggelenk|knöchel|achillessehne)\p{L}*/u, joints: ['ankle'] },
];

const MOVES: { pattern: RegExp; name: RegExp }[] = [
  { pattern: /kreuzheben/u, name: /kreuzheben/i },
  { pattern: /kniebeugen?|squats?/u, name: /kniebeuge|squat/i },
  { pattern: /bankdrücken/u, name: /bankdrücken/i },
  { pattern: /klimmz[uü]ge?n?/u, name: /klimmz/i },
  { pattern: /liegestützen?/u, name: /liegestütz/i },
  { pattern: /ausfallschritten?/u, name: /ausfallschritt/i },
  { pattern: /schulterdrücken/u, name: /schulterdrücken|schulterpresse/i },
  { pattern: /(?<!\p{L})rudern/u, name: /ruder/i },
  { pattern: /beinpresse/u, name: /beinpresse/i },
  { pattern: /(?<!\p{L})latzug/u, name: /latzug/i },
  { pattern: /hip ?thrusts?/u, name: /hip thrust/i },
  { pattern: /crunche?s?|sit-?ups?/u, name: /crunch/i },
  { pattern: /seitheben/u, name: /seitheben/i },
  { pattern: /trizepsdrücken/u, name: /trizepsdrücken/i },
  { pattern: /überkopfdrücken/u, name: /schulterdrücken|schulterpresse/i },
];

const GEAR: { pattern: RegExp; equipment: Equipment[] }[] = [
  { pattern: /langhanteln?/u, equipment: ['barbell'] },
  { pattern: /kurzhanteln?/u, equipment: ['dumbbell'] },
  { pattern: /(?<!\p{L})(freihanteln?|freie[nrs]? gewichten?)/u, equipment: ['barbell', 'dumbbell'] },
  { pattern: /(?<!\p{L})(maschinen?|geräten?)(?!\p{L})/u, equipment: ['machine', 'cable'] },
  { pattern: /(?<!\p{L})(kabelz[uü]ge?n?|kabel)(?!\p{L})/u, equipment: ['cable'] },
  { pattern: /(?<!\p{L})(eigengewicht|körpergewicht)(?!\p{L})/u, equipment: ['bodyweight'] },
];

/** Findet Muskeln, Gelenke, Geräte und Übungen im Freitext. Was damit gemeint ist, entscheidet danach die KI. */
export function findTerms(note: string, exercises: Exercise[]): Term[] {
  let rest = note.toLowerCase();
  const found: { index: number; term: Term }[] = [];
  const take = (pattern: RegExp, term: Partial<Term>) => {
    const match = pattern.exec(rest);
    if (!match) return;
    found.push({
      index: match.index,
      term: { muscles: [], joints: [], exerciseIds: [], equipment: [], ...term, word: note.slice(match.index, match.index + match[0].length) },
    });
    // „Schulterdrücken“ soll nicht zusätzlich als „Schulter“ zählen.
    rest = rest.replaceAll(match[0], ' '.repeat(match[0].length));
  };
  for (const { pattern, name } of MOVES) {
    take(pattern, { exerciseIds: exercises.filter((e) => name.test(e.name)).map((e) => e.id) });
  }
  for (const { pattern, muscles = [], joints = [] } of BODY) take(pattern, { muscles, joints });
  for (const { pattern, equipment } of GEAR) take(pattern, { equipment });
  return found.sort((a, b) => a.index - b.index).map((f) => f.term);
}

/** Was der Begriff überhaupt bedeuten kann: Ein Gelenk will niemand trainieren, ein Gerät tut nicht weh. */
export function meaningsFor(term: Term): Meaning[] {
  if (term.equipment.length > 0) return ['more', 'avoid', 'other'];
  if (term.joints.length > 0 && term.muscles.length === 0) return ['pain', 'other'];
  return ['more', 'pain', 'avoid', 'other'];
}

export const PAIN = /schmerz|(?<!\p{L})weh(?!\p{L})|zwick|zieht|verletz|operi|(?<!\p{L})op(?!\p{L})|empfindlich|problem|beschwerde|entzünd|gerissen|kaputt|vorfall/u;

/** Eindeutige Schmerzwörter im selben Satzteil. Darauf verlässt sich die App nicht nur bei der KI. */
export function soundsPainful(note: string, term: Term): boolean {
  if (!meaningsFor(term).includes('pain')) return false;
  const word = term.word.toLowerCase();
  return note.toLowerCase().split(/[,.;!?\n]|(?<!\p{L})(?:und|aber)(?!\p{L})/u).some((part) => part.includes(word) && PAIN.test(part));
}

/** Der Satzteil, in dem der Begriff steht. Steht er dort fast allein, etwa in einer Aufzählung, der ganze Text. */
export function clauseOf(note: string, term: Term): string {
  const clause = note.split(/[,.;!?\n]|(?<!\p{L})(?:aber|sondern)(?!\p{L})/iu).find((part) => part.includes(term.word))?.trim() ?? '';
  return clause.split(/\s+/).length > term.word.split(/\s+/).length ? clause : note.trim();
}

export function wishesFrom(readings: Reading[], exercises: Exercise[]): Wishes {
  const meant = (meaning: Meaning) => readings.filter((r) => r.meaning === meaning).map((r) => r.term);
  const unique = <T>(values: T[]) => [...new Set(values)];
  const idsOf = (t: Term) => exercises
    .filter((e) => t.exerciseIds.includes(e.id) || t.muscles.includes(e.muscleGroup) || t.equipment.includes(e.equipment)).map((e) => e.id);
  const pain = meant('pain');
  return {
    focus: unique(meant('more').flatMap((t) => t.muscles)),
    joints: unique(pain.flatMap((t) => t.joints)),
    // Ein schmerzender Muskel ohne eigenes Gelenk und eine schmerzende Übung werden ausgelassen.
    avoid: unique([...meant('avoid'), ...pain.filter((t) => t.joints.length === 0)].flatMap(idsOf)),
    prefer: unique(meant('more').flatMap((t) => t.equipment)),
    exercises: unique(meant('more').flatMap((t) => t.exerciseIds)),
  };
}
