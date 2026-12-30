import type { LoggedSet } from '../db/types';
import { formatKg } from './format';
import { isHold } from './ladders';
import { setsOf } from './workout';

export interface Recap {
  sets: number;
  exercises: number;
  /** Was besser lief als beim letzten Mal, in der Reihenfolge des Trainings. */
  gains: { exerciseId: string; text: string }[];
}

const top = (sets: LoggedSet[]) => Math.max(...sets.map((l) => l.weightKg));

function gain(id: string, now: LoggedSet[], before: LoggedSet[]): string | null {
  // Mit Schmerzen ist mehr kein Grund zur Freude, und ein bewusst leichterer Tag taugt nicht zum Vergleich.
  if (before.length === 0 || now.some((l) => l.painFlag) || [...now, ...before].some((l) => l.eased)) return null;
  // Nur was mindestens so viele Sätze hatte und in keinem leichter war, ist wirklich mehr.
  const pairs = now.flatMap((l) => before.filter((b) => b.setNumber === l.setNumber).map((b) => ({ l, b })));
  if (now.length < before.length || pairs.some(({ l, b }) => l.weightKg < b.weightKg)) return null;
  const kg = top(now) - top(before);
  if (kg > 0) return top(before) > 0 ? `${formatKg(kg)} kg mehr` : `Jetzt mit ${formatKg(top(now))} kg`;
  // Wiederholungen lassen sich nur bei gleichem Gewicht vergleichen, Satz für Satz.
  if (pairs.length === 0 || pairs.some(({ l, b }) => l.weightKg !== b.weightKg)) return null;
  const more = pairs.reduce((sum, { l, b }) => sum + l.reps - b.reps, 0);
  if (more <= 0) return null;
  const [one, many] = isHold(id) ? ['Sekunde', 'Sekunden'] : ['Wiederholung', 'Wiederholungen'];
  return `${more} ${more === 1 ? one : many} mehr`;
}

/** Rückblick auf das heutige Training. Was schwächer lief, bleibt unerwähnt. `latest` sind je Übung die Sätze vom letzten Mal. */
export function recapOf(sets: LoggedSet[], latest: Record<string, LoggedSet[]>): Recap {
  const ids = [...new Set([...sets].sort((a, b) => a.id - b.id).map((l) => l.exerciseId))];
  return {
    sets: sets.length, exercises: ids.length,
    gains: ids.flatMap((exerciseId) => {
      const text = gain(exerciseId, setsOf(sets, exerciseId), latest[exerciseId] ?? []);
      return text ? [{ exerciseId, text }] : [];
    }),
  };
}
