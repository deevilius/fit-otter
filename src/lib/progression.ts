import type { Exercise } from '../db/types';

const MAX_REPS = 20;

/** Kleinster sinnvoller Sprung in kg. */
export function weightStep(e: Exercise, kg: number): number {
  if (e.equipment === 'dumbbell') return kg < 10 ? 1 : 2;
  const legs = ['quads', 'hamstrings', 'glutes', 'calves'].includes(e.muscleGroup);
  return legs && kg >= 40 ? 5 : 2.5;
}

/** Zehn Prozent weniger, abgerundet auf eine einstellbare Stufe. */
export function lighter(e: Exercise, kg: number): number {
  const step = e.equipment === 'dumbbell' ? 1 : 2.5;
  return Math.max(0, Math.floor((kg * 0.9) / step + 1e-9) * step);
}

/**
 * So viele Wiederholungen sollen gelingen, bevor das Gewicht steigt. Ist der nächste Sprung im Verhältnis groß, sind es
 * mehr als im Plan: Mit dem neuen Gewicht soll noch das untere Ende des Zielbereichs gelingen (Formel von Epley).
 */
export function repsBeforeMore(e: Exercise, kg: number, min: number, max: number): number {
  if (e.equipment === 'bodyweight' || kg <= 0) return max;
  const needed = Math.ceil(30 * (((kg + weightStep(e, kg)) / kg) * (1 + min / 30) - 1) - 1e-9);
  return Math.max(max, Math.min(MAX_REPS, needed));
}
