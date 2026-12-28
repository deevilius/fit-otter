import type { LoggedSet, PlanExercise } from '../db/types';

export interface SetRef {
  exerciseId: string;
  setNumber: number;
}

export const setsOf = (sets: LoggedSet[], exerciseId: string) => sets.filter((l) => l.exerciseId === exerciseId);

/** Anzahl angezeigter Sätze: Ziel plus zusätzliche, mindestens bis zum höchsten protokollierten Satz. */
export const setCount = (item: PlanExercise, sets: LoggedSet[], extra: number) =>
  Math.max(item.targetSets + extra, ...setsOf(sets, item.exercise.id).map((l) => l.setNumber));

/** Erledigte und geplante Sätze eines Tages. Zusätzliche Sätze zählen nicht mit. */
export function dayProgress(day: PlanExercise[], sets: LoggedSet[]) {
  return {
    done: day.reduce((sum, e) => sum + Math.min(e.targetSets, setsOf(sets, e.exercise.id).length), 0),
    total: day.reduce((sum, e) => sum + e.targetSets, 0),
    minutes: day.reduce((sum, e) => sum + e.exercise.avgDurationMin, 0),
  };
}

/** Vorbelegung eines offenen Satzes. `logged` und `previous` gehören zur selben Übung. */
export function suggestSet(item: PlanExercise, setNumber: number, logged: LoggedSet[], previous: LoggedSet[]) {
  const before = logged.filter((l) => l.setNumber < setNumber).sort((a, b) => b.setNumber - a.setNumber)[0];
  if (before) return { weightKg: before.weightKg, reps: before.reps };

  const last = previous.find((p) => p.setNumber === setNumber) ?? previous.at(-1);
  if (!last) return { weightKg: item.targetWeightKg, reps: item.targetRepsMin };

  const newTarget = item.targetWeightKg > 0 && item.weightSetOn !== null && item.weightSetOn >= last.date;
  return newTarget ? { weightKg: item.targetWeightKg, reps: item.targetRepsMin } : { weightKg: last.weightKg, reps: last.reps };
}

/** Nächster offener Satz, bevorzugt in der gerade trainierten Übung. */
export function nextOpenSet(
  day: PlanExercise[], sets: LoggedSet[], extra: Record<string, number>, currentExerciseId?: string,
): SetRef | null {
  const current = day.filter((e) => e.exercise.id === currentExerciseId);
  for (const item of [...current, ...day]) {
    const done = new Set(setsOf(sets, item.exercise.id).map((l) => l.setNumber));
    const count = setCount(item, sets, extra[item.exercise.id] ?? 0);
    for (let n = 1; n <= count; n++) if (!done.has(n)) return { exerciseId: item.exercise.id, setNumber: n };
  }
  return null;
}
