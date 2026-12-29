import type { BodyWeight, Exercise, LoggedSet } from '../db/types';

export interface Point { date: string; value: number }
export interface ExerciseProgress {
  id: string;
  name: string;
  /** Übungen, bei denen nie ein Gewicht eingetragen wurde, zählen in Wiederholungen. */
  unit: 'kg' | 'reps';
  /** Bester Satz je Tag, älteste zuerst. */
  points: Point[];
}

/** Verlauf je trainierter Übung, zuletzt trainierte zuerst. */
export function exerciseProgress(logs: LoggedSet[], exercises: Exercise[]): ExerciseProgress[] {
  const byExercise = new Map<string, LoggedSet[]>();
  for (const l of logs) byExercise.set(l.exerciseId, [...byExercise.get(l.exerciseId) ?? [], l]);
  return [...byExercise].flatMap(([id, sets]) => {
    const name = exercises.find((e) => e.id === id)?.name;
    if (!name) return [];
    const unit = sets.some((l) => l.weightKg > 0) ? 'kg' as const : 'reps' as const;
    const best = new Map<string, number>();
    for (const l of sets) best.set(l.date, Math.max(best.get(l.date) ?? 0, unit === 'kg' ? l.weightKg : l.reps));
    const points = [...best].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date));
    return [{ id, name, unit, points }];
  }).sort((a, b) => b.points.at(-1)!.date.localeCompare(a.points.at(-1)!.date) || a.name.localeCompare(b.name, 'de'));
}

export const weightPoints = (weights: BodyWeight[]): Point[] => weights.map(({ date, kg }) => ({ date, value: kg }));

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/** Lage der Punkte von 0 bis 1. Waagerecht zählt der echte Abstand der Tage, y = 1 ist der höchste Wert. */
export function placePoints(points: Point[]): { x: number; y: number }[] {
  if (points.length === 0) return [];
  const first = day(points[0].date);
  const span = day(points.at(-1)!.date) - first;
  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  const range = Math.max(...values) - low;
  return points.map((p) => ({ x: span === 0 ? 0.5 : (day(p.date) - first) / span, y: range === 0 ? 0.5 : (p.value - low) / range }));
}

/** Der Punkt, der waagerecht am nächsten an `x` liegt. */
export const nearest = (places: { x: number }[], x: number) =>
  places.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(places[best].x - x) ? i : best), 0);
