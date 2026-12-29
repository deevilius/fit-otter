import { dayBefore } from '../../lib/format';
import type { Db, Joint, LastWorkout, LoggedSet, NewSet } from '../types';

interface LogRow {
  id: number; date: string; plan_id: string; day_index: number; exercise_id: string; set_number: number;
  weight_kg: number; reps: number; rir: number | null; pain_flag: string | null;
}

const toSet = (r: LogRow): LoggedSet => ({
  id: r.id, date: r.date, planId: r.plan_id, dayIndex: r.day_index, exerciseId: r.exercise_id, setNumber: r.set_number,
  weightKg: r.weight_kg, reps: r.reps, rir: r.rir, painFlag: r.pain_flag as Joint | null,
});

export async function getSets(db: Db, date: string, planId: string, dayIndex: number): Promise<LoggedSet[]> {
  return (await db.getAllAsync<LogRow>(
    'SELECT * FROM workout_logs WHERE date = ? AND plan_id = ? AND day_index = ? ORDER BY exercise_id, set_number',
    [date, planId, dayIndex])).map(toSet);
}

/** Speichert einen Satz. Ein bereits protokollierter Satz mit derselben Nummer wird überschrieben. */
export async function saveSet(db: Db, s: NewSet): Promise<void> {
  await db.runAsync(
    `INSERT INTO workout_logs (date, plan_id, day_index, exercise_id, set_number, weight_kg, reps, rir, pain_flag)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (date, plan_id, day_index, exercise_id, set_number)
     DO UPDATE SET weight_kg = excluded.weight_kg, reps = excluded.reps, rir = excluded.rir, pain_flag = excluded.pain_flag`,
    [s.date, s.planId, s.dayIndex, s.exerciseId, s.setNumber, s.weightKg, s.reps, s.rir, s.painFlag]);
}

export async function deleteSet(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM workout_logs WHERE id = ?', [id]);
}

export async function setPainFlag(
  db: Db, date: string, planId: string, dayIndex: number, exerciseId: string, pain: Joint | null,
): Promise<void> {
  await db.runAsync(
    'UPDATE workout_logs SET pain_flag = ? WHERE date = ? AND plan_id = ? AND day_index = ? AND exercise_id = ?',
    [pain, date, planId, dayIndex, exerciseId]);
}

/** Setzt die Anstrengung für alle Sätze einer Übung an diesem Tag. */
export async function setEffort(db: Db, date: string, planId: string, dayIndex: number, exerciseId: string, rir: number): Promise<void> {
  await db.runAsync(
    'UPDATE workout_logs SET rir = ? WHERE date = ? AND plan_id = ? AND day_index = ? AND exercise_id = ?',
    [rir, date, planId, dayIndex, exerciseId]);
}

/**
 * Alle Sätze der letzten Einheit vor `date`, in der die Übung vorkam. Derselbe Trainingstag geht vor, weil dieselbe
 * Übung an zwei Tagen verschiedene Ziele haben kann.
 */
export async function getPreviousSets(db: Db, exerciseId: string, date: string, planId: string, dayIndex: number): Promise<LoggedSet[]> {
  return (await db.getAllAsync<LogRow>(
    `SELECT * FROM workout_logs WHERE exercise_id = ?1
       AND (date, plan_id, day_index) = (SELECT date, plan_id, day_index FROM workout_logs WHERE exercise_id = ?1 AND date < ?2
         ORDER BY (plan_id = ?3 AND day_index = ?4) DESC, date DESC, id DESC LIMIT 1)
     ORDER BY set_number`, [exerciseId, date, planId, dayIndex])).map(toSet);
}

/** Alle Sätze eines Plans, nach Datum und Satznummer. */
export async function getPlanLogs(db: Db, planId: string): Promise<LoggedSet[]> {
  return (await db.getAllAsync<LogRow>('SELECT * FROM workout_logs WHERE plan_id = ? ORDER BY date, set_number', [planId])).map(toSet);
}

/** Alle Sätze über alle Pläne, nach Datum. */
export async function getAllLogs(db: Db): Promise<LoggedSet[]> {
  return (await db.getAllAsync<LogRow>('SELECT * FROM workout_logs ORDER BY date, id', [])).map(toSet);
}

/** Gewicht und Tag des letzten Satzes je Übung, über alle Pläne. */
export async function getLastWeights(db: Db): Promise<Record<string, { kg: number; date: string }>> {
  const rows = await db.getAllAsync<{ exercise_id: string; weight_kg: number; date: string }>(
    'SELECT exercise_id, weight_kg, date FROM workout_logs ORDER BY date, id', []);
  return Object.fromEntries(rows.map((r) => [r.exercise_id, { kg: r.weight_kg, date: r.date }]));
}

// Sätze und abgeschlossene Ausdauertrainings, je Datum und Trainingstag eine Zeile.
export const WORKOUTS = `
  SELECT date, plan_id, day_index, COUNT(*) AS set_count, MAX(id) AS last_id, 1 AS strength FROM workout_logs GROUP BY date, plan_id, day_index
  UNION ALL
  SELECT date, plan_id, day_index, 0, id, 0 FROM cardio_logs WHERE finished = 1`;

/** Tage mit mindestens einem Satz oder Ausdauertraining, `from` und `to` eingeschlossen. */
export async function getTrainedDates(db: Db, from: string, to: string): Promise<string[]> {
  return (await db.getAllAsync<{ date: string }>(
    `SELECT DISTINCT date FROM (${WORKOUTS}) WHERE date BETWEEN ? AND ? ORDER BY date`, [from, to])).map((r) => r.date);
}

/** Tag des letzten Trainings, über alle Pläne. */
export async function getLastTrained(db: Db): Promise<string | null> {
  return (await db.getFirstAsync<{ date: string | null }>(`SELECT MAX(date) AS date FROM (${WORKOUTS})`, []))?.date ?? null;
}

/** Trainingstage des Plans, die von `from` bis `to` trainiert wurden. */
export async function getDoneDays(db: Db, planId: string, from: string, to: string): Promise<number[]> {
  return (await db.getAllAsync<{ day_index: number }>(
    `SELECT DISTINCT day_index FROM (${WORKOUTS}) WHERE plan_id = ? AND date BETWEEN ? AND ? ORDER BY day_index`, [planId, from, to])).map((r) => r.day_index);
}

/** Letzte Einheit des Plans vor `date`. */
export async function getLastWorkout(db: Db, planId: string, date: string): Promise<LastWorkout | null> {
  const last = await db.getFirstAsync<{ date: string; day_index: number; set_count: number }>(
    `SELECT date, day_index, set_count FROM (${WORKOUTS}) WHERE plan_id = ? AND date < ?
     ORDER BY date DESC, strength DESC, last_id DESC LIMIT 1`, [planId, date]);
  return last && { date: last.date, dayIndex: last.day_index, setCount: last.set_count };
}

/** Zuletzt begonnenes Training des Plans. Eine offene Uhr von heute oder gestern geht vor, am selben Tag dann Kraft. */
export async function getLastStarted(db: Db, planId: string, today: string): Promise<{ date: string; dayIndex: number; open: boolean } | null> {
  const last = await db.getFirstAsync<{ date: string; day_index: number; open: number }>(
    `SELECT date, day_index, (priority = 2 AND date >= ?2) AS open FROM (
       SELECT date, day_index, id, 1 AS priority FROM workout_logs WHERE plan_id = ?1
       UNION ALL
       SELECT date, day_index, id, CASE WHEN finished = 1 THEN 0 ELSE 2 END FROM cardio_logs WHERE plan_id = ?1)
     ORDER BY open DESC, date DESC, priority DESC, id DESC LIMIT 1`, [planId, dayBefore(today)]);
  return last && { date: last.date, dayIndex: last.day_index, open: last.open === 1 };
}
