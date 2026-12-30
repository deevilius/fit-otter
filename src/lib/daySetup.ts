import { GUIDES } from '../content/exercises';
import type { DayChange, DaySetup, Exercise, Experience, Joint, LoggedSet, Place, Plan, PlanDay, PlanExercise, Targets } from '../db/types';
import { applyDayChanges, proposeDay } from './dayRules';
import { JOINT } from './labels';
import { currentSteps, movementOf, neighbour, stepTargets } from './ladders';
import { exercisePool, fitsPlace, NO_WISHES } from './planRules';
import { lighter } from './progression';
import { placeOf, swapTargets } from './suggestions';
import { setsOf } from './workout';

export const NO_SETUP: DaySetup = { place: null, joints: [], shorter: false, lighter: false, mini: false };
export const setupOf = (changes: DayChange[]): DaySetup => changes.find((c) => c.type === 'setup')?.setup ?? NO_SETUP;
/** Das gescannte Training, falls heute gemeinsam trainiert wird. */
export const sharedOf = (changes: DayChange[]) => changes.find((c) => c.type === 'shared');
/** Wo der Tag stattfindet, bevor auf der Trainingsseite etwas eingestellt ist. */
export const usualPlace = (plan: Plan, dayIndex: number, changes: DayChange[]): Place => sharedOf(changes)?.place ?? placeOf(plan, dayIndex);
export const placeToday = (plan: Plan, dayIndex: number, changes: DayChange[]): Place => setupOf(changes).place ?? usualPlace(plan, dayIndex, changes);

/** Leichte Übungen ohne Geräte fürs Mini. Die ersten drei, die nirgends stören. */
const MINI = ['sit_to_stand', 'wall_push_up', 'dead_bug_easy', 'glute_bridge', 'prone_arm_raise', 'knee_plank', 'calf_raise_bw'];

export interface DayInput {
  plan: Plan;
  /** Der Trainingstag, wie er im Plan steht. */
  planned: PlanDay;
  /** Bisherige Anpassungen für heute. */
  changes: DayChange[];
  /** Heute schon gemachte Sätze. */
  sets: LoggedSet[];
  exercises: Exercise[];
  /** Bekanntes Gewicht je Übung. */
  kg: Record<string, number>;
  /** Trainierte oder selbst gewählte Übungen, die neuesten am Ende. */
  trained: string[];
  experience: Experience;
  /** Beschwerden aus dem Profil und heute gemeldete Schmerzen. */
  joints: Joint[];
}

export function miniFor(exercises: Exercise[], joints: Joint[]): { exerciseId: string; targets: Targets }[] {
  return MINI.flatMap((id) => exercises.find((e) => e.id === id && !e.jointStress.some((j) => joints.includes(j))) ?? [])
    .slice(0, 3).map((e) => ({ exerciseId: e.id, targets: stepTargets({ targetSets: 1 }, e) }));
}

/** Dieselbe Bewegung an einem anderen Ort, möglichst für dieselbe Muskelgruppe. `others` sind die übrigen Übungen des Tages. */
function counterpart(old: Exercise, pool: Exercise[], others: Exercise[], beginner: boolean): Exercise | null {
  const order = (e: Exercise) => (beginner && !GUIDES[e.id] ? 2 : 0) + (e.muscleGroup === old.muscleGroup ? 0 : 1);
  const best = pool.filter((e) => movementOf(e) === movementOf(old) && !others.some((o) => o.id === e.id)).sort((a, b) => order(a) - order(b))[0];
  // Eine unerklärte Übung mutet die App Einsteigern nur zu, wenn die Bewegung sonst ganz fehlte.
  if (best && beginner && !GUIDES[best.id] && others.some((o) => movementOf(o) === movementOf(old))) return null;
  return best ?? null;
}

/** Leichter: eine Stufe tiefer, sonst weniger Gewicht, sonst weniger Wiederholungen. Ab drei Sätzen fällt einer weg. */
function ease(item: PlanExercise, day: PlanDay, exercises: Exercise[], joints: Joint[], kg: number): DayChange {
  const targetSets = item.targetSets >= 3 ? item.targetSets - 1 : item.targetSets;
  const to = neighbour(exercises, item.exercise.id, -1, day, joints);
  const less = lighter(item.exercise, kg);
  const targets: Targets = to ? stepTargets({ targetSets }, to)
    : less > 0 ? { targetSets, targetRepsMin: item.targetRepsMin, targetRepsMax: item.targetRepsMax, targetWeightKg: less }
      : { targetSets, targetRepsMin: Math.ceil(item.targetRepsMin * 0.7), targetRepsMax: Math.ceil(item.targetRepsMax * 0.7), targetWeightKg: kg };
  return { type: 'swap_exercise', itemId: item.id, fromExerciseId: item.exercise.id, toExerciseId: (to ?? item.exercise).id, targets, eased: 'lighter' };
}

/**
 * Alle Anpassungen für heute, wenn auf der Trainingsseite `setup` eingestellt ist. Gerechnet wird jedes Mal neu ab dem Plan,
 * deshalb lässt sich jede Einstellung einzeln zurücknehmen. Begonnene Übungen bleiben, wie sie sind, und Anpassungen aus
 * dem Coach oder dem Kennenlernen bleiben erhalten.
 */
export function arrangeDay({ plan, planned, changes, sets, exercises, kg, trained, experience, joints }: DayInput, setup: DaySetup): DayChange[] {
  const logged = (i: PlanExercise) => setsOf(sets, i.exercise.id).length;
  // Das Mini ersetzt den Tag nur vorübergehend. Was davor begonnen wurde, steht noch dahinter.
  const beforeMini = changes.map((c): DayChange => (c.type === 'setup' ? { ...c, changes: c.changes.filter((x) => x.type !== 'mini') } : c));
  const begun = applyDayChanges(planned, beforeMini, exercises).exercises.filter((i) => i.eased !== 'mini' && logged(i) > 0);

  // Was zum Plan passt, gilt vor der Einstellung. Was sich auf eine erst eingetauschte Übung bezieht, danach.
  const early: DayChange[] = [];
  const late: DayChange[] = [];
  let day = planned;
  for (const c of changes) {
    if (c.type === 'setup') continue;
    const has = (id: number, exerciseIds: string[]) => day.exercises.some((i) => i.id === id && exerciseIds.includes(i.exercise.id));
    if (c.type === 'shorten_workout') {
      const now = c.sets.filter((x) => has(x.itemId, x.exerciseIds));
      const later = c.sets.filter((x) => !now.includes(x));
      if (now.length > 0) early.push({ ...c, sets: now });
      if (later.length > 0) late.push({ ...c, sets: later });
    } else {
      (c.type !== 'swap_exercise' || has(c.itemId, [c.fromExerciseId]) ? early : late).push(c);
    }
    day = applyDayChanges(planned, early, exercises);
  }

  const inner: DayChange[] = [];
  const put = (...more: DayChange[]) => {
    inner.push(...more);
    day = applyDayChanges(day, more, exercises);
  };
  const place: Place = setup.place ?? usualPlace(plan, planned.dayIndex, changes);
  // Ersatz für Schmerzhaftes muss es am heutigen Ort geben.
  day = { ...day, place: setup.place ?? day.place };
  const avoid = [...new Set([...joints, ...setup.joints, ...changes.flatMap((c) => (c.type === 'spare' ? c.joints : []))])];

  if (setup.mini) {
    put(...beforeMini.flatMap((c) => (c.type === 'setup' ? c.changes : [])), { type: 'mini', items: miniFor(exercises, avoid) });
    return [...early, { type: 'setup', setup, changes: inner }, ...late];
  }

  for (const now of begun) {
    const item = day.exercises.find((i) => i.id === now.id);
    if (!item || (item.exercise.id === now.exercise.id && !now.eased)) continue;
    const { targetRepsMin, targetRepsMax, targetWeightKg } = now;
    put({ type: 'swap_exercise', itemId: item.id, fromExerciseId: item.exercise.id, toExerciseId: now.exercise.id,
      targets: { targetSets: now.eased ? now.targetSets : item.targetSets, targetRepsMin, targetRepsMax, targetWeightKg }, eased: now.eased });
  }
  const isBegun = (i: PlanExercise) => begun.some((b) => b.id === i.id);

  if (setup.place !== null) {
    const beginner = experience === 'beginner';
    const pool = exercisePool(exercises, { place, joints: avoid, experience }, { ...NO_WISHES, exercises: currentSteps(trained) });
    const others = (item: PlanExercise) => day.exercises.filter((i) => i.id !== item.id).map((i) => i.exercise);
    // Im Studio kommen Geräte statt der Übungen ohne Gerät dran, falls es für die Bewegung welche gibt.
    const equipped = pool.filter((e) => e.equipment !== 'bodyweight');
    for (const item of day.exercises) {
      const fits = fitsPlace(item.exercise, place);
      if (isBegun(item) || (fits && !(place === 'gym' && item.exercise.equipment === 'bodyweight'))) continue;
      const to = counterpart(item.exercise, fits ? equipped : pool, others(item), beginner);
      if (to) put({ type: 'swap_exercise', itemId: item.id, fromExerciseId: item.exercise.id, toExerciseId: to.id, targets: swapTargets(item, to, kg) });
      else if (!fits) put({ type: 'shorten_workout', sets: [{ itemId: item.id, exerciseIds: [item.exercise.id], targetSets: 0 }] });
    }
  }

  if (setup.joints.length > 0) {
    const readings = setup.joints.map((j) => ({ term: { word: JOINT[j], muscles: [], joints: [j], exerciseIds: [], equipment: [] }, meaning: 'pain' as const, sore: false }));
    put(...proposeDay(plan, day, sets, exercises, { readings, minutes: null, tired: false }, kg, [], avoid).map((p) => p.change));
  }

  if (setup.lighter) {
    for (const item of day.exercises) if (!isBegun(item)) put(ease(item, day, exercises, avoid, kg[item.exercise.id] ?? item.targetWeightKg));
  }

  if (setup.shorter) {
    // Lieber überall weniger Sätze als eine Bewegung ganz weglassen. Bei nur einem Satz je Übung bleiben zwei Übungen.
    const single = day.exercises.every((i) => i.targetSets === 1);
    put({ type: 'shorten_workout', sets: day.exercises.map((i, n) => ({
      itemId: i.id, exerciseIds: [i.exercise.id], targetSets: i.eased && isBegun(i) ? i.targetSets : single && n >= 2 ? logged(i) : Math.max(1, logged(i), Math.round(i.targetSets * 0.6)),
    })) });
  }

  const nothing = inner.length === 0 && setup.place === null && setup.joints.length === 0 && !setup.shorter && !setup.lighter;
  return nothing ? [...early, ...late] : [...early, { type: 'setup', setup, changes: inner }, ...late];
}
