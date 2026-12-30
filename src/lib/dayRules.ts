import type { DayChange, DaySets, Equipment, Exercise, Joint, LoggedSet, MuscleGroup, Plan, PlanDay, PlanExercise } from '../db/types';
import { EQUIPMENT, JOINT, MINI_NAME, MUSCLE } from './labels';
import { findTerms, PAIN, type Term } from './noteTerms';
import { COMPOUND } from './planRules';
import { substitute, swapTargets } from './suggestions';
import { minutesFor, setsOf } from './workout';

/** Was ein Begriff für das heutige Training heißt. */
export type DayMeaning = 'pain' | 'avoid' | 'only' | 'other';
export interface DayReading {
  term: Term;
  meaning: DayMeaning;
  /** Muskelkater statt Schmerz: Dann wird der Muskel geschont, nicht das Gelenk. */
  sore: boolean;
}

export interface DayRequest {
  readings: DayReading[];
  /** Verfügbare Zeit ab jetzt. */
  minutes: number | null;
  tired: boolean;
}

const HAS = (pattern: string) => new RegExp(`(?<!\\p{L})(?:${pattern})(?!\\p{L})`, 'u');
const CLAUSES = /[,.;!?\n]|(?<!\p{L})(?:und|aber|sondern)(?!\p{L})/u;
const SORE = /muskelkater/u;
const NO_SORE = /(?<!\p{L})(?:kein\p{L}*|ohne|nicht) (?:\p{L}+ )?muskelkater/u;
const NEGATED = HAS('nicht|kein\\p{L}*|ohne|nie');
/** Nur Sätze, die ganz sicher Entwarnung geben. Alles andere mit Verneinung wird nachgefragt. */
const PAIN_GONE = /(?:tut|tun) nicht(?: mehr)? weh$|(?:schmerzt|schmerzen|zwickt|zwicken) nicht(?: mehr)?$|(?<!nicht (?:\p{L}+ )?)(?<!\p{L})schmerzfrei$/u;
const LEAVE_OUT = HAS('kein\\p{L}*|ohne|auslassen|weglassen|überspringen');
const UNAVAILABLE = HAS('besetzt|belegt|kaputt|defekt|gesperrt|fehlt|fehlen|weg|nicht|kein\\p{L}*|ohne|auslassen|weglassen|überspringen');
const ONLY = HAS('nur|bloß|lediglich');
const FILLER = /(?<!\p{L})(?:der|die|das|den|dem|mein\p{L}*|linke\p{L}*|rechte\p{L}*|beide\p{L}*|in|im|am|auch|heute)(?!\p{L})/gu;

/**
 * Der Satzteil zum Begriff. In „Schulter und Knie tun weh“ steht „Schulter“ allein, dann zählt der nächste Teil mit, am Ende
 * einer Aufzählung der vorige.
 */
function contextOf(note: string, term: Term): string {
  const word = term.word.toLowerCase();
  const parts = note.toLowerCase().split(CLAUSES).map((p) => p.trim()).filter(Boolean);
  const whole = new RegExp(`(?<!\\p{L})${word.replace(/[^\p{L}\d]/gu, '\\$&')}(?!\\p{L})`, 'u');
  const bare = (p: string) => p.replace(FILLER, '').trim().split(/\s+/).length <= 1;
  const hits = parts.flatMap((p, i) => (whole.test(p) ? [i] : []));
  return hits.map((hit) => {
    if (!bare(parts[hit])) return parts[hit];
    let next = hit;
    while (next < parts.length && bare(parts[next])) next++;
    if (next >= parts.length) for (next = hit; next > 0 && bare(parts[next]);) next--;
    return next === hit ? parts[hit] : `${parts[hit]} ${parts[next]}`;
  }).join(', ');
}

export function dayMeaningsFor(term: Term): DayMeaning[] {
  if (term.equipment.length > 0) return ['avoid', 'only', 'other'];
  // Ein Gelenk kann man nicht auslassen, nur schonen.
  return term.joints.length > 0 && term.muscles.length === 0 ? ['pain', 'other'] : ['pain', 'avoid', 'other'];
}

const isSore = (note: string, term: Term) => {
  const context = contextOf(note, term);
  return dayMeaningsFor(term).includes('pain') && SORE.test(context) && !NO_SORE.test(context);
};
const hurts = (note: string, term: Term) => dayMeaningsFor(term).includes('pain') && PAIN.test(contextOf(note, term));

/** Eindeutige Fälle. `null`: Die Person muss entscheiden. */
function clearMeaning(note: string, term: Term): DayMeaning | null {
  const context = contextOf(note, term);
  const options = dayMeaningsFor(term);
  if (options.includes('pain')) {
    if (PAIN_GONE.test(context) || NO_SORE.test(context)) return 'other';
    if (isSore(note, term)) return 'pain';
    // Eine kaputte Beinpresse tut nicht weh.
    const broken = term.exerciseIds.length > 0 && /kaputt/u.test(context);
    if (PAIN.test(context) && !broken) return NEGATED.test(context) ? null : 'pain';
  }
  if (options.includes('only') && ONLY.test(context)) return 'only';
  if (!options.includes('avoid')) return null;
  // „Schulter geht heute nicht“ heißt eher, dass sie stört, als dass der Muskel Pause haben soll.
  const bodyPart = term.muscles.length > 0 || term.joints.length > 0;
  return (bodyPart ? LEAVE_OUT : UNAVAILABLE).test(context) ? 'avoid' : null;
}

/** Vorauswahl für Unklares. Wer eine Stelle nennt, die stören kann, meint meistens das. */
const likelyMeaning = (note: string, term: Term): DayMeaning => (hurts(note, term) || term.joints.length > 0 ? 'pain' : 'other');

const OTHER_PARTS = /(?<!\p{L})(nacken|genick|hals|kopf|fuß|füße|zehe?n?|finger|daumen|hand|hände|unterarme?|rippen?|schienbeine?)\p{L}*/gu;
/** Schmerzende Stellen, zu denen die App keine Übungen zuordnen kann. Leerer Text: Schmerz ohne erkennbare Stelle. */
export function unknownPain(note: string, readings: DayReading[]): string[] {
  const parts = [...note.matchAll(new RegExp(OTHER_PARTS.source, 'giu'))].map((m) => m[0]);
  if (parts.length > 0) return parts;
  return PAIN.test(note.toLowerCase()) && !readings.some((r) => dayMeaningsFor(r.term).includes('pain')) && !/kaputt/iu.test(note) ? [''] : [];
}

export const readClearly = (note: string, exercises: Exercise[]) =>
  findTerms(note, exercises).map((term) => ({ term, meaning: clearMeaning(note, term), sore: isSore(note, term) }));

/** Wie `readClearly`, mit einer Vorauswahl für Unklares. Die Person prüft sie danach. */
export const readDayNote = (note: string, exercises: Exercise[]): DayReading[] =>
  readClearly(note, exercises).map(({ term, meaning, sore }) => ({ term, meaning: meaning ?? likelyMeaning(note, term), sore }));

const NUMBERS: Record<string, number> = {
  zehn: 10, fünfzehn: 15, zwanzig: 20, fünfundzwanzig: 25, dreißig: 30, fünfunddreißig: 35, vierzig: 40, fünfundvierzig: 45, fünfzig: 50, sechzig: 60,
};

/** Liest eine Zeitangabe wie „35 Min“, „halbe Stunde“ oder „1,5 h“. Ohne Zahl gelten 30 Minuten als „wenig Zeit“. */
export function findMinutes(note: string): number | null {
  // „Seit 20 Minuten Knieschmerzen“ ist keine Trainingszeit.
  const text = note.toLowerCase().replace(/(?<!\p{L})(?:seit|vor|nach)\s+(?:\p{L}+\.?\s+)?\d+\s*\p{L}+/gu, ' ');
  const both = /(\d)\s*(?:h|std|stunden?)\.?\s*(?:und\s*)?(\d{1,2})(?:\s*min\p{L}*)?(?!\p{L}|\d)/u.exec(text);
  if (both) return Number(both[1]) * 60 + Number(both[2]);
  const minutes = /(\d{1,3})\s*(?:min(?:uten?)?(?!\p{L})|')/u.exec(text);
  if (minutes) return Number(minutes[1]) || null;
  const word = new RegExp(`(?<!\\p{L})(${Object.keys(NUMBERS).join('|')})\\s+min`, 'u').exec(text);
  if (word) return NUMBERS[word[1]];
  if (/dreiviertel ?stunde/u.test(text)) return 45;
  if (/viertel ?stunde/u.test(text)) return 15;
  if (/halben? stunde/u.test(text)) return 30;
  if (/anderthalb stunden|eineinhalb stunden/u.test(text)) return 90;
  const hours = /(\d(?:[,.]\d)?)\s*(?:h|std|stunden?)(?!\p{L})/u.exec(text);
  if (hours) return Math.round(Number(hours[1].replace(',', '.')) * 60) || null;
  if (HAS('(?:eine|ner|einer) stunde').test(text)) return 60;
  return HAS('(?:wenig|kaum|keine|nicht viel|knapp\\p{L}*) zeit|in eile|muss (?:schnell|bald) (?:weg|los|gehen)').test(text) ? 30 : null;
}

const says = (note: string, pattern: string) =>
  new RegExp(`(?<!(?<!\\p{L})(?:nicht|kein\\p{L}*|ohne) (?:\\p{L}+ )?)(?<!\\p{L})(?:${pattern})(?!\\p{L})`, 'u').test(note.toLowerCase());
export const soundsTired = (note: string) =>
  says(note, 'müde|erschöpft|schlapp|nicht fit|kaum geschlafen|(?:schlecht|wenig|nicht gut) geschlafen|keine (?:energie|kraft)|ausgelaugt');
export const soundsIll = (note: string) => says(note, 'krank|fieber|erkältet|erkältung|grippe');
/** Zeichen, bei denen niemand weitertrainieren sollte. */
export const soundsSerious = (note: string) =>
  says(note, 'brustschmerz\\p{L}*|(?:druck|schmerz\\p{L}*|stechen|enge) (?:in|auf) der brust|brust (?:\\p{L}+ )?(?:schmerzt|sticht|tut weh|tut \\p{L}+ weh)|atemnot|kurzatmig|schwindel\\p{L}*|schwindlig')
  && !SORE.test(note.toLowerCase());

/** Zeilennummern der Übungen im Mini, weit weg von echten Zeilen und von `withLogged`. */
const MINI_ID = -100;
/** Dasselbe für ein gescanntes Training. */
export const SHARED_ID = -1000;

/** Wendet die Anpassungen eines Tages der Reihe nach an. Der Plan selbst bleibt unverändert. */
export function applyDayChanges(day: PlanDay, changes: DayChange[], exercises: Exercise[]): PlanDay {
  return changes.reduce((current, c) => applyChange(current, c, exercises), day);
}

function applyChange(day: PlanDay, c: DayChange, exercises: Exercise[]): PlanDay {
  if (c.type === 'spare') return day;
  if (c.type === 'setup') return applyDayChanges({ ...day, place: c.setup.place ?? day.place }, c.changes, exercises);
  if (c.type === 'mini') {
    return {
      ...day, name: MINI_NAME, place: 'none', cardio: null,
      exercises: c.items.flatMap(({ exerciseId, targets }, i) => {
        const exercise = exercises.find((e) => e.id === exerciseId);
        return exercise ? [{ id: MINI_ID - i, dayIndex: day.dayIndex, orderIndex: i, weightSetOn: null, eased: 'mini' as const, exercise, ...targets }] : [];
      }),
    };
  }
  if (c.type === 'shared') {
    return {
      ...day, name: c.name, place: c.place, cardio: null,
      exercises: c.items.flatMap(({ exerciseId, targets, weightSetOn, eased }, i) => {
        const exercise = exercises.find((e) => e.id === exerciseId);
        return exercise && targets.targetSets > 0 ? [{ id: SHARED_ID - i, dayIndex: day.dayIndex, orderIndex: i, weightSetOn, eased, exercise, ...targets }] : [];
      }),
    };
  }
  const items = day.exercises;
  return {
    ...day,
    exercises: items.flatMap((item) => {
      if (c.type === 'swap_exercise') {
        const to = exercises.find((e) => e.id === c.toExerciseId);
        // Wurde die Übung inzwischen im Plan geändert, gilt der Tausch nicht mehr.
        if (item.id !== c.itemId || item.exercise.id !== c.fromExerciseId || !to || items.some((i) => i.id !== item.id && i.exercise.id === to.id)) return [item];
        // Bleibt die Übung gleich, ändern sich nur ihre Zielwerte.
        const same = item.exercise.id === to.id;
        return [{
          ...item, ...c.targets, weightSetOn: same && item.targetWeightKg === c.targets.targetWeightKg ? item.weightSetOn : null, eased: c.eased,
          chosen: c.chosen ?? (same ? item.chosen : undefined), exercise: to,
        }];
      }
      const target = c.sets.find((x) => x.itemId === item.id && x.exerciseIds.includes(item.exercise.id));
      if (!target || target.targetSets >= item.targetSets) return [item];
      return target.targetSets === 0 ? [] : [{ ...item, targetSets: target.targetSets }];
    }),
  };
}

const minutesLeft = (items: PlanExercise[], logged: (i: PlanExercise) => number) =>
  items.reduce((sum, i) => sum + minutesFor(i.exercise, Math.max(0, i.targetSets - logged(i))), 0);

/** Kürzt auf die verfügbare Zeit: erst Sätze der Zusatzübungen, dann diese selbst, zuletzt die Grundübungen. */
function shorten(day: PlanDay, sets: LoggedSet[], minutes: number, idsOf: (i: PlanExercise) => string[]): DaySets[] {
  const logged = (i: PlanExercise) => setsOf(sets, i.exercise.id).length;
  const planned = new Map(day.exercises.map((i) => [i.id, i.targetSets]));
  const left = () => day.exercises.reduce((sum, i) =>
    sum + minutesFor(i.exercise, Math.max(0, planned.get(i.id)! - logged(i))), 0);
  const fromBack = [...day.exercises].reverse();
  const extra = fromBack.filter((i) => !COMPOUND.has(i.exercise.id));
  const main = fromBack.filter((i) => COMPOUND.has(i.exercise.id));
  const first = day.exercises.find((i) => logged(i) < i.targetSets);
  for (const [items, target] of [[extra, 2], [extra, 0], [main, 2], [main, 0]] as const) {
    for (const i of items) {
      if (left() <= minutes + 2) break;
      if (target === 0 && i === first) continue; // etwas bleibt immer
      planned.set(i.id, Math.min(planned.get(i.id)!, Math.max(target, logged(i))));
    }
  }
  return day.exercises.filter((i) => planned.get(i.id) !== i.targetSets).map((i) => ({ itemId: i.id, exerciseIds: idsOf(i), targetSets: planned.get(i.id)! }));
}

/** Eine Vorschlagskarte: was sich heute ändert und warum. */
export interface DayProposal {
  /** Bleibt gleich, wenn die Vorschläge nach einer Entscheidung neu berechnet werden. */
  key: string;
  title: string;
  lines: string[];
  reason: string;
  change: DayChange;
}

/**
 * Vorschläge für heute. `day` ist der Trainingstag samt früherer Anpassungen, `sets` die heute schon gemachten Sätze.
 * Begonnene Übungen werden nicht getauscht, sondern nach den gemachten Sätzen beendet. `settled` sind die Schlüssel
 * schon entschiedener Vorschläge, `spared` weitere Beschwerden, die nur bei der Suche nach Ersatz zählen.
 */
export function proposeDay(
  plan: Plan, day: PlanDay, sets: LoggedSet[], exercises: Exercise[], request: DayRequest, lastKg: Record<string, number>, settled: string[] = [],
  spared: Joint[] = [],
): DayProposal[] {
  const terms = (m: DayMeaning) => request.readings.filter((r) => r.meaning === m).map((r) => r.term);
  const joints: Joint[] = [];
  const muscles: MuscleGroup[] = [];
  const injured: MuscleGroup[] = [];
  for (const { term: t, sore } of request.readings.filter((r) => r.meaning === 'pain')) {
    // „Rücken“ und „Schulter“ sind Muskel und Gelenk. Bei Muskelkater ist der Muskel gemeint.
    if (t.muscles.length > 0 && (sore || t.joints.length === 0)) (sore ? muscles : injured).push(...t.muscles);
    else joints.push(...t.joints);
  }
  const painful = new Set(terms('pain').flatMap((t) => t.exerciseIds));
  const skipped = terms('avoid');
  const only: Equipment[] = terms('only').flatMap((t) => t.equipment);

  /** `skip`: Ein Ersatz würde denselben Muskel treffen, der heute Pause hat. */
  const problem = (e: Exercise): { why: string; skip?: true } | null => {
    if (muscles.includes(e.muscleGroup) || injured.includes(e.muscleGroup)) return { why: `Trainiert den Muskel, den du heute schonen willst (${MUSCLE[e.muscleGroup]}).`, skip: true };
    if (skipped.some((t) => t.muscles.includes(e.muscleGroup))) return { why: `Das wolltest du heute auslassen (${MUSCLE[e.muscleGroup]}).`, skip: true };
    const helper = e.secondaryMuscles.find((m) => injured.includes(m));
    if (helper) return { why: `Belastet auch den Muskel, der dir wehtut (${MUSCLE[helper]}).` };
    const joint = e.jointStress.find((j) => joints.includes(j));
    if (joint) return { why: `Belastet die Stelle, die du genannt hast (${JOINT[joint]}).` };
    if (painful.has(e.id)) return { why: 'Diese Übung tut dir heute weh.' };
    if (skipped.some((t) => t.exerciseIds.includes(e.id))) return { why: 'Diese Übung geht heute nicht.' };
    if (skipped.some((t) => t.equipment.includes(e.equipment)) || (only.length > 0 && !only.includes(e.equipment) && e.equipment !== 'bodyweight')) {
      return { why: `Dafür fehlt dir heute das Gerät (${EQUIPMENT[e.equipment]}).` };
    }
    return null;
  };

  const proposals: DayProposal[] = [];
  let current = day;
  const propose = (p: DayProposal) => {
    proposals.push(p);
    current = applyDayChanges(current, [p.change], exercises);
  };

  const usable = exercises.filter((e) => !problem(e) && !e.jointStress.some((j) => spared.includes(j)));
  for (const item of day.exercises) {
    const { exercise } = item;
    const found = problem(exercise);
    const done = setsOf(sets, exercise.id).length;
    const key = `exercise-${item.id}`;
    if (!found || done >= item.targetSets || settled.includes(key)) continue;
    const { why, skip } = found;
    const asPlanned = { ...plan, days: plan.days.map((d) => (d.dayIndex === day.dayIndex ? current : d)) };
    const to = done === 0 && !skip ? substitute(asPlanned, usable, exercise, joints, day.dayIndex, lastKg) : null;
    propose(to ? {
      key, title: exercise.name, lines: [`Heute ${to.name}`], reason: why,
      change: { type: 'swap_exercise', itemId: item.id, fromExerciseId: exercise.id, toExerciseId: to.id, targets: swapTargets(item, to, lastKg) },
    } : {
      key, title: exercise.name, lines: [done === 0 ? 'Heute auslassen' : `Nach ${done} ${done === 1 ? 'Satz' : 'Sätzen'} beenden`],
      reason: done === 0 && !skip ? `${why} Einen passenden Ersatz gibt es nicht.` : why,
      change: { type: 'shorten_workout', sets: [{ itemId: item.id, exerciseIds: [exercise.id], targetSets: done }] },
    });
  }

  const logged = (i: PlanExercise) => setsOf(sets, i.exercise.id).length;
  // Die Kürzung gilt, ob der Tausch davor angenommen wird oder nicht.
  const idsOf = (i: PlanExercise) => [...new Set([day.exercises.find((d) => d.id === i.id)!.exercise.id, i.exercise.id])];
  const describe = (list: DaySets[]) => list.map(({ itemId, targetSets }) => {
    const { exercise, targetSets: before } = current.exercises.find((i) => i.id === itemId)!;
    return targetSets === 0 ? `${exercise.name}: heute auslassen` : `${exercise.name}: ${targetSets} statt ${before} Sätze`;
  });
  if (request.tired && !settled.includes('tired')) {
    const list = current.exercises.filter((i) => i.targetSets >= 3 && logged(i) < i.targetSets).map((i) => ({ itemId: i.id, exerciseIds: idsOf(i), targetSets: i.targetSets - 1 }));
    if (list.length > 0) {
      propose({ key: 'tired', title: 'Ein Satz weniger', lines: describe(list), reason: 'Du fühlst dich nicht fit. So bleibt der Reiz, und du erholst dich schneller.',
        change: { type: 'shorten_workout', sets: list } });
    }
  }
  if (request.minutes !== null && !settled.includes('time') && minutesLeft(current.exercises, logged) > request.minutes + 2) {
    const list = shorten(current, sets, request.minutes, idsOf);
    if (list.length > 0) {
      const before = Math.round(minutesLeft(current.exercises, logged));
      const lines = describe(list);
      const after = Math.round(minutesLeft(applyDayChanges(current, [{ type: 'shorten_workout', sets: list }], exercises).exercises, logged));
      propose({ key: 'time', title: `Kürzer: ca. ${after} statt ${before} Minuten`, lines,
        reason: `Du hast ${request.minutes} Minuten. Die Grundübungen bleiben so weit wie möglich.`, change: { type: 'shorten_workout', sets: list } });
    }
  }
  return proposals;
}

const TERM_MEANS: Record<DayMeaning, string> = { pain: 'tut weh', avoid: 'geht heute nicht', only: 'nur das', other: '' };

/** Was die App verstanden hat, zum Gegenlesen über den Vorschlägen. */
export const describeRequest = ({ readings, minutes, tired }: DayRequest): string => [
  ...readings.filter((r) => r.meaning !== 'other').map((r) => `${r.term.word} (${r.sore && r.meaning === 'pain' ? 'Muskelkater' : TERM_MEANS[r.meaning]})`),
  ...(tired ? ['nicht fit'] : []),
  ...(minutes !== null ? [`${minutes} Minuten`] : []),
].join(', ');
