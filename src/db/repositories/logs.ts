import { dayBefore } from '../../lib/format';
import type { Db, Eased, Joint, LastWorkout, LoggedSet, NewSet } from '../types';

interface LogRow {
  id: number; date: string; plan_id: string; day_index: number; exercise_id: string; set_number: number;
  weight_kg: number; reps: number; rir: number | null; pain_flag: string | null;
  eased: Eased | null;
}

const toSet = (r: LogRow): LoggedSet => ({
  id: r.id, date: r.date, planId: r.plan_id, dayIndex: r.day_index, exerciseId: r.exercise_id, setNumber: r.set_number,
  weightKg: r.weight_kg, reps: r.reps, rir: r.rir, painFlag: r.pain_flag as Joint | null, ...(r.eased && { eased: r.eased }),
});

export async function getSets(db: Db, date: string, planId: string, dayIndex: number): Promise<LoggedSet[]> {
  return (await db.getAllAsync<LogRow>(
    'SELECT * FROM workout_logs WHERE date = ? AND plan_id = ? AND day_index = ? ORDER BY exercise_id, set_number',
    [date, planId, dayIndex])).map(toSet);
}

/** Speichert einen Satz. Ein bereits protokollierter Satz mit derselben Nummer wird überschrieben, bleibt aber leicht oder normal. */
export async function saveSet(db: Db, s: NewSet): Promise<void> {
  await db.runAsync(
    `INSERT INTO workout_logs (date, plan_id, day_index, exercise_id, set_number, weight_kg, reps, rir, pain_flag, eased)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (date, plan_id, day_index, exercise_id, set_number)
     DO UPDATE SET weight_kg = excluded.weight_kg, reps = excluded.reps, rir = excluded.rir, pain_flag = excluded.pain_flag`,
    [s.date, s.planId, s.dayIndex, s.exerciseId, s.setNumber, s.weightKg, s.reps, s.rir, s.painFlag, s.eased ?? null]);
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
 * Übung an zwei Tagen verschiedene Ziele haben kann. Bewusst leichtere Tage zählen nur, wenn es keine anderen gibt.
 */
export async function getPreviousSets(db: Db, exerciseId: string, date: string, planId: string, dayIndex: number): Promise<LoggedSet[]> {
  return (await db.getAllAsync<LogRow>(
    `SELECT * FROM workout_logs WHERE exercise_id = ?1
       AND (date, plan_id, day_index) = (SELECT date, plan_id, day_index FROM workout_logs WHERE exercise_id = ?1 AND date < ?2
         ORDER BY eased IS NOT NULL, (plan_id = ?3 AND day_index = ?4) DESC, date DESC, id DESC LIMIT 1)
     ORDER BY set_number`, [exerciseId, date, planId, dayIndex])).map(toSet);
}

/** Sätze der Übung vom letzten Tag vor `date`, egal an welchem Trainingstag. Bewusst leichtere Tage zählen nicht. */
export async function getLatestSets(db: Db, exerciseId: string, date: string): Promise<LoggedSet[]> {
  return (await db.getAllAsync<LogRow>(
    `SELECT * FROM workout_logs WHERE exercise_id = ?1 AND eased IS NULL
       AND (date, plan_id, day_index) = (SELECT date, plan_id, day_index FROM workout_logs WHERE exercise_id = ?1 AND date < ?2 AND eased IS NULL
         ORDER BY date DESC, id DESC LIMIT 1)
     ORDER BY set_number`, [exerciseId, date])).map(toSet);
}

/** Sätze eines Plans, nach Datum und Satznummer. Von bewusst leichteren Tagen nur die mit Schmerzangabe. */
export async function getPlanLogs(db: Db, planId: string): Promise<LoggedSet[]> {
  return (await db.getAllAsync<LogRow>(`SELECT * FROM workout_logs WHERE plan_id = ? AND (pain_flag IS NOT NULL OR eased IS NULL) ORDER BY date, set_number`, [planId])).map(toSet);
}

/** Alle Sätze über alle Pläne, nach Datum. */
export async function getAllLogs(db: Db): Promise<LoggedSet[]> {
  return (await db.getAllAsync<LogRow>('SELECT * FROM workout_logs ORDER BY date, id', [])).map(toSet);
}

/** Gewicht und Tag des letzten Satzes je Übung über alle Pläne, zuletzt trainierte am Ende. Bewusst leichtere Tage stehen vorn und zählen nur ohne andere. */
export async function getLastWeights(db: Db): Promise<Record<string, { kg: number; date: string }>> {
  const rows = await db.getAllAsync<{ exercise_id: string; weight_kg: number; date: string }>(
    `SELECT exercise_id, weight_kg, date FROM workout_logs ORDER BY eased IS NULL, date, id`, []);
  const last = new Map<string, { kg: number; date: string }>();
  for (const r of rows) {
    last.delete(r.exercise_id);
    last.set(r.exercise_id, { kg: r.weight_kg, date: r.date });
  }
  return Object.fromEntries(last);
}

/** Normal trainierte Übungen, die zuletzt trainierte am Ende. Leichtere Tage und das Mini sagen nichts über die Stufe. */
export async function getTrained(db: Db): Promise<string[]> {
  return (await db.getAllAsync<{ exercise_id: string }>(
    'SELECT exercise_id FROM workout_logs WHERE eased IS NULL GROUP BY exercise_id ORDER BY MAX(date), MAX(id)', [])).map((r) => r.exercise_id);
}

// Sätze (`strength` 1) und abgeschlossene Ausdauertrainings (0) je Datum und Trainingstag, dazu jede eingetragene Bewegung (-1).
export const WORKOUTS = `
  SELECT date, plan_id, day_index, COUNT(*) AS set_count, MAX(id) AS last_id, 1 AS strength, MIN(eased IS 'mini') AS mini FROM workout_logs GROUP BY date, plan_id, day_index
  UNION ALL
  SELECT date, plan_id, day_index, 0, id, 0, 0 FROM cardio_logs WHERE finished = 1
  UNION ALL
  SELECT date, '', -1, 0, id, -1, 0 FROM activities`;

/** Tage mit mindestens einem Satz, Ausdauertraining oder eingetragener Bewegung, `from` und `to` eingeschlossen. */
export async function getTrainedDates(db: Db, from: string, to: string): Promise<string[]> {
  return (await db.getAllAsync<{ date: string }>(
    `SELECT DISTINCT date FROM (${WORKOUTS}) WHERE date BETWEEN ? AND ? ORDER BY date`, [from, to])).map((r) => r.date);
}

/** Tag des letzten Trainings, über alle Pläne. */
export async function getLastTrained(db: Db): Promise<string | null> {
  return (await db.getFirstAsync<{ date: string | null }>(`SELECT MAX(date) AS date FROM (${WORKOUTS})`, []))?.date ?? null;
}

/** Tag des letzten Krafttrainings über alle Pläne. Ein Mini strengt kaum an und zählt hier nicht. */
export async function getLastStrength(db: Db, before: string): Promise<string | null> {
  return (await db.getFirstAsync<{ date: string | null }>(
    `SELECT MAX(date) AS date FROM workout_logs WHERE date < ? AND eased IS NOT 'mini'`, [before]))?.date ?? null;
}

/** Tage mit richtigem Krafttraining, `from` und `to` eingeschlossen. */
export async function countStrengthDays(db: Db, from: string, to: string): Promise<number> {
  return (await db.getFirstAsync<{ days: number }>(
    `SELECT COUNT(DISTINCT date) AS days FROM workout_logs WHERE date BETWEEN ? AND ? AND eased IS NOT 'mini'`, [from, to]))?.days ?? 0;
}

/** Letzte Einheit des Plans vor `date`. */
export async function getLastWorkout(db: Db, planId: string, date: string): Promise<LastWorkout | null> {
  const last = await db.getFirstAsync<{ date: string; day_index: number; set_count: number; mini: number }>(
    `SELECT date, day_index, set_count, mini FROM (${WORKOUTS}) WHERE plan_id = ? AND date < ?
     ORDER BY date DESC, strength DESC, last_id DESC LIMIT 1`, [planId, date]);
  return last && { date: last.date, dayIndex: last.day_index, setCount: last.set_count, mini: last.mini === 1 };
}

/** Zuletzt begonnenes Training des Plans. Ein Mini von früher zählt nicht, das volle Training kommt danach noch dran. Eine offene Uhr von heute oder gestern geht vor, am selben Tag dann Kraft. */
export async function getLastStarted(db: Db, planId: string, today: string): Promise<{ date: string; dayIndex: number; open: boolean } | null> {
  const last = await db.getFirstAsync<{ date: string; day_index: number; open: number }>(
    `SELECT date, day_index, (priority = 2 AND date >= ?2) AS open FROM (
       SELECT date, day_index, id, 1 AS priority FROM workout_logs WHERE plan_id = ?1 AND (eased IS NOT 'mini' OR date = ?3)
       UNION ALL
       SELECT date, day_index, id, CASE WHEN finished = 1 THEN 0 ELSE 2 END FROM cardio_logs WHERE plan_id = ?1)
     ORDER BY open DESC, date DESC, priority DESC, id DESC LIMIT 1`, [planId, dayBefore(today), today]);
  return last && { date: last.date, dayIndex: last.day_index, open: last.open === 1 };
}
