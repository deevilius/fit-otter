import type { CardioPlace, Exercise, Experience, Goal, Joint, KnownWeight, MuscleGroup, NewPlan, Place, Targets } from '../db/types';
import { aboveStep, currentSteps, movementOf, oneStepEach, usualReps } from './ladders';
import { fitKg, tooHeavy } from './progression';
import { minutesFor } from './workout';

export type StrengthDays = 1 | 2 | 3 | 4 | 5;
export type Minutes = 10 | 20 | 30 | 45;

export interface Interview {
  goal: Goal;
  experience: Experience;
  /** Wo meistens trainiert wird. An einzelnen Tagen lässt sich das ändern. */
  place: Place;
  /** Wochenziel, zugleich die Zahl der Trainingstage, die sich abwechseln. */
  days: StrengthDays;
  /** Dauer eines Trainings. */
  minutes: Minutes;
  joints: Joint[];
}

export interface Wishes {
  /** Muskelgruppen, die an jedem Tag nach vorn rücken. */
  focus: MuscleGroup[];
  /** Übungen, die auch ausgewählt werden, wenn sie sonst nur eine Notlösung wären. */
  exercises: string[];
}
export const NO_WISHES: Wishes = { focus: [], exercises: [] };

export interface DayFrame {
  name: string;
  /** Je Platz eine Muskelgruppe, wichtigste zuerst. */
  slots: MuscleGroup[];
  /** Was noch dazukommt, wenn Zeit übrig bleibt. */
  extra: MuscleGroup[];
}
export interface PlanFrame {
  name: string;
  days: DayFrame[];
  /** Übungen, die mit den Angaben möglich sind. */
  pool: Exercise[];
  /** Muskelgruppen, für die mit diesen Angaben keine Übung übrig bleibt. */
  missing: MuscleGroup[];
}

const FULL_ONLY: MuscleGroup[] = ['quads', 'back', 'chest', 'core', 'hamstrings', 'shoulders', 'biceps', 'triceps', 'glutes', 'calves'];
// Schon die ersten drei Plätze von A und B decken zusammen Beine, Hüfte, Drücken, Ziehen und Rumpf ab.
const FULL_A: MuscleGroup[] = ['quads', 'chest', 'core', 'back', 'hamstrings', 'shoulders', 'biceps', 'triceps', 'glutes', 'calves'];
const FULL_B: MuscleGroup[] = ['hamstrings', 'back', 'shoulders', 'quads', 'core', 'chest', 'triceps', 'biceps', 'glutes', 'calves'];
const FULL_C: MuscleGroup[] = ['glutes', 'chest', 'back', 'core', 'quads', 'shoulders', 'calves', 'biceps', 'triceps', 'hamstrings'];
const UPPER_A: MuscleGroup[] = ['chest', 'back', 'shoulders', 'back', 'chest', 'biceps', 'triceps', 'core'];
const UPPER_B: MuscleGroup[] = ['back', 'shoulders', 'back', 'chest', 'triceps', 'biceps', 'shoulders', 'core'];
const LOWER_A: MuscleGroup[] = ['quads', 'hamstrings', 'core', 'glutes', 'calves', 'quads', 'hamstrings', 'core'];
const LOWER_B: MuscleGroup[] = ['hamstrings', 'quads', 'core', 'glutes', 'calves', 'quads', 'hamstrings', 'core'];
const PUSH: MuscleGroup[] = ['chest', 'shoulders', 'chest', 'triceps', 'shoulders', 'triceps', 'core', 'chest'];
const PULL: MuscleGroup[] = ['back', 'back', 'biceps', 'core', 'back', 'biceps', 'core', 'back'];

interface Split {
  name: string;
  days: [string, MuscleGroup[]][];
}
const SPLITS: Record<StrengthDays, Split> = {
  1: { name: 'Ganzkörper', days: [['Ganzkörper', FULL_ONLY]] },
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
};

const SLOTS: Record<Minutes, number> = { 10: 3, 20: 4, 30: 5, 45: 7 };
/** So viele Übungen kommen höchstens dazu, wenn kurze Übungen Zeit übrig lassen. */
const MAX_EXTRA = 3;

/** Gibt es für eine Muskelgruppe keine Übung, übernimmt eine mit derselben Bewegung den Platz. */
const STAND_IN: Partial<Record<MuscleGroup, MuscleGroup>> = { shoulders: 'chest', chest: 'shoulders', hamstrings: 'glutes', glutes: 'hamstrings' };

// Technisch anspruchsvoll. Einsteiger bekommen sie nur auf Wunsch.
const DEMANDING = new Set(['deadlift', 'squat', 'barbell_row', 'overhead_press', 'romanian_deadlift', 'pull_up', 'pike_push_up', 'db_bent_row']);
// Brauchen Erfahrung mit Hanteln, Geräten oder dem eigenen Gewicht. Einsteigern schlägt die App lieber andere vor.
const EXPERIENCED = new Set([
  ...DEMANDING, 'bench_press', 'db_bench_press', 'incline_db_press', 'cable_fly', 'row_machine', 'lateral_raise', 'face_pull', 'hip_thrust',
  'calf_raise', 'cable_crunch', 'lunge', 'leg_curl_slide', 'narrow_push_up', 'leg_raise',
]);
EXPERIENCED.delete('db_bent_row');
export const suitsBeginners = (id: string) => !EXPERIENCED.has(id);
// Notlösungen ohne Geräte. Im Studio kommen sie nur, wenn sonst nichts passt.
const MAKESHIFT = new Set([
  'push_up', 'narrow_push_up', 'pike_push_up', 'bw_squat', 'leg_curl_slide', 'glute_bridge', 'superman', 'calf_raise_bw', 'crunch',
  'wall_push_up', 'table_push_up', 'knee_push_up', 'sit_to_stand_arms', 'sit_to_stand', 'reverse_lunge', 'hip_hinge', 'single_leg_bridge',
  'prone_arm_raise', 'bird_dog', 'dead_bug_easy', 'dead_bug', 'knee_plank', 'plank',
  'wall_sit', 'step_up', 'split_squat', 'donkey_kick', 'reverse_crunch', 'bear_plank',
]);
// Üben nur die Bewegung, ohne nennenswerte Last. Wer Erfahrung hat, bekommt sie nur, wenn sonst nichts passt.
const BASICS = new Set(['hip_hinge', 'prone_arm_raise', 'bird_dog', 'donkey_kick']);
// Kommen nur, wenn sonst nichts passt: Beim Rumpf geht Stabilität vor, die vordere Schulter arbeitet schon beim Drücken.
const SPARE = new Set(['crunch', 'front_raise']);
// Brauchen mehr als ein Paar Kurzhanteln.
const NOT_AT_HOME = new Set(['pull_up', 'incline_db_press']);

// Zusammen an einem Tag ermüden sie den unteren Rücken stark.
const NOT_TOGETHER = [['squat', 'deadlift'], ['db_bent_row', 'db_rdl']];

// Mehrgelenkübungen, je Muskelgruppe die bewährteste zuerst.
export const COMPOUND = new Set([
  'bench_press', 'db_bench_press', 'incline_db_press', 'chest_press_machine', 'lat_pulldown', 'seated_row', 'row_machine', 'db_row',
  'barbell_row', 'overhead_press', 'db_shoulder_press', 'shoulder_press_machine', 'squat', 'goblet_squat', 'leg_press', 'lunge',
  'deadlift', 'romanian_deadlift', 'db_rdl', 'hip_thrust', 'db_floor_press', 'db_bent_row', 'db_glute_bridge',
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
 * unten, und Übungen für Einsteiger kommen vor den anderen. `steps` sind die Stufen, die jemand auf den Leitern schon erreicht hat.
 */
export function exercisePool(
  exercises: Exercise[], interview: Pick<Interview, 'joints' | 'experience'> & { place: Place }, wishes: Wishes,
  easyStart = interview.experience === 'beginner', steps: string[] = [],
): Exercise[] {
  const possible = exercises.filter((e) => !e.jointStress.some((j) => interview.joints.includes(j)) && fitsPlace(e, interview.place)
    && !(interview.experience === 'beginner' && DEMANDING.has(e.id) && !wishes.exercises.includes(e.id))
    && !(easyStart && !wishes.exercises.includes(e.id) && aboveStep(e.id, [...wishes.exercises, ...steps], true)));
  const fits = oneStepEach(possible, easyStart, [...wishes.exercises, ...steps]);
  const lastResort = (e: Exercise) =>
    !wishes.exercises.includes(e.id)
    && ((interview.place === 'gym' && MAKESHIFT.has(e.id))
      || SPARE.has(e.id) || (!easyStart && BASICS.has(e.id)) || (easyStart && !suitsBeginners(e.id)));
  return fits.filter((e) => !lastResort(e) || !fits.some((o) => o.muscleGroup === e.muscleGroup && !lastResort(o)))
    .sort((a, b) => (easyStart ? Number(!suitsBeginners(a.id)) - Number(!suitsBeginners(b.id)) : 0) || rank(a) - rank(b));
}

/** Verteilt die Muskelgruppen auf die Trainingstage. Schwerpunkte rücken an jedem Tag, an dem sie vorkommen, nach vorn. */
function planFrame(exercises: Exercise[], interview: Interview, wishes: Wishes, steps: string[]): PlanFrame {
  // Wer anfängt, bekommt nur Übungen, die ohne Erfahrung gehen.
  const doable = exercisePool(exercises, interview, wishes, undefined, steps);
  const suits = (e: Exercise) => interview.experience !== 'beginner' || suitsBeginners(e.id) || wishes.exercises.includes(e.id);
  const possible = doable.filter(suits);
  // Rückenstrecker ersetzen kein Rudern. Sie kommen nur, wenn sonst nichts geht.
  const noPull = (e: Exercise) => e.muscleGroup === 'back' && (MAKESHIFT.has(e.id) || e.id === 'back_extension');
  const canPull = possible.some((e) => e.muscleGroup === 'back' && !noPull(e));
  const pool = possible.filter((e) => !canPull || !noPull(e) || wishes.exercises.includes(e.id));
  // Fehlt nur die Erfahrung, liegt es nicht an den Angaben. Gäbe es ohne Beschwerden eine Übung, dagegen schon.
  const healthy = new Set(exercisePool(exercises, { ...interview, joints: [] }, wishes, undefined, steps).filter(suits).map((e) => e.muscleGroup));
  const impossible = (m: MuscleGroup) => available(m) === 0 && (healthy.has(m) || !doable.some((e) => e.muscleGroup === m));
  const available = (m: MuscleGroup) => pool.filter((e) => e.muscleGroup === m).length;
  const fill = (split: Split): DayFrame[] => split.days.map(([name, muscles]) => {
    const ordered = [...wishes.focus.flatMap((f) => muscles.filter((m) => m === f)), ...muscles.filter((m) => !wishes.focus.includes(m))];
    const slots: MuscleGroup[] = [];
    for (const wanted of ordered) {
      const m = available(wanted) === 0 ? STAND_IN[wanted] ?? wanted : wanted;
      if (slots.filter((x) => x === m).length < available(m)) slots.push(m);
    }
    const count = SLOTS[interview.minutes];
    return { name, slots: slots.slice(0, count), extra: slots.slice(count, count + MAX_EXTRA) };
  });
  let split = SPLITS[interview.days];
  let days = fill(split);
  if (days.some((d) => d.slots.length < 3)) {
    // Beschwerden oder fehlende Geräte lassen einzelne Tage fast leer: lieber jeden Tag der ganze Körper.
    split = {
      name: 'Ganzkörper',
      days: Array.from({ length: interview.days }, (_, i) => [interview.days === 1 ? 'Ganzkörper' : `Ganzkörper ${'ABCDE'[i]}`, interview.days === 1 ? FULL_ONLY : [FULL_A, FULL_B, FULL_C][i % 3]]),
    };
    days = fill(split);
  }
  return {
    name: split.name, pool,
    days: days.filter((d) => d.slots.length > 0),
    // Was in der gewählten Zeit ohnehin nicht drankäme muss niemand vermissen.
    missing: [...new Set([...wishes.focus, ...split.days.flatMap(([, muscles]) => muscles.slice(0, SLOTS[interview.minutes]))])].filter(impossible),
  };
}

/** Auswahl für einen Platz. Gewünschte Übungen gehen vor, danach Übungen, die an keinem anderen Tag vorkommen. */
function candidates(pool: Exercise[], muscle: MuscleGroup, usedOnOtherDays: string[], wishes: Wishes): Exercise[] {
  const inGroup = pool.filter((e) => e.muscleGroup === muscle);
  const named = inGroup.filter((e) => wishes.exercises.includes(e.id) && !usedOnOtherDays.includes(e.id));
  if (named.length > 0) return named;
  const fresh = inGroup.filter((e) => !usedOnOtherDays.includes(e.id));
  return fresh.length > 0 ? fresh : inGroup;
}

/** Wählt je Platz des Tages die erste passende Übung, die dort noch nicht vorkommt. */
function settleDay(day: DayFrame, pool: Exercise[], usedOnOtherDays: string[], wishes: Wishes): Exercise[] {
  const chosen: Exercise[] = [];
  [...day.slots, ...day.extra].forEach((muscle) => {
    const clashes = (e: Exercise) => NOT_TOGETHER.some((pair) => pair.includes(e.id) && chosen.some((c) => c !== e && pair.includes(c.id)));
    const free = (list: Exercise[]) => list.filter((e) => !chosen.includes(e));
    const all = [...free(candidates(pool, muscle, usedOnOtherDays, wishes)), ...free(pool.filter((e) => e.muscleGroup === muscle))];
    // Lieber eine Übung von einem anderen Tag wiederholen als zwei, die sich nicht vertragen.
    const pick = all.find((e) => !clashes(e)) ?? all[0];
    if (pick) chosen.push(pick);
  });
  return chosen;
}

// Diese Bewegungen soll jede Woche enthalten.
const ESSENTIAL = new Set<ReturnType<typeof movementOf>>(['squat', 'hip', 'push', 'pull', 'core']);
const BIG = new Set<MuscleGroup>(['chest', 'shoulders', 'back', 'quads', 'hamstrings', 'glutes', 'core']);

/** Was in der Woche noch fehlt, rückt hinter die erste Übung, damit es beim Kürzen bleibt. */
function missingFirst(day: Exercise[], planned: Exercise[]): Exercise[] {
  if (planned.length === 0) return day;
  const open = new Set([...ESSENTIAL].filter((m) => ![...planned, day[0]].some((e) => BIG.has(e.muscleGroup) && movementOf(e) === m)));
  const urgent = day.slice(1).filter((e) => BIG.has(e.muscleGroup) && open.delete(movementOf(e)));
  return [day[0], ...urgent, ...day.slice(1).filter((e) => !urgent.includes(e))];
}

type Timed = { exercise: Exercise; targetSets: number };
const duration = (day: Timed[]) => day.reduce((sum, e) => sum + minutesFor(e.exercise, e.targetSets), 0);

/**
 * Kürzt, bis der Tag in die Zeit passt: erst die Übungen nach den ersten beiden auf zwei Sätze, bei kurzen
 * Trainings auch die ersten. Reicht das nicht, fallen Übungen von hinten weg, ab drei Übungen dann weitere Sätze. So bleiben
 * möglichst viele Muskelgruppen dabei.
 */
export function fitTime<T extends Timed>(day: T[], minutes: number): T[] {
  const shorten = (items: T[], least: number, from: number) => {
    const kept = [...items];
    for (let i = kept.length - 1; i >= from; i--) {
      if (duration(kept) > minutes + 2) kept[i] = { ...kept[i], targetSets: Math.min(kept[i].targetSets, least) };
    }
    return kept;
  };
  const first = (count: number) => {
    const kept = shorten(day.slice(0, count), 2, 2);
    return minutes <= 20 ? shorten(kept, 2, 0) : kept;
  };
  let count = day.length;
  while (count > 3 && duration(first(count)) > minutes + 2) count--;
  const kept = first(count);
  return shorten(shorten(kept, 2, 0), 1, 0);
}

/** Die ersten `slots` Übungen, passend zur Zeit. Bleibt welche übrig, kommen erst weitere Übungen dazu, dann dritte Sätze. */
function fillTime<T extends Timed>(day: T[], slots: number, minutes: number): T[] {
  const fits = (items: T[]) => duration(items) <= minutes;
  const planned = fitTime(day.slice(0, slots), minutes);
  const filled = day.slice(planned.length).reduce((kept, e) => {
    const short = { ...e, targetSets: Math.min(e.targetSets, 2) };
    return fits([...kept, short]) ? [...kept, short] : kept;
  }, planned);
  return filled.reduce((kept, e, i) => {
    const more = kept.map((x, j) => (j === i ? { ...e, targetSets: Math.max(e.targetSets, 3) } : x));
    return fits(more) ? more : kept;
  }, filled);
}

// Bewusst leichte Startwerte in kg. Kurzhanteln je Hand. Fehlende Übungen laufen mit Körpergewicht.
export const START_KG: Record<string, number> = {
  bench_press: 30, db_bench_press: 10, incline_db_press: 8, chest_press_machine: 20, cable_fly: 7.5,
  lat_pulldown: 30, seated_row: 30, row_machine: 25, db_row: 12, barbell_row: 30,
  overhead_press: 20, db_shoulder_press: 8, shoulder_press_machine: 15, lateral_raise: 4, face_pull: 10,
  squat: 40, goblet_squat: 12, leg_press: 60, leg_extension: 25, lunge: 6,
  deadlift: 50, romanian_deadlift: 40, db_rdl: 12, leg_curl: 25, hip_thrust: 40, calf_raise: 40,
  biceps_curl: 7, cable_curl: 12.5, triceps_pushdown: 15, overhead_triceps: 7, crunch_machine: 20, cable_crunch: 20,
  db_floor_press: 8, db_bent_row: 8, db_glute_bridge: 12, hammer_curl: 6, front_raise: 3, triceps_kickback: 3, db_calf_raise: 10,
  straight_arm_pulldown: 10, seated_calf_raise: 20, back_extension: 20,
};

/** Bekanntes Gewicht oder leichter Startwert, passend zu den vorhandenen Hanteln. */
export const startKg = (e: Exercise, knownKg: number | undefined): number => fitKg(e, knownKg ?? START_KG[e.id] ?? 0);

/** Übungen, für die es eine Hantel gibt, die nicht viel zu schwer ist. */
export const liftable = (exercises: Exercise[], known: (id: string) => number | undefined): Exercise[] =>
  exercises.filter((e) => !tooHeavy(e, known(e.id) ?? START_KG[e.id] ?? 0));

// Kurzhanteln und Rumänisches Kreuzheben eignen sich schlecht für sehr schwere Sätze.
const heavy = (e: Exercise) => e.equipment !== 'dumbbell' && e.id !== 'romanian_deadlift';

/** `main`: eine der ersten beiden Übungen des Tages. Nur sie werden bei „Stärker werden“ schwer trainiert. */
export function targetsFor(e: Exercise, interview: Interview, main: boolean, focus: boolean, knownKg: number | undefined): Targets {
  const beginner = interview.experience === 'beginner';
  let [sets, min, max] = [3, 8, 12];
  if (e.equipment === 'bodyweight') [min, max] = usualReps(e);
  else if (!COMPOUND.has(e.id)) [min, max] = [10, 15];
  else if (interview.goal === 'fitness') [min, max] = [10, 15];
  else if (interview.goal === 'strength') [sets, min, max] = main && heavy(e) ? (beginner ? [3, 6, 8] : [4, 4, 6]) : [3, 6, 10];
  if (beginner && !COMPOUND.has(e.id)) sets = 2;
  if (focus && !beginner) sets = Math.min(sets + 1, 4);
  return { targetSets: sets, targetRepsMin: min, targetRepsMax: max, targetWeightKg: startKg(e, knownKg) };
}

export interface Proposal {
  plan: NewPlan;
  missing: MuscleGroup[];
  /** Dauer des längsten Trainings, wenn für die gewählte Zeit zu wenige Übungen übrig bleiben. */
  onlyMinutes: number | null;
}

/** Erstellt einen Plan aus den Antworten im Onboarding. `trained` sind trainierte oder selbst gewählte Übungen, die neuesten am Ende. */
export function proposePlan(all: Exercise[], interview: Interview, wishes: Wishes, known: Record<string, KnownWeight>, trained: string[] = []): Proposal {
  const exercises = liftable(all, (id) => known[id]?.kg);
  const frame = planFrame(exercises, interview, wishes, currentSteps(trained));
  if (frame.days.length === 0) throw new Error('Mit diesen Angaben bleibt keine Übung übrig. Gib weniger Beschwerden an.');
  const days: NewPlan['days'] = [];
  for (const day of frame.days) {
    // Nur was wirklich eingeplant ist, gilt an den folgenden Tagen als benutzt.
    const used = days.flatMap((d) => d.exercises.map((e) => e.exerciseId));
    const chosen = missingFirst(settleDay(day, frame.pool, used, wishes), exercises.filter((e) => used.includes(e.id))).map((exercise, position) => ({
      exercise, ...targetsFor(exercise, interview, position < 2, wishes.focus.includes(exercise.muscleGroup), known[exercise.id]?.kg),
    }));
    days.push({
      name: day.name, place: interview.place,
      exercises: fillTime(chosen, day.slots.length, interview.minutes)
        .map(({ exercise: { id }, ...targets }) => ({ exerciseId: id, weightSetOn: known[id]?.setOn ?? null, ...targets })),
    });
  }
  const longest = Math.max(...days.map((d) => d.exercises.reduce((sum, e) => sum + minutesFor(exercises.find((x) => x.id === e.exerciseId)!, e.targetSets), 0)));
  return { plan: { name: frame.name, days }, missing: frame.missing, onlyMinutes: longest < interview.minutes * 0.75 ? Math.round(longest) : null };
}
