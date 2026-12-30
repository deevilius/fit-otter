import type { Eased, Exercise, Targets } from '../db/types';

const MAX_REPS = 20;
/** Mit wenigen Hanteln sind die Sprünge größer, dann dürfen es mehr Wiederholungen werden. */
const MAX_REPS_OWN = 30;
/** Größter Sprung auf die nächste eigene Hantel. Mehr wäre auf einmal zu schwer. */
const MAX_JUMP = 1.5;
/** Bis hierhin darf die leichteste Hantel auf „ohne Gewicht“ folgen. */
const FIRST_KG = 5;

const near = (a: number, b: number) => a <= b + 1e-9;

/** Kleinster sinnvoller Sprung in kg. Null, wenn die nächste eigene Hantel fehlt oder viel zu schwer wäre. */
export function weightStep(e: Exercise, kg: number): number {
  if (e.weights) {
    if (kg <= 0) return e.weights[0] <= FIRST_KG ? e.weights[0] : 0;
    const next = e.weights.find((w) => w > kg);
    return next !== undefined && near(next, kg * MAX_JUMP) ? next - kg : 0;
  }
  if (e.equipment === 'dumbbell') return kg < 10 ? 1 : 2;
  const legs = ['quads', 'hamstrings', 'glutes', 'calves'].includes(e.muscleGroup);
  return legs && kg >= 40 ? 5 : 2.5;
}

/** Zehn Prozent weniger, abgerundet auf eine einstellbare Stufe, oder die nächste leichtere Hantel. 0, wenn es keine gibt. */
export function lighter(e: Exercise, kg: number): number {
  if (e.weights) return e.weights.findLast((w) => w < kg) ?? 0;
  const step = e.equipment === 'dumbbell' ? 1 : 2.5;
  return Math.max(0, Math.floor((kg * 0.9) / step + 1e-9) * step);
}

/**
 * Das Gewicht, das es wirklich gibt: lieber etwas leichter, sonst die leichteste Hantel. Wäre auch sie viel zu schwer,
 * bleibt der Wert, statt jemanden zu überlasten.
 */
export function fitKg(e: Exercise, kg: number): number {
  if (!e.weights || kg <= 0) return kg;
  return e.weights.findLast((w) => near(w, kg)) ?? (tooHeavy(e, kg) ? kg : e.weights[0]);
}

/** Ist schon die leichteste eigene Hantel viel schwerer als `kg`? */
export const tooHeavy = (e: Exercise, kg: number): boolean => !!e.weights && kg > 0 && !near(e.weights[0], kg * MAX_JUMP);

/** Nächster Wert für Plus und Minus. Jenseits der eigenen Hanteln geht es in Kiloschritten weiter, falls die Angabe nicht mehr stimmt. */
export function stepKg(e: Exercise, kg: number, up: boolean): number {
  const own = up ? e.weights?.find((w) => w > kg) : e.weights?.findLast((w) => w < kg);
  const step = e.equipment === 'dumbbell' ? 1 : 2.5;
  return own ?? Math.max(0, kg + (up ? step : -step));
}

/**
 * So viele Wiederholungen sollen gelingen, bevor das Gewicht steigt. Ist der nächste Sprung im Verhältnis groß, sind es
 * mehr als im Plan: Mit dem neuen Gewicht soll noch das untere Ende des Zielbereichs gelingen (Formel von Epley).
 */
export function repsBeforeMore(e: Exercise, kg: number, min: number, max: number): number {
  if (e.equipment === 'bodyweight' || kg <= 0) return max;
  const needed = Math.ceil(30 * (((kg + weightStep(e, kg)) / kg) * (1 + min / 30) - 1) - 1e-9);
  return Math.max(max, Math.min(e.weights ? MAX_REPS_OWN : MAX_REPS, needed));
}

/** Zielwerte so, wie das Training sie zeigt: mit dem oberen Ziel, ab dem das Gewicht steigt. An leichteren Tagen gilt der Plan. */
export const goalReps = <T extends Targets & { eased?: Eased }>(e: Exercise, t: T): T =>
  (t.eased ? t : { ...t, targetRepsMax: repsBeforeMore(e, t.targetWeightKg, t.targetRepsMin, t.targetRepsMax) });
