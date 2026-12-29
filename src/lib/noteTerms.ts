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
  { pattern: /(?<!\p{L})(hüft(?!beugen?(?!\p{L}))\p{L}*|leisten?(?!\p{L}))/u, joints: ['hip'] },
  { pattern: /(?<!\p{L})knien?(?!\p{L})|(?<!\p{L})(knie(kehle|schmerz|problem|verletz|beschwer|op|gelenk|scheibe)|meniskus|kreuzband)\p{L}*/u, joints: ['knee'] },
  { pattern: /(?<!\p{L})(sprunggelenk|knöchel|achillessehne)\p{L}*/u, joints: ['ankle'] },
];

const MOVES: { pattern: RegExp; name: RegExp }[] = [
  { pattern: /kreuzheben/u, name: /kreuzheben/i },
  { pattern: /kniebeugen?|squats?/u, name: /kniebeuge|squat/i },
  { pattern: /bankdrücken/u, name: /bankdrücken/i },
  { pattern: /klimmz[uü]ge?n?/u, name: /klimmz/i },
  { pattern: /liegestützen?/u, name: /liegestütz/i },
  { pattern: /hüftbeugen?(?!\p{L})/u, name: /hüftbeuge/i },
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

/** Findet Muskeln, Gelenke, Geräte und Übungen im Freitext. Was damit gemeint ist, entscheidet danach die Person. */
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

/** Eindeutige Schmerzwörter im selben Satzteil. */
export function soundsPainful(note: string, term: Term): boolean {
  if (!meaningsFor(term).includes('pain')) return false;
  // „Bankdrücken“ enthält „rücken“, meint aber nicht den Rücken.
  const word = new RegExp(`(?<!d)${term.word.toLowerCase().replace(/[^\p{L}\d ]/gu, '\\$&')}`, 'u');
  return note.toLowerCase().split(/[,.;!?\n]|(?<!\p{L})(?:und|aber)(?!\p{L})/u).some((part) => word.test(part) && PAIN.test(part));
}

const JOINER = /([,.;!?\n]|(?<!\p{L})(?:und|oder|sowie|aber|sondern)(?!\p{L}))/u;
const FILL = '(?:(?:für|am|an|im|in|mit|auf|den|dem|der|die|das|meine?[nrm]?) )*';
const START = '^(?:(?:bitte|ich|möchte|will|würde|hätte|mag|gerne?|etwas|einfach) )*';
const WANT = START + '(?:noch )?(?:mehr|lieber|am liebsten|gerne?|fokus|schwerpunkt) ' + FILL;
const WANT_END = '(?: (?:bitte|training|trainieren|machen|aufbauen|stärken))*$';
const REFUSE = START + '(?:lieber )?(?:keine?[nmrs]?|ohne) ' + FILL;
const REFUSE_END = '(?: (?:bitte|mehr|machen|trainieren))*$';
/** Ein fehlendes Gerät wird nicht eingeplant. „Ich habe keine Klimmzüge“ dagegen wäre unklar. */
const NO_GEAR = '^(?:(?:ich|leider|zu hause|daheim) )*habe? (?:(?:ich|leider|zu hause|daheim) )*keine?[nmrs]? ';
const REFUSED_AFTER = ' (?:bitte )?(?:nicht|weglassen|auslassen|vermeiden|meiden|streichen|mag ich (?:gar |überhaupt )?nicht)$';
/** Weiter gefasst als PAIN: Hier geht es nur darum, im Zweifel nachzufragen. */
const COMPLAINT = /operation|verspann|arthrose|stich|stech|schonen|schonung|entlast|aufpass|achten|kugelt|eingeschränk|gereizt|taub/u;

const kind = (term: Term) => (term.equipment.length > 0 ? 'gear' : term.exerciseIds.length > 0 ? 'move' : 'body');

/**
 * Eindeutige Wünsche wie „mehr Rücken“ oder „kein Seitheben“, je Begriff in derselben Reihenfolge. Der ganze Satzteil muss
 * einem bekannten Muster folgen oder eine Aufzählung fortsetzen. `undefined`: Die Person muss entscheiden.
 */
export function clearWishes(note: string, terms: Term[]): (Meaning | undefined)[] {
  const pieces = note.toLowerCase().replaceAll(':', ' ').replace(/[^\S\n]+/g, ' ').split(JOINER).map((p) => p.trim());
  const found = terms.map(() => new Set<Meaning | undefined>());
  const words = terms.map((t) => t.word.toLowerCase().replace(/\s+/g, ' ').replace(/[^\p{L}\d ]/gu, '\\$&'));
  const has = (part: string, pattern: string) => new RegExp(pattern, 'u').test(part);
  /** Was sich auf den nächsten Begriff einer Aufzählung überträgt, und welche Begriffe es schon geerbt haben. */
  let carried: { meaning: Meaning; kind: string } | undefined;
  let heirs: number[] = [];
  let joiner = '';
  let painElsewhere = false;

  for (const [i, part] of pieces.entries()) {
    if (i % 2 === 1) { joiner += part; continue; }
    if (!part) continue;
    const list = /^(?:,|und|oder|sowie)+$/.test(joiner);
    const comma = joiner.includes(',');
    joiner = '';
    let next: typeof carried;
    let inherited = false;
    let body = false;
    terms.forEach((term, t) => {
      const word = words[t];
      if (!has(part, `(?<!\\p{L})${word}(?!\\p{L})`)) return;
      if (kind(term) === 'body') body = true;
      let meaning: Meaning | undefined;
      if (has(part, `^${FILL}${word}$`)) {
        // „Kein Kreuzheben, Rücken“ ist mehrdeutig, „mehr Rücken, Waden“ nicht.
        const fits = carried?.meaning === 'more' || (!comma && carried?.kind === kind(term) && part === term.word.toLowerCase());
        if (list && fits) meaning = carried?.meaning;
        inherited = meaning !== undefined;
      } else if (has(part, WANT + word + WANT_END)) meaning = 'more';
      else if (has(part, REFUSE + word + REFUSE_END) || has(part, `^${FILL}${word}${REFUSED_AFTER}`)
        || (kind(term) === 'gear' && has(part, `${NO_GEAR}${word}$`))) meaning = 'avoid';
      // In „mehr Rücken, Brust und Beine weniger“ gehört Brust vielleicht schon zum Ende.
      else if (list && has(part, `^${word}`)) heirs.forEach((h) => found[h].add(undefined));
      found[t].add(meaning);
      if (meaning) next = { meaning, kind: kind(term) };
      if (inherited) heirs.push(t);
    });
    if (!inherited) heirs = [];
    if (!body && (PAIN.test(part) || COMPLAINT.test(part))) painElsewhere = true;
    carried = next;
  }
  return terms.map((term, t) => {
    const [meaning] = found[t];
    if (found[t].size !== 1 || !meaning || !meaningsFor(term).includes(meaning)) return undefined;
    // In „mehr Schulter, die zwickt“ steht der Schmerz im nächsten Satzteil. Eine schmerzende Übung fällt mit „weglassen“ ohnehin weg.
    const affected = kind(term) === 'body' || (kind(term) === 'move' && meaning === 'more');
    return painElsewhere && affected ? undefined : meaning;
  });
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

/** Findet Begriffe im Freitext und deutet, was eindeutig ist. Alles andere steht auf „Egal“, bis die Person es ändert. */
export function readNote(note: string, exercises: Exercise[]): Reading[] {
  const terms = findTerms(note, exercises);
  const clear = clearWishes(note, terms);
  return terms.map((term, i) => ({ term, meaning: soundsPainful(note, term) ? 'pain' : clear[i] ?? 'other' }));
}
