import type { Activity, CardioPlace, Equipment, Exercise, Experience, Goal, Joint, KnownWeight, MuscleGroup, NewPlan, Place, Targets } from '../db/types';
import { GUIDES } from '../content/exercises';
import { ACTIVITY } from './labels';
import { oneStepEach, usualReps } from './ladders';

export type StrengthDays = 1 | 2 | 3 | 4 | 5 | 6;
export type Minutes = 30 | 45 | 60 | 75;

/** Was an einem Wochentag ansteht. */
export type DayChoice = { kind: 'strength'; place: Place } | { kind: 'cardio'; place: CardioPlace; activity: Activity };
/** Montag bis Sonntag, `null` ist ein Ruhetag. */
export type Week = (DayChoice | null)[];
export const EMPTY_WEEK: Week = Array.from({ length: 7 }, () => null);
export const MAX_STRENGTH_DAYS = 6;
export const countDays = (week: Week, kind: DayChoice['kind']) => week.filter((d) => d?.kind === kind).length;

export interface Interview {
  goal: Goal;
  experience: Experience;
  week: Week;
  /** Dauer eines Krafttrainings. */
  minutes: Minutes;
  cardioMinutes: number;
  joints: Joint[];
}

export type InterviewStep = 'week' | 'goal' | 'experience' | 'minutes' | 'cardioMinutes' | 'joints' | 'note';

/** Nur Fragen, die zur gewählten Woche passen und die das Profil nicht schon beantwortet. */
export function stepsFor(week: Week, known: { goal: Goal | null; experience: Experience | null }): InterviewStep[] {
  const cardio: InterviewStep[] = countDays(week, 'cardio') > 0 ? ['cardioMinutes'] : [];
  if (cardio.length > 0 && countDays(week, 'strength') === 0) return ['week', ...cardio];
  const person: InterviewStep[] = [...(known.goal ? [] : ['goal' as const]), ...(known.experience ? [] : ['experience' as const])];
  return ['week', ...person, 'minutes', ...cardio, 'joints', 'note'];
}

/** Was aus dem Freitext folgt. */
export interface Wishes {
  focus: MuscleGroup[];
  joints: Joint[];
  avoid: string[]; // Übungs-IDs
  prefer: Equipment[];
  exercises: string[]; // gewünschte Übungs-IDs
}
export const NO_WISHES: Wishes = { focus: [], joints: [], avoid: [], prefer: [], exercises: [] };

export interface DayFrame {
  name: string;
  /** Je Platz eine Muskelgruppe, wichtigste zuerst. */
  slots: MuscleGroup[];
  weekday: number;
  place: Place;
  /** Übungen, die am Ort dieses Tages möglich sind. */
  pool: Exercise[];
}
export interface PlanFrame {
  name: string;
  days: DayFrame[];
  /** Muskelgruppen, für die mit diesen Angaben keine Übung übrig bleibt. */
  missing: MuscleGroup[];
}

const FULL_A: MuscleGroup[] = ['quads', 'chest', 'back', 'hamstrings', 'shoulders', 'core', 'biceps', 'triceps', 'glutes', 'calves'];
const FULL_B: MuscleGroup[] = ['hamstrings', 'back', 'shoulders', 'quads', 'chest', 'core', 'triceps', 'biceps', 'glutes', 'calves'];
const FULL_C: MuscleGroup[] = ['glutes', 'chest', 'back', 'quads', 'shoulders', 'core', 'calves', 'biceps', 'triceps', 'hamstrings'];
const UPPER_A: MuscleGroup[] = ['chest', 'back', 'shoulders', 'back', 'chest', 'biceps', 'triceps', 'core'];
const UPPER_B: MuscleGroup[] = ['back', 'chest', 'shoulders', 'back', 'triceps', 'biceps', 'shoulders', 'core'];
const LOWER_A: MuscleGroup[] = ['quads', 'hamstrings', 'glutes', 'quads', 'calves', 'core', 'hamstrings', 'core'];
const LOWER_B: MuscleGroup[] = ['hamstrings', 'quads', 'glutes', 'calves', 'core', 'quads', 'hamstrings', 'core'];
const PUSH: MuscleGroup[] = ['chest', 'shoulders', 'chest', 'triceps', 'shoulders', 'triceps', 'core', 'chest'];
const PULL: MuscleGroup[] = ['back', 'back', 'biceps', 'core', 'back', 'biceps', 'core', 'back'];

interface Split {
  name: string;
  days: [string, MuscleGroup[]][];
}
const SPLITS: Record<StrengthDays, Split> = {
  1: { name: 'Ganzkörper', days: [['Ganzkörper', FULL_A]] },
  2: { name: 'Ganzkörper', days: [['Ganzkörper A', FULL_A], ['Ganzkörper B', FULL_B]] },
  3: { name: 'Ganzkörper', days: [['Ganzkörper A', FULL_A], ['Ganzkörper B', FULL_B], ['Ganzkörper C', FULL_C]] },
  4: {
    name: 'Ober- und Unterkörper',
    days: [['Oberkörper A', UPPER_A], ['Unterkörper A', LOWER_A], ['Oberkörper B', UPPER_B], ['Unterkörper B', LOWER_B]],
  },
  5: {
    name: 'Fünfer-Split',
    days: [['Oberkörper', UPPER_A], ['Unterkörper', LOWER_A], ['Brust, Schultern, Trizeps', PUSH], ['Rücken und Bizeps', PULL], ['Beine', LOWER_B]],
  },
  6: {
    name: 'Sechser-Split',
    days: [
      ['Brust, Schultern, Trizeps A', PUSH], ['Rücken und Bizeps A', PULL], ['Beine A', LOWER_A],
      ['Brust, Schultern, Trizeps B', PUSH], ['Rücken und Bizeps B', PULL], ['Beine B', LOWER_B],
    ],
  },
};

const SLOTS: Record<Minutes, number> = { 30: 4, 45: 5, 60: 7, 75: 8 };

// Technisch anspruchsvoll. Einsteiger bekommen sie nur, wenn sonst nichts passt.
const DEMANDING = new Set(['deadlift', 'squat', 'barbell_row', 'overhead_press', 'romanian_deadlift', 'pull_up', 'pike_push_up']);
// Notlösungen ohne Geräte. Im Studio kommen sie nur, wenn sonst nichts passt.
const MAKESHIFT = new Set([
  'push_up', 'narrow_push_up', 'pike_push_up', 'bw_squat', 'leg_curl_slide', 'glute_bridge', 'superman', 'calf_raise_bw', 'crunch',
  'wall_push_up', 'table_push_up', 'knee_push_up', 'sit_to_stand_arms', 'sit_to_stand', 'reverse_lunge', 'hip_hinge', 'single_leg_bridge',
  'prone_arm_raise', 'bird_dog', 'dead_bug_easy', 'dead_bug', 'knee_plank', 'plank',
]);
// Üben nur die Bewegung, ohne nennenswerte Last. Wer Erfahrung hat, bekommt sie nur, wenn sonst nichts passt.
const BASICS = new Set(['hip_hinge', 'prone_arm_raise', 'bird_dog']);
// Brauchen mehr als ein Paar Kurzhanteln.
const NOT_AT_HOME = new Set(['pull_up', 'incline_db_press']);

// Mehrgelenkübungen, je Muskelgruppe die bewährteste zuerst.
export const COMPOUND = new Set([
  'bench_press', 'db_bench_press', 'incline_db_press', 'chest_press_machine', 'lat_pulldown', 'seated_row', 'row_machine', 'db_row',
  'barbell_row', 'overhead_press', 'db_shoulder_press', 'shoulder_press_machine', 'squat', 'goblet_squat', 'leg_press', 'lunge',
  'deadlift', 'romanian_deadlift', 'db_rdl', 'hip_thrust',
]);
const RANK = [...COMPOUND];
const rank = (e: Exercise) => (COMPOUND.has(e.id) ? RANK.indexOf(e.id) : RANK.length);

/** Ort eines Krafttags, soweit bekannt. */
export const strengthPlace = (day?: { place: Place | CardioPlace | null }): Place | null =>
  (day?.place === 'gym' || day?.place === 'dumbbells' || day?.place === 'none' ? day.place : null);

/** Geht die Übung mit dem, was es dort gibt? */
export const fitsPlace = (e: Exercise, place: Place) => place === 'gym'
  || (!NOT_AT_HOME.has(e.id) && (e.equipment === 'bodyweight' || (place === 'dumbbells' && e.equipment === 'dumbbell')));

/**
 * Übungen, die zu Ort, Beschwerden, Wünschen und Erfahrung passen, Grundübungen zuerst. Mit `easyStart` beginnen Leitern
 * unten, und ohne Studio kommen erklärte Übungen vor unerklärten.
 */
export function exercisePool(
  exercises: Exercise[], interview: Pick<Interview, 'joints' | 'experience'> & { place: Place }, wishes: Wishes,
  easyStart = interview.experience === 'beginner',
): Exercise[] {
  const joints = new Set([...interview.joints, ...wishes.joints]);
  const possible = exercises.filter((e) => !e.jointStress.some((j) => joints.has(j)) && !wishes.avoid.includes(e.id) && fitsPlace(e, interview.place));
  const fits = oneStepEach(possible, easyStart, wishes.exercises);
  const lastResort = (e: Exercise) =>
    !wishes.exercises.includes(e.id)
    && ((interview.experience === 'beginner' && DEMANDING.has(e.id)) || (interview.place === 'gym' && MAKESHIFT.has(e.id))
      || (!easyStart && BASICS.has(e.id)) || (easyStart && interview.place !== 'gym' && !GUIDES[e.id]));
  return fits.filter((e) => !lastResort(e) || !fits.some((o) => o.muscleGroup === e.muscleGroup && !lastResort(o)))
    .sort((a, b) => rank(a) - rank(b));
}

/** Verteilt die Muskelgruppen auf die Krafttage der Woche. Schwerpunkte rücken an jedem Tag, an dem sie vorkommen, nach vorn. */
function planFrame(exercises: Exercise[], interview: Interview, wishes: Wishes): PlanFrame {
  const strength = interview.week.flatMap((choice, weekday) => (choice?.kind === 'strength'
    ? [{ weekday, place: choice.place, pool: exercisePool(exercises, { ...interview, place: choice.place }, wishes) }] : []));
  const count = strength.length;
  const cardio = countDays(interview.week, 'cardio');
  if (count === 0) return { name: `${cardio}× Ausdauer pro Woche`, days: [], missing: [] };
  if (count > MAX_STRENGTH_DAYS) throw new Error(`Höchstens ${MAX_STRENGTH_DAYS} Krafttage pro Woche sind möglich.`);

  const fill = (split: Split): DayFrame[] => split.days.map(([name, muscles], i) => {
    const available = (m: MuscleGroup) => strength[i].pool.filter((e) => e.muscleGroup === m).length;
    const ordered = [...muscles.filter((m) => wishes.focus.includes(m)), ...muscles.filter((m) => !wishes.focus.includes(m))];
    const slots: MuscleGroup[] = [];
    for (const m of ordered) {
      if (slots.length < SLOTS[interview.minutes] && slots.filter((x) => x === m).length < available(m)) slots.push(m);
    }
    return { name, slots, ...strength[i] };
  });
  let split = SPLITS[count as StrengthDays];
  let days = fill(split);
  if (days.some((d) => d.slots.length < 3)) {
    // Beschwerden oder fehlende Geräte lassen einzelne Tage fast leer: lieber jeden Tag der ganze Körper.
    split = {
      name: 'Ganzkörper',
      days: Array.from({ length: count }, (_, i) => [count === 1 ? 'Ganzkörper' : `Ganzkörper ${'ABCDEF'[i]}`, [FULL_A, FULL_B, FULL_C][i % 3]]),
    };
    days = fill(split);
  }

  return {
    name: cardio > 0 ? `${count}× Kraft, ${cardio}× Ausdauer` : `${split.name} ${count}× pro Woche`,
    days: days.filter((d) => d.slots.length > 0),
    missing: [...new Set(split.days.flatMap(([, muscles]) => muscles))].filter((m) => !strength.some((d) => d.pool.some((e) => e.muscleGroup === m))),
  };
}

/** Auswahl für einen Platz. Gewünschte Übungen und Geräte gehen vor, danach Übungen, die an keinem anderen Tag vorkommen. */
function candidates(pool: Exercise[], muscle: MuscleGroup, usedOnOtherDays: string[], wishes: Wishes): Exercise[] {
  const inGroup = pool.filter((e) => e.muscleGroup === muscle);
  const named = inGroup.filter((e) => wishes.exercises.includes(e.id) && !usedOnOtherDays.includes(e.id));
  if (named.length > 0) return named;
  const wanted = inGroup.filter((e) => wishes.prefer.includes(e.equipment));
  const all = wanted.length > 0 ? wanted : inGroup;
  const fresh = all.filter((e) => !usedOnOtherDays.includes(e.id));
  return fresh.length > 0 ? fresh : all;
}

/** Wählt je Platz des Tages die erste passende Übung, die dort noch nicht vorkommt. */
function settleDay(day: DayFrame, usedOnOtherDays: string[], wishes: Wishes): Exercise[] {
  const { pool } = day;
  const chosen: Exercise[] = [];
  day.slots.forEach((muscle) => {
    const free = (list: Exercise[]) => list.filter((e) => !chosen.includes(e));
    const pick = free(candidates(pool, muscle, usedOnOtherDays, wishes))[0] ?? free(pool.filter((e) => e.muscleGroup === muscle))[0];
    if (pick) chosen.push(pick);
  });
  return chosen;
}

/** Kürzt hinten, bis der Tag in die Zeit passt. Drei Übungen bleiben immer. */
export function fitTime(day: Exercise[], minutes: number): Exercise[] {
  const kept = [...day];
  while (kept.length > 3 && kept.reduce((sum, e) => sum + e.avgDurationMin, 0) > minutes + 3) kept.pop();
  return kept;
}

// Bewusst leichte Startwerte in kg. Kurzhanteln je Hand. Fehlende Übungen laufen mit Körpergewicht.
export const START_KG: Record<string, number> = {
  bench_press: 30, db_bench_press: 10, incline_db_press: 8, chest_press_machine: 20, cable_fly: 7.5,
  lat_pulldown: 30, seated_row: 30, row_machine: 25, db_row: 12, barbell_row: 30,
  overhead_press: 20, db_shoulder_press: 8, shoulder_press_machine: 15, lateral_raise: 4, face_pull: 10,
  squat: 40, goblet_squat: 12, leg_press: 60, leg_extension: 25, lunge: 6,
  deadlift: 50, romanian_deadlift: 40, db_rdl: 12, leg_curl: 25, hip_thrust: 40, calf_raise: 40,
  biceps_curl: 7, cable_curl: 12.5, triceps_pushdown: 15, overhead_triceps: 7, crunch_machine: 20, cable_crunch: 20,
};

/** `main`: eine der ersten beiden Übungen des Tages. Nur sie werden bei „Stärker werden“ schwer trainiert. */
export function targetsFor(e: Exercise, interview: Interview, main: boolean, focus: boolean, knownKg: number | undefined): Targets {
  const beginner = interview.experience === 'beginner';
  let [sets, min, max] = [3, 8, 12];
  if (e.equipment === 'bodyweight') [min, max] = usualReps(e);
  else if (!COMPOUND.has(e.id)) [min, max] = [10, 15];
  else if (interview.goal === 'fitness') [min, max] = [10, 15];
  else if (interview.goal === 'strength') [sets, min, max] = main ? (beginner ? [3, 6, 8] : [4, 4, 6]) : [3, 6, 10];
  if (beginner && !COMPOUND.has(e.id)) sets = 2;
  if (focus) sets = Math.min(sets + 1, 4);
  return { targetSets: sets, targetRepsMin: min, targetRepsMax: max, targetWeightKg: knownKg ?? START_KG[e.id] ?? 0 };
}

/** Setzt Kraft- und Ausdauertage zur Woche zusammen. `chosen` sind die Übungen je Krafttag. */
function buildPlan(
  frame: PlanFrame, chosen: Exercise[][], interview: Interview, wishes: Wishes, known: Record<string, KnownWeight>,
): NewPlan {
  const cardio: NewPlan['days'] = interview.week.flatMap((choice, weekday) => (choice?.kind === 'cardio' ? [{
    name: ACTIVITY[choice.activity], weekday, place: choice.place, cardio: { activity: choice.activity, minutes: interview.cardioMinutes }, exercises: [],
  }] : []));
  return {
    name: frame.name,
    days: [...cardio, ...frame.days.map((day, i) => ({
      name: day.name,
      weekday: day.weekday,
      place: day.place,
      exercises: fitTime(chosen[i], interview.minutes).map((e, position) => ({
        exerciseId: e.id, weightSetOn: known[e.id]?.setOn ?? null,
        ...targetsFor(e, interview, position < 2, wishes.focus.includes(e.muscleGroup), known[e.id]?.kg),
      })),
    }))].sort((a, b) => a.weekday! - b.weekday!),
  };
}

export interface Proposal {
  plan: NewPlan;
  missing: MuscleGroup[];
}

/** Erstellt einen Plan aus den Antworten im Interview. */
export function proposePlan(exercises: Exercise[], interview: Interview, wishes: Wishes, known: Record<string, KnownWeight>): Proposal {
  const frame = planFrame(exercises, interview, wishes);
  if (frame.days.length === 0 && countDays(interview.week, 'strength') > 0) throw new Error('Mit diesen Angaben bleibt keine Übung übrig. Gib weniger Beschwerden an.');
  const chosen: Exercise[][] = [];
  for (const day of frame.days) chosen.push(settleDay(day, chosen.flat().map((e) => e.id), wishes));
  return { plan: buildPlan(frame, chosen, interview, wishes, known), missing: frame.missing };
}
