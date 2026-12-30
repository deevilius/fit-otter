import type { DayChange, Exercise, Joint, MuscleGroup, Plan, PlanDay, PlanExercise, Targets } from '../db/types';

/**
 * Leitern: dieselbe Bewegung von leicht nach schwer. Alle Stufen belasten dieselben Gelenke, damit ein Aufstieg keine
 * Beschwerden übergeht. `usual` ist die Stufe für Leute mit Erfahrung.
 */
const LADDERS: { steps: string[]; usual: string }[] = [
  { steps: ['wall_push_up', 'table_push_up', 'knee_push_up', 'push_up'], usual: 'push_up' },
  { steps: ['sit_to_stand_arms', 'sit_to_stand', 'bw_squat', 'reverse_lunge'], usual: 'bw_squat' },
  { steps: ['glute_bridge', 'single_leg_bridge'], usual: 'glute_bridge' },
  { steps: ['dead_bug_easy', 'dead_bug'], usual: 'dead_bug' },
  { steps: ['knee_plank', 'plank'], usual: 'plank' },
];
export const ladderOf = (id: string) => LADDERS.find((l) => l.steps.includes(id));

/** Nächste (1) oder vorige (-1) Stufe. */
export function stepFrom(id: string, by: 1 | -1): string | null {
  const steps = ladderOf(id)?.steps ?? [];
  return steps[steps.indexOf(id) + by] ?? null;
}

/** Behält je Leiter nur eine Stufe: zum Einstieg die leichteste, sonst die übliche. Stufen aus `wanted` gehen vor. */
export function oneStepEach(exercises: Exercise[], easy: boolean, wanted: string[]): Exercise[] {
  const kept = new Map(LADDERS.map((ladder) => {
    const possible = ladder.steps.filter((id) => exercises.some((e) => e.id === id));
    const wished = possible.filter((id) => wanted.includes(id));
    const choice = wished.length > 0 ? wished : possible;
    const usual = ladder.steps.indexOf(ladder.usual);
    const upToUsual = choice.filter((id) => ladder.steps.indexOf(id) <= usual);
    return [ladder, easy ? choice[0] : upToUsual.at(-1) ?? choice[0]];
  }));
  return exercises.filter((e) => {
    const ladder = ladderOf(e.id);
    return !ladder || kept.get(ladder) === e.id;
  });
}

/** Übungen ohne eigene Leiter, die erst passen, wenn diese Stufe erreicht ist. */
const NEEDS: Record<string, string> = { wall_sit: 'sit_to_stand', step_up: 'bw_squat', split_squat: 'bw_squat', bear_plank: 'plank' };
/** Ist die Übung zu schwer für jemanden auf den Stufen `steps`? `unknown` gilt, wenn keine Stufe dieser Leiter dabei ist. */
export function aboveStep(id: string, steps: string[], unknown: boolean): boolean {
  if (!NEEDS[id]) return false;
  const ladder = ladderOf(NEEDS[id])!.steps;
  const reachedAt = Math.max(...steps.map((s) => ladder.indexOf(s)));
  return reachedAt < 0 ? unknown : reachedAt < ladder.indexOf(NEEDS[id]);
}

/** Grundbewegung je Muskelgruppe. Beim Ortswechsel bleibt sie erhalten. */
const MOVEMENT: Record<MuscleGroup, 'push' | 'pull' | 'squat' | 'hip' | 'calves' | 'core'> = {
  chest: 'push', shoulders: 'push', triceps: 'push', back: 'pull', biceps: 'pull', quads: 'squat', hamstrings: 'hip', glutes: 'hip', calves: 'calves', core: 'core',
};
export const movementOf = (e: Exercise) => MOVEMENT[e.muscleGroup];

/** Die zuletzt trainierte Stufe jeder Leiter. `trained` ist nach Datum sortiert, das Neueste am Ende. */
export const currentSteps = (trained: string[]) => LADDERS.flatMap(({ steps }) => trained.filter((id) => steps.includes(id)).at(-1) ?? []);

/** Trainierte Übungen und danach die im Plan selbst gewählten, etwa ein Aufstieg, der noch nicht trainiert ist. */
export const reached = (trained: string[], plan: Plan | null) =>
  [...trained, ...(plan?.days ?? []).flatMap((d) => d.exercises.flatMap((e) => (e.weightSetOn !== null && ladderOf(e.exercise.id) ? e.exercise.id : [])))];

const HOLDS = new Set(['knee_plank', 'plank', 'wall_sit', 'bear_plank']);
/** Halteübungen laufen auf Zeit. Ihre Wiederholungen sind Sekunden. */
export const isHold = (id: string) => HOLDS.has(id);
/** Gezählt wird je Seite. */
const PER_SIDE = new Set(['reverse_lunge', 'single_leg_bridge', 'bird_dog', 'dead_bug_easy', 'dead_bug', 'db_row', 'step_up', 'split_squat', 'donkey_kick', 'triceps_kickback']);

/** Einheit zum Lesen, etwa „8 bis 12 Mal je Seite“. */
export const unitOf = (id: string) => (isHold(id) ? 'Sekunden' : PER_SIDE.has(id) ? 'Mal je Seite' : 'Mal');
/** Kurz für Listen, etwa „3 × 20–40 Sek.“. Mit Gewicht gibt `goalReps` das obere Ziel vor. */
export const targetText = (id: string, t: Pick<Targets, 'targetSets' | 'targetRepsMin' | 'targetRepsMax'>) =>
  `${t.targetSets} × ${t.targetRepsMin}–${t.targetRepsMax}${isHold(id) ? ' Sek.' : ''}`;

/** Üblicher Zielbereich einer Übung. */
export function usualReps(e: Exercise): [number, number] {
  if (isHold(e.id)) return [20, 40];
  if (e.id === 'pull_up') return [4, 8];
  if (e.equipment === 'bodyweight') return PER_SIDE.has(e.id) ? [6, 10] : [8, 15];
  return [8, 12];
}
/** Lassen sich Wiederholungen von einer Übung auf die andere übertragen? */
export const sameCount = (a: Exercise, b: Exercise) => usualReps(a).join() === usualReps(b).join();

/** Zielwerte auf einer anderen Stufe. */
export const stepTargets = (item: Pick<Targets, 'targetSets'>, to: Exercise): Targets => {
  const [targetRepsMin, targetRepsMax] = usualReps(to);
  return { targetSets: item.targetSets, targetRepsMin, targetRepsMax, targetWeightKg: 0 };
};

/** Die Nachbarstufe, falls sie an diesem Tag noch frei ist und keine schmerzende Stelle belastet. */
export function neighbour(exercises: Exercise[], id: string, by: 1 | -1, day: Pick<PlanDay, 'exercises'> | undefined, painful: Joint[]): Exercise | null {
  const to = exercises.find((e) => e.id === stepFrom(id, by));
  if (!to || day?.exercises.some((e) => e.exercise.id === to.id) || to.jointStress.some((j) => painful.includes(j))) return null;
  return to;
}

export type Level = 'easy' | 'right' | 'hard';
export type AfterIntro = { type: 'step'; to: Exercise } | { type: 'weight'; kg: number } | { type: 'fewer' } | null;

/** Was aus der Antwort auf „Wie schwer war das?“ beim Kennenlernen folgt. */
export function afterIntro(
  level: Level, item: PlanExercise, day: Pick<PlanDay, 'exercises'>, exercises: Exercise[], painful: Joint[],
  weights: { more: number; less: number },
): AfterIntro {
  if (level === 'right') return null;
  const to = neighbour(exercises, item.exercise.id, level === 'easy' ? 1 : -1, day, painful);
  if (to) return { type: 'step', to };
  if (item.targetWeightKg > 0) {
    const kg = level === 'easy' ? weights.more : weights.less;
    if (kg > 0 && kg !== item.targetWeightKg) return { type: 'weight', kg };
  }
  return level === 'hard' ? { type: 'fewer' } : null;
}

export interface IntroEdits {
  /** Neue Stufe im Plan, an allen Tagen. */
  step: { toId: string; targets: Targets } | null;
  /** Neue Zielwerte für diese Planzeile. */
  targets: Targets | null;
  /** Anpassungen nur für heute. */
  today: DayChange[];
}

/**
 * Was nach dem Kennenlernen gespeichert wird. `item` ist die Übung, wie sie heute dran ist. Ist sie nur heute
 * eingetauscht, bleibt der Plan unberührt. Ist sie heute gekürzt, bleibt die Kürzung, aber nur für heute.
 */
export function introEdits(plan: Plan, item: PlanExercise, after: AfterIntro): IntroEdits {
  const from = item.exercise.id;
  const planned = plan.days.flatMap((d) => d.exercises).find((e) => e.id === item.id && e.exercise.id === from);
  const { targetRepsMin, targetRepsMax } = item;
  const swapToday = (toExerciseId: string, targets: Targets): DayChange => ({ type: 'swap_exercise', itemId: item.id, fromExerciseId: from, toExerciseId, targets, eased: item.eased,
    ...(item.chosen && { chosen: { ...item.chosen, ...(toExerciseId !== from && { [from]: 0 }) } }) });
  if (after?.type === 'step') {
    const toId = after.to.id;
    if (!planned) return { step: null, targets: null, today: [swapToday(toId, stepTargets(item, after.to))] };
    return {
      step: { toId, targets: stepTargets(planned, after.to) },
      targets: null,
      today: item.targetSets < planned.targetSets
        ? [{ type: 'shorten_workout', sets: [{ itemId: item.id, exerciseIds: [toId], targetSets: item.targetSets }] }] : [],
    };
  }
  if (after?.type === 'weight' && planned && item.eased) {
    // Heute ist es ohnehin leichter als im Plan. War selbst das zu schwer, sinkt auch der Plan.
    const today = [swapToday(from, { targetSets: item.targetSets, targetRepsMin, targetRepsMax, targetWeightKg: after.kg })];
    const { targetSets, targetRepsMin: min, targetRepsMax: max } = planned;
    return { step: null, today, targets: after.kg < item.targetWeightKg ? { targetSets, targetRepsMin: min, targetRepsMax: max, targetWeightKg: after.kg } : null };
  }
  if (after?.type === 'weight') {
    const targets = { targetSets: (planned ?? item).targetSets, targetRepsMin, targetRepsMax, targetWeightKg: after.kg };
    return planned ? { step: null, targets, today: [] } : { step: null, targets: null, today: [swapToday(from, targets)] };
  }
  return { step: null, targets: null, today: [] };
}
