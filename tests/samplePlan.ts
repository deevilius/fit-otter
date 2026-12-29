import { seed } from '../src/db/seed';
import type { Db, Targets } from '../src/db/types';

/** Der Beispielplan, den Versionen bis 0.4.0 beim ersten Start angelegt haben. */
export const SEED_PLAN_ID = 'ganzkoerper_3';

const target = (sets: number, min: number, max: number, kg: number): Targets => ({
  targetSets: sets, targetRepsMin: min, targetRepsMax: max, targetWeightKg: kg,
});

// Gewichte sind bewusst leichte Startwerte. Jeder passt sie im Plan an.
export const SEED_DAYS: { name: string; exercises: [string, Targets][] }[] = [
  {
    name: 'Ganzkörper A',
    exercises: [
      ['leg_press', target(3, 8, 12, 60)],
      ['bench_press', target(3, 6, 10, 30)],
      ['seated_row', target(3, 8, 12, 30)],
      ['lateral_raise', target(3, 12, 15, 5)],
      ['crunch_machine', target(3, 10, 15, 20)],
    ],
  },
  {
    name: 'Ganzkörper B',
    exercises: [
      ['romanian_deadlift', target(3, 8, 10, 40)],
      ['lat_pulldown', target(3, 8, 12, 35)],
      ['db_shoulder_press', target(3, 8, 12, 10)],
      ['leg_extension', target(3, 10, 15, 25)],
      ['biceps_curl', target(3, 10, 12, 8)],
    ],
  },
  {
    name: 'Ganzkörper C',
    exercises: [
      ['squat', target(3, 6, 10, 40)],
      ['incline_db_press', target(3, 8, 12, 12)],
      ['db_row', target(3, 8, 12, 14)],
      ['leg_curl', target(3, 10, 15, 25)],
      ['triceps_pushdown', target(3, 10, 15, 15)],
    ],
  },
];

/** Füllt eine leere Datenbank wie frühere Versionen: Katalog und Beispielplan. */
export async function seedSample(db: Db): Promise<void> {
  await seed(db);
  await db.runAsync('INSERT INTO workout_plans (plan_id, name, target_days_per_week) VALUES (?, ?, ?)', [SEED_PLAN_ID, 'Ganzkörper 3× pro Woche', SEED_DAYS.length]);
  for (const [dayIndex, day] of SEED_DAYS.entries()) {
    await db.runAsync('INSERT INTO plan_days (plan_id, day_index, name) VALUES (?, ?, ?)', [SEED_PLAN_ID, dayIndex, day.name]);
    for (const [orderIndex, [exerciseId, t]] of day.exercises.entries()) {
      await db.runAsync(
        `INSERT INTO plan_exercises (plan_id, day_index, order_index, exercise_id, target_sets, target_reps_min, target_reps_max, target_weight_kg)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [SEED_PLAN_ID, dayIndex, orderIndex, exerciseId, t.targetSets, t.targetRepsMin, t.targetRepsMax, t.targetWeightKg]);
    }
  }
}
