import type { Exercise, Place, PlanDay, Profile, Targets } from '../db/types';
import { fitKg } from './progression';

/** Gewichte zum Ankreuzen, je Hand in kg. */
export const DUMBBELL_KG = [1, 2, 2.5, 3, 4, 5, 6, 7, 7.5, 8, 9, 10, 12, 12.5, 14, 15, 16, 18, 20, 25];

/** Kreuzt ein Gewicht an oder ab, immer aufsteigend sortiert. */
export const toggledKg = (kgs: number[], kg: number): number[] => (kgs.includes(kg) ? kgs.filter((x) => x !== kg) : [...kgs, kg]).sort((a, b) => a - b);

type Kgs = number[] | null | undefined;

/** Fragt das Profil nach Hanteln? Nicht bei allen, die nur im Studio trainieren oder zu Hause keine haben. */
export const asksDumbbells = ({ venue, dumbbells }: Pick<Profile, 'venue' | 'dumbbells'>): boolean => venue !== 'gym' && dumbbells !== false;
/** Die Hanteln, die gerade gelten. Was im Profil nicht zu sehen ist, zählt auch nicht. */
export const ownDumbbells = (profile: Pick<Profile, 'venue' | 'dumbbells' | 'dumbbellKg'>): number[] | null => (asksDumbbells(profile) ? profile.dumbbellKg : null);

/** Merkt an jeder Kurzhantelübung, welche Gewichte es an diesem Ort gibt. Woanders als zu Hause und ohne Angabe bleibt alles offen. */
export function withDumbbells(exercises: Exercise[], place: Place | null, kgs: Kgs): Exercise[] {
  if (place !== 'dumbbells' || !kgs || kgs.length === 0) return exercises;
  return exercises.map((e) => (e.equipment === 'dumbbell' ? { ...e, weights: kgs } : e));
}

/** Geplante Übungen mit den Hanteln, die es an diesem Ort gibt. */
export function equipItems<T extends Targets & { exercise: Exercise }>(items: T[], place: Place | null, kgs: Kgs): T[] {
  return items.map((item) => {
    const [exercise] = withDumbbells([item.exercise], place, kgs);
    return exercise === item.exercise ? item : { ...item, exercise, targetWeightKg: fitKg(exercise, item.targetWeightKg) };
  });
}

export const equipDay = (day: PlanDay, place: Place, kgs: Kgs): PlanDay => ({ ...day, exercises: equipItems(day.exercises, place, kgs) });
