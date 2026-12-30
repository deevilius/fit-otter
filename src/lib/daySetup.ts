import { GUIDES } from '../content/exercises';
import type { DayChange, DaySetup, Exercise, Experience, Joint, LoggedSet, Place, Plan, PlanDay, PlanExercise, Targets } from '../db/types';
import { applyDayChanges, proposeDay } from './dayRules';
import { JOINT, MUSCLE } from './labels';
import { currentSteps, movementOf, neighbour, stepTargets } from './ladders';
import { equipItems, withDumbbells } from './dumbbells';
import { exercisePool, fitsPlace, liftable, NO_WISHES } from './planRules';
import { fitKg, lighter } from './progression';
import { placeOf, swapTargets } from './suggestions';
import { exerciseDone, setsOf } from './workout';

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
  /** Kurzhanteln zu Hause, je Hand in kg. */
  dumbbells?: number[] | null;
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

/** Vor dem Tausch schon gemachte Sätze einer selbst ausgesuchten Übung. */
export const doneBefore = (i: PlanExercise) => Object.entries(i.chosen ?? {}).reduce((sum, [id, n]) => sum + (id === i.exercise.id ? 0 : n), 0);

/** Leichter: eine Stufe tiefer, sonst weniger Gewicht, sonst weniger Wiederholungen. Ab drei Sätzen fällt einer weg. Selbst ausgesuchte Übungen behalten ihre Stufe. */
function ease(item: PlanExercise, day: PlanDay, exercises: Exercise[], joints: Joint[], kg: number): DayChange {
  const targetSets = item.targetSets + doneBefore(item) >= 3 ? Math.max(1, item.targetSets - 1) : item.targetSets;
  const to = item.chosen ? null : neighbour(exercises, item.exercise.id, -1, day, joints);
  const now = fitKg(item.exercise, kg);
  const less = lighter(item.exercise, now);
  const targets: Targets = to ? stepTargets({ targetSets }, to)
    : less > 0 ? { targetSets, targetRepsMin: item.targetRepsMin, targetRepsMax: item.targetRepsMax, targetWeightKg: less }
      : { targetSets, targetRepsMin: Math.ceil(item.targetRepsMin * 0.7), targetRepsMax: Math.ceil(item.targetRepsMax * 0.7), targetWeightKg: now };
  return { type: 'swap_exercise', itemId: item.id, fromExerciseId: item.exercise.id, toExerciseId: (to ?? item.exercise).id, targets, eased: 'lighter' };
}

/**
 * Alle Anpassungen für heute, wenn auf der Trainingsseite `setup` eingestellt ist. Gerechnet wird jedes Mal neu ab dem Plan,
 * deshalb lässt sich jede Einstellung einzeln zurücknehmen. Begonnene Übungen bleiben, wie sie sind, und Anpassungen aus
 * dem Coach oder dem Kennenlernen bleiben erhalten.
 */
export function arrangeDay({ plan, planned, changes, sets, exercises, dumbbells, kg, trained, experience, joints }: DayInput, setup: DaySetup): DayChange[] {
  const logged = (i: PlanExercise) => setsOf(sets, i.exercise.id).length;
  // Das Mini ersetzt den Tag nur vorübergehend. Was davor begonnen wurde, steht noch dahinter.
  const beforeMini = changes.map((c): DayChange => (c.type === 'setup' ? { ...c, changes: c.changes.filter((x) => x.type !== 'mini') } : c));
  const chosen = changes.flatMap((c) => (c.type === 'swap_exercise' && c.chosen ? [c] : []));
  // Wovon die Person weggetauscht hat, kommt nicht zurück, nur weil es begonnen war.
  const begun = applyDayChanges(planned, beforeMini, exercises).exercises
    .filter((i) => i.eased !== 'mini' && logged(i) > 0 && !chosen.some((c) => c.itemId === i.id && logged(i) <= (c.chosen?.[i.exercise.id] ?? -1)));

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
  const equipped = withDumbbells(exercises, place, dumbbells);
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
    const here = liftable(equipped, (id) => kg[id]);
    const pool = exercisePool(here, { place, joints: avoid, experience }, { ...NO_WISHES, exercises: currentSteps(trained) });
    const others = (item: PlanExercise) => day.exercises.filter((i) => i.id !== item.id).map((i) => i.exercise);
    // Im Studio kommen Geräte statt der Übungen ohne Gerät dran, falls es für die Bewegung welche gibt.
    const withGear = pool.filter((e) => e.equipment !== 'bodyweight');
    for (const item of day.exercises) {
      const fits = fitsPlace(item.exercise, place) && (!!item.chosen || here.some((e) => e.id === item.exercise.id));
      if (isBegun(item) || (fits && (item.chosen || !(place === 'gym' && item.exercise.equipment === 'bodyweight')))) continue;
      const to = counterpart(item.exercise, fits ? withGear : pool, others(item), beginner);
      if (to) put({ type: 'swap_exercise', itemId: item.id, fromExerciseId: item.exercise.id, toExerciseId: to.id, targets: swapTargets(item, to, kg) });
      else if (!fits) put({ type: 'shorten_workout', sets: [{ itemId: item.id, exerciseIds: [item.exercise.id], targetSets: 0 }] });
    }
  }

  if (setup.joints.length > 0) {
    const readings = setup.joints.map((j) => ({ term: { word: JOINT[j], muscles: [], joints: [j], exerciseIds: [], equipment: [] }, meaning: 'pain' as const, sore: false }));
    put(...proposeDay(plan, day, sets, equipped, { readings, minutes: null, tired: false }, kg, [], avoid).map((p) => p.change));
  }

  if (setup.lighter) {
    for (const item of equipItems(day.exercises, place, dumbbells)) if (!isBegun(item)) put(ease(item, day, exercises, avoid, kg[item.exercise.id] ?? item.targetWeightKg));
  }

  if (setup.shorter) {
    // Lieber überall weniger Sätze als eine Bewegung ganz weglassen. Bei nur einem Satz je Übung bleiben zwei Übungen.
    const single = day.exercises.every((i) => i.targetSets === 1);
    put({ type: 'shorten_workout', sets: day.exercises.map((i, n) => ({
      itemId: i.id, exerciseIds: [i.exercise.id], targetSets: i.eased && isBegun(i) ? i.targetSets : single && n >= 2 ? logged(i) : Math.max(1, logged(i), Math.round((i.targetSets + doneBefore(i)) * 0.6) - doneBefore(i)),
    })) });
  }

  const nothing = inner.length === 0 && setup.place === null && setup.joints.length === 0 && !setup.shorter && !setup.lighter;
  return nothing ? [...early, ...late] : [...early, { type: 'setup', setup, changes: inner }, ...late];
}

/** Der Tag vor den Einstellungen der Trainingsseite, ohne bisherige Tausche in Zeile `itemId`. */
const beforeSetup = (planned: PlanDay, changes: DayChange[], exercises: Exercise[], itemId: number) =>
  applyDayChanges(planned, changes.filter((c) => c.type !== 'setup' && !(c.type === 'swap_exercise' && c.itemId === itemId)), exercises).exercises;

/**
 * Tauscht die Übung in Zeile `itemId` heute gegen eine selbst ausgesuchte. Schon gemachte Sätze der Zeile zählen mit, die neue
 * Übung übernimmt den Rest. Die Einstellungen der Trainingsseite gelten weiter. Wer die geplante Übung wählt, nimmt den Tausch zurück.
 */
export function chooseExercise(input: DayInput, itemId: number, toExerciseId: string): DayChange[] {
  const { planned, changes, sets, exercises, kg } = input;
  const setup = setupOf(changes);
  const to = exercises.find((e) => e.id === toExerciseId);
  const base = beforeSetup(planned, changes, exercises, itemId).find((i) => i.id === itemId);
  const now = applyDayChanges(planned, changes, exercises).exercises.find((i) => i.id === itemId);
  if (!to || !base || !now || now.exercise.id === to.id) return changes;

  const swaps = changes.flatMap((c) => (c.type === 'swap_exercise' && c.itemId === itemId ? [c] : []));
  const earlier = [...new Set(swaps.flatMap((c) => Object.keys(c.chosen ?? {})))];
  const before = [...new Set([base.exercise.id, now.exercise.id, ...earlier, ...swaps.flatMap((c) => [c.fromExerciseId, c.toExerciseId])])].filter((id) => id !== to.id);
  const rest = changes.filter((c) => !(c.type === 'swap_exercise' && c.itemId === itemId));
  const count = (id: string) => setsOf(sets, id).length;
  const total = (ids: string[]) => ids.reduce((sum, id) => sum + count(id), 0);
  const done = total(before);
  // Hat der Coach die eingetauschte Übung gekürzt, gilt das auch für die nächste.
  const shortened = changes.flatMap((c) => (c.type === 'shorten_workout' ? c.sets : [])).filter((x) => x.itemId === itemId && !x.exerciseIds.includes(base.exercise.id));
  const planSets = Math.min(base.targetSets, ...shortened.map((x) => x.targetSets + total(earlier.filter((id) => !x.exerciseIds.includes(id)))));
  if (done === 0 && planSets === base.targetSets) {
    const undone = arrangeDay({ ...input, changes: rest }, setup);
    if (applyDayChanges(planned, undone, exercises).exercises.some((i) => i.id === itemId && i.exercise.id === to.id)) return undone;
  }
  const { targetRepsMin, targetRepsMax, targetWeightKg } = to.id === base.exercise.id ? base : swapTargets(base, to, kg);
  const targets = { targetSets: Math.max(count(to.id) + 1, planSets - done), targetRepsMin, targetRepsMax, targetWeightKg };
  return arrangeDay({ ...input, changes: [...rest, { type: 'swap_exercise', itemId, fromExerciseId: base.exercise.id, toExerciseId: to.id, targets, chosen: Object.fromEntries(before.map((id) => [id, count(id)])) }] }, setup);
}

/** Lässt sich diese Übung heute gegen eine selbst ausgesuchte tauschen? Im Mini stehen die Übungen fest. */
export const canChoose = (item: PlanExercise, sets: LoggedSet[]) => !item.replaced && item.eased !== 'mini' && !exerciseDone(item, sets);

/**
 * Übungen zur Auswahl für `item`: zuerst passende für dieselbe Muskelgruppe, dann alle anderen. Es fehlt, was heute schon dran ist,
 * am Ort nicht geht oder eine Stelle aus `joints` belastet.
 */
export function choicesFor(
  { planned, changes, exercises, place, joints }: Pick<DayInput, 'planned' | 'changes' | 'exercises' | 'joints'> & { place: Place }, item: PlanExercise,
): { matching: Exercise[]; others: Exercise[] } {
  // Auch was an anderer Stelle weggetauscht ist, bleibt frei, damit man es dort zurückholen kann.
  const rows = [...applyDayChanges(planned, changes.filter((c) => c.type === 'shared'), exercises).exercises, ...beforeSetup(planned, changes, exercises, item.id)];
  const used = [...rows.filter((i) => i.id !== item.id), ...applyDayChanges(planned, changes, exercises).exercises];
  const free = exercises.filter((e) => !used.some((i) => i.exercise.id === e.id) && fitsPlace(e, place) && !e.jointStress.some((j) => joints.includes(j)));
  const old = item.exercise;
  const rank = (e: Exercise) => (old.alternatives.includes(e.id) ? old.alternatives.indexOf(e.id) : 50) + (GUIDES[e.id] ? 0 : 100);
  const matches = (e: Exercise) => e.muscleGroup === old.muscleGroup || old.alternatives.includes(e.id);
  const muscles = Object.keys(MUSCLE);
  return {
    matching: free.filter(matches).sort((a, b) => rank(a) - rank(b)),
    others: free.filter((e) => !matches(e)).sort((a, b) => muscles.indexOf(a.muscleGroup) - muscles.indexOf(b.muscleGroup)),
  };
}
