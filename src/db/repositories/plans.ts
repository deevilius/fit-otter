import type { Activity, Db, NewPlan, Plan, PlanDay, Targets } from '../types';
import { toExercise, type ExerciseRow } from './exercises';

type PlanExerciseRow = Omit<ExerciseRow, 'id'> & {
  row_id: number; day_index: number; order_index: number; exercise_id: string;
  target_sets: number; target_reps_min: number; target_reps_max: number; target_weight_kg: number; weight_set_on: string | null;
};

/** Es gilt der zuletzt angelegte Plan. Ältere bleiben in der Datenbank, weil Logs auf sie verweisen. */
export async function getActivePlan(db: Db): Promise<Plan | null> {
  const plan = await db.getFirstAsync<{ plan_id: string; name: string; target_days_per_week: number; created_on: string | null }>(
    'SELECT * FROM workout_plans ORDER BY rowid DESC LIMIT 1', []);
  if (!plan) return null;

  const dayRows = await db.getAllAsync<{
    day_index: number; name: string; weekday: number | null; place: PlanDay['place']; activity: Activity | null; target_minutes: number | null;
  }>('SELECT * FROM plan_days WHERE plan_id = ? ORDER BY weekday, day_index', [plan.plan_id]);
  const rows = await db.getAllAsync<PlanExerciseRow>(
    `SELECT pe.id AS row_id, pe.day_index, pe.order_index, pe.exercise_id, pe.target_sets, pe.target_reps_min,
            pe.target_reps_max, pe.target_weight_kg, pe.weight_set_on, e.name, e.muscle_group, e.secondary_muscles, e.equipment,
            e.joint_stress, e.alternatives, e.avg_duration_min
     FROM plan_exercises pe JOIN exercises e ON e.id = pe.exercise_id
     WHERE pe.plan_id = ? ORDER BY pe.day_index, pe.order_index`, [plan.plan_id]);

  const days: PlanDay[] = dayRows.map((d) => ({
    dayIndex: d.day_index,
    name: d.name,
    weekday: d.weekday,
    place: d.place,
    cardio: d.activity && { activity: d.activity, minutes: d.target_minutes ?? 30 },
    exercises: rows.filter((r) => r.day_index === d.day_index).map((r) => ({
      id: r.row_id,
      dayIndex: r.day_index,
      orderIndex: r.order_index,
      targetSets: r.target_sets,
      targetRepsMin: r.target_reps_min,
      targetRepsMax: r.target_reps_max,
      targetWeightKg: r.target_weight_kg,
      weightSetOn: r.weight_set_on,
      exercise: toExercise({ ...r, id: r.exercise_id }),
    })),
  }));
  return { id: plan.plan_id, name: plan.name, targetDaysPerWeek: plan.target_days_per_week, createdOn: plan.created_on, days };
}

/** Legt einen Plan an und macht ihn damit zum aktiven. */
export async function createPlan(db: Db, planId: string, plan: NewPlan, today: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO workout_plans (plan_id, name, target_days_per_week, created_on) VALUES (?, ?, ?, ?)',
      [planId, plan.name, plan.days.length, today]);
    for (const [dayIndex, day] of plan.days.entries()) {
      await db.runAsync('INSERT INTO plan_days (plan_id, day_index, name, weekday, place, activity, target_minutes) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [planId, dayIndex, day.name, day.weekday ?? null, day.place ?? null, day.cardio?.activity ?? null, day.cardio?.minutes ?? null]);
      for (const [orderIndex, e] of day.exercises.entries()) {
        await db.runAsync(
          `INSERT INTO plan_exercises (plan_id, day_index, order_index, exercise_id, target_sets, target_reps_min, target_reps_max, target_weight_kg, weight_set_on)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [planId, dayIndex, orderIndex, e.exerciseId, e.targetSets, e.targetRepsMin, e.targetRepsMax, e.targetWeightKg, e.weightSetOn]);
      }
    }
  });
}

/** Legt ein Training auf einen anderen Wochentag. Ist er belegt, tauschen beide. */
export async function moveDay(db: Db, planId: string, dayIndex: number, weekday: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    const day = await db.getFirstAsync<{ weekday: number | null }>('SELECT weekday FROM plan_days WHERE plan_id = ? AND day_index = ?', [planId, dayIndex]);
    if (!day || day.weekday === null) return;
    await db.runAsync('UPDATE plan_days SET weekday = ? WHERE plan_id = ? AND weekday = ?', [day.weekday, planId, weekday]);
    await db.runAsync('UPDATE plan_days SET weekday = ? WHERE plan_id = ? AND day_index = ?', [weekday, planId, dayIndex]);
  });
}

export async function setCardioMinutes(db: Db, planId: string, dayIndex: number, minutes: number): Promise<void> {
  await db.runAsync('UPDATE plan_days SET target_minutes = ? WHERE plan_id = ? AND day_index = ? AND activity IS NOT NULL', [minutes, planId, dayIndex]);
}

export async function savePlanExercise(db: Db, id: number, exerciseId: string, t: Targets, today: string): Promise<void> {
  await db.runAsync(
    `UPDATE plan_exercises SET
       weight_set_on = CASE WHEN target_weight_kg <> ? OR exercise_id <> ? THEN ? ELSE weight_set_on END,
       exercise_id = ?, target_sets = ?, target_reps_min = ?, target_reps_max = ?, target_weight_kg = ?
     WHERE id = ?`,
    [t.targetWeightKg, exerciseId, today, exerciseId, t.targetSets, t.targetRepsMin, t.targetRepsMax, t.targetWeightKg, id]);
}

/** Tauscht eine Übung an allen Tagen des Plans, außer wo die neue schon steht. Die Zahl der Sätze bleibt je Tag gleich. */
export async function swapInPlan(db: Db, planId: string, fromId: string, toId: string, t: Targets, today: string): Promise<void> {
  await db.runAsync(
    `UPDATE plan_exercises SET exercise_id = ?, target_reps_min = ?, target_reps_max = ?, target_weight_kg = ?, weight_set_on = ?
     WHERE plan_id = ? AND exercise_id = ? AND NOT EXISTS (
       SELECT 1 FROM plan_exercises other WHERE other.plan_id = plan_exercises.plan_id AND other.day_index = plan_exercises.day_index AND other.exercise_id = ?)`,
    [toId, t.targetRepsMin, t.targetRepsMax, t.targetWeightKg, today, planId, fromId, toId]);
}

export async function addPlanExercise(db: Db, planId: string, dayIndex: number, exerciseId: string, t: Targets, today: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO plan_exercises (plan_id, day_index, order_index, exercise_id, target_sets, target_reps_min, target_reps_max, target_weight_kg, weight_set_on)
     SELECT ?, ?, COALESCE(MAX(order_index) + 1, 0), ?, ?, ?, ?, ?, ? FROM plan_exercises WHERE plan_id = ? AND day_index = ?`,
    [planId, dayIndex, exerciseId, t.targetSets, t.targetRepsMin, t.targetRepsMax, t.targetWeightKg, today, planId, dayIndex]);
}

export async function removePlanExercise(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM plan_exercises WHERE id = ?', [id]);
}
