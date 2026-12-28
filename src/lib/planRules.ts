import type { Equipment, Exercise, Joint, KnownWeight, MuscleGroup, NewPlan, Targets } from '../db/types';

export type Goal = 'muscle' | 'strength' | 'fitness';
export type Experience = 'beginner' | 'returning' | 'advanced';
export type Place = 'gym' | 'dumbbells' | 'none';
export type DaysPerWeek = 2 | 3 | 4 | 5;
export type Minutes = 30 | 45 | 60 | 75;

export interface Interview {
  goal: Goal;
  experience: Experience;
  daysPerWeek: DaysPerWeek;
  minutes: Minutes;
  place: Place;
  joints: Joint[];
  /** Freitext. Die KI deutet ihn, die Person bestätigt die Deutung. */
  note: string;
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
}
export interface PlanFrame {
  name: string;
  days: DayFrame[];
  /** Muskelgruppen, für die mit diesen Angaben keine Übung übrig bleibt. */
  missing: MuscleGroup[];
  pool: Exercise[];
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
const SPLITS: Record<DaysPerWeek, Split> = {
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

const SLOTS: Record<Minutes, number> = { 30: 4, 45: 5, 60: 7, 75: 8 };

// Technisch anspruchsvoll. Einsteiger bekommen sie nur, wenn sonst nichts passt.
const DEMANDING = new Set(['deadlift', 'squat', 'barbell_row', 'overhead_press', 'romanian_deadlift', 'pull_up', 'pike_push_up']);
// Notlösungen ohne Geräte. Im Studio kommen sie nur, wenn sonst nichts passt.
const MAKESHIFT = new Set([
  'push_up', 'narrow_push_up', 'pike_push_up', 'bw_squat', 'leg_curl_slide', 'glute_bridge', 'superman', 'calf_raise_bw', 'crunch',
]);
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

/** Übungen, die zu Ort, Beschwerden, Wünschen und Erfahrung passen, Grundübungen zuerst. */
export function exercisePool(
  exercises: Exercise[], interview: Pick<Interview, 'place' | 'joints' | 'experience'>, wishes: Wishes,
): Exercise[] {
  const joints = new Set([...interview.joints, ...wishes.joints]);
  const fits = exercises.filter((e) => {
    if (e.jointStress.some((j) => joints.has(j)) || wishes.avoid.includes(e.id)) return false;
    if (interview.place === 'gym') return true;
    if (NOT_AT_HOME.has(e.id)) return false;
    return e.equipment === 'bodyweight' || (interview.place === 'dumbbells' && e.equipment === 'dumbbell');
  });
  const lastResort = (e: Exercise) =>
    !wishes.exercises.includes(e.id)
    && ((interview.experience === 'beginner' && DEMANDING.has(e.id)) || (interview.place === 'gym' && MAKESHIFT.has(e.id)));
  return fits.filter((e) => !lastResort(e) || !fits.some((o) => o.muscleGroup === e.muscleGroup && !lastResort(o)))
    .sort((a, b) => rank(a) - rank(b));
}

/** Verteilt die Muskelgruppen auf die Trainingstage. Schwerpunkte rücken an jedem Tag, an dem sie vorkommen, nach vorn. */
export function planFrame(exercises: Exercise[], interview: Interview, wishes: Wishes): PlanFrame {
  const pool = exercisePool(exercises, interview, wishes);
  const available = (m: MuscleGroup) => pool.filter((e) => e.muscleGroup === m).length;
  const fill = (split: Split) => split.days.map(([name, muscles]) => {
    const ordered = [...muscles.filter((m) => wishes.focus.includes(m)), ...muscles.filter((m) => !wishes.focus.includes(m))];
    const slots: MuscleGroup[] = [];
    for (const m of ordered) {
      if (slots.length < SLOTS[interview.minutes] && slots.filter((x) => x === m).length < available(m)) slots.push(m);
    }
    return { name, slots };
  }).filter((d) => d.slots.length > 0);
  let split = SPLITS[interview.daysPerWeek];
  let days = fill(split);
  if (days.some((d) => d.slots.length < 3)) {
    // Beschwerden oder fehlende Geräte lassen einzelne Tage fast leer: lieber jeden Tag der ganze Körper.
    split = {
      name: 'Ganzkörper',
      days: Array.from({ length: interview.daysPerWeek }, (_, i) => [`Ganzkörper ${'ABCDE'[i]}`, [FULL_A, FULL_B, FULL_C][i % 3]]),
    };
    days = fill(split);
  }

  return {
    name: `${split.name} ${interview.daysPerWeek}× pro Woche`,
    days,
    missing: [...new Set(split.days.flatMap(([, muscles]) => muscles))].filter((m) => available(m) === 0),
    pool,
  };
}

/** Auswahl für einen Platz. Gewünschte Übungen und Geräte gehen vor, danach Übungen, die an keinem anderen Tag vorkommen. */
export function candidates(pool: Exercise[], muscle: MuscleGroup, usedOnOtherDays: string[], wishes: Wishes): Exercise[] {
  const inGroup = pool.filter((e) => e.muscleGroup === muscle);
  const named = inGroup.filter((e) => wishes.exercises.includes(e.id) && !usedOnOtherDays.includes(e.id));
  if (named.length > 0) return named;
  const wanted = inGroup.filter((e) => wishes.prefer.includes(e.equipment));
  const all = wanted.length > 0 ? wanted : inGroup;
  const fresh = all.filter((e) => !usedOnOtherDays.includes(e.id));
  return fresh.length > 0 ? fresh : all;
}

/** Macht aus den Vorschlägen der KI einen gültigen Tag: Unpassendes und Doppeltes wird durch die nächste passende Übung ersetzt. */
export function settleDay(pool: Exercise[], day: DayFrame, picks: (string | undefined)[], usedOnOtherDays: string[], wishes: Wishes): Exercise[] {
  const chosen: Exercise[] = [];
  day.slots.forEach((muscle, i) => {
    const free = (list: Exercise[]) => list.filter((e) => !chosen.includes(e));
    const all = free(pool.filter((e) => e.muscleGroup === muscle));
    const preferred = free(candidates(pool, muscle, usedOnOtherDays, wishes));
    const pick = all.find((e) => e.id === picks[i]) ?? preferred[0] ?? all[0];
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
  if (e.id === 'pull_up') [min, max] = [4, 8];
  else if (e.equipment === 'bodyweight') [min, max] = [8, 15];
  else if (!COMPOUND.has(e.id)) [min, max] = [10, 15];
  else if (interview.goal === 'fitness') [min, max] = [10, 15];
  else if (interview.goal === 'strength') [sets, min, max] = main ? (beginner ? [3, 6, 8] : [4, 4, 6]) : [3, 6, 10];
  if (beginner && !COMPOUND.has(e.id)) sets = 2;
  if (focus) sets = Math.min(sets + 1, 4);
  return { targetSets: sets, targetRepsMin: min, targetRepsMax: max, targetWeightKg: knownKg ?? START_KG[e.id] ?? 0 };
}

export function buildPlan(
  frame: PlanFrame, chosen: Exercise[][], interview: Interview, wishes: Wishes, known: Record<string, KnownWeight>,
): NewPlan {
  return {
    name: frame.name,
    days: frame.days.map((day, i) => ({
      name: day.name,
      exercises: fitTime(chosen[i], interview.minutes).map((e, position) => ({
        exerciseId: e.id, weightSetOn: known[e.id]?.setOn ?? null,
        ...targetsFor(e, interview, position < 2, wishes.focus.includes(e.muscleGroup), known[e.id]?.kg),
      })),
    })),
  };
}
