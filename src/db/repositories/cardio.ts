import { dayBefore } from '../../lib/format';
import type { Activity, CardioLog, Db } from '../types';

interface CardioRow {
  date: string; plan_id: string; day_index: number; activity: Activity; seconds: number; running_since: number | null; distance_km: number | null; finished: number;
}

/** Training von heute oder ein noch offenes von gestern, das über Mitternacht ging. */
export async function getCardio(db: Db, today: string, planId: string, dayIndex: number): Promise<CardioLog | null> {
  const r = await db.getFirstAsync<CardioRow>(
    `SELECT * FROM cardio_logs WHERE plan_id = ? AND day_index = ? AND (date = ? OR (date = ? AND finished = 0)) ORDER BY finished, date DESC LIMIT 1`,
    [planId, dayIndex, today, dayBefore(today)]);
  return r && {
    date: r.date, planId: r.plan_id, dayIndex: r.day_index, activity: r.activity, seconds: r.seconds, runningSince: r.running_since,
    distanceKm: r.distance_km, finished: r.finished === 1,
  };
}

/** Startet die Uhr oder lässt sie nach einer Pause weiterlaufen. Eine laufende Uhr bleibt unverändert. */
export async function startCardio(db: Db, date: string, planId: string, dayIndex: number, activity: Activity, now: number): Promise<void> {
  await db.runAsync(
    `INSERT INTO cardio_logs (date, plan_id, day_index, activity, running_since) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (date, plan_id, day_index) DO UPDATE SET running_since = COALESCE(running_since, excluded.running_since) WHERE finished = 0`,
    [date, planId, dayIndex, activity, now]);
}

export async function pauseCardio(db: Db, date: string, planId: string, dayIndex: number, now: number): Promise<void> {
  await db.runAsync(
    `UPDATE cardio_logs SET seconds = seconds + MAX(0, CAST((? - running_since) / 1000 AS INTEGER)), running_since = NULL
     WHERE date = ? AND plan_id = ? AND day_index = ? AND running_since IS NOT NULL`, [now, date, planId, dayIndex]);
}

/** Länger läuft eine Uhr nur, wenn sie jemand vergessen hat. */
const MAX_OPEN_SECONDS = 3 * 60 * 60;

/** Schließt offene Trainings ab, bevor ihr Plan ersetzt wird. Danach käme niemand mehr an sie heran. */
export async function finishOpenCardio(db: Db, today: string, now: number): Promise<void> {
  const total = 'seconds + COALESCE(MIN(MAX(0, CAST((?1 - running_since) / 1000 AS INTEGER)), ?2), 0)';
  await db.runAsync(
    `UPDATE cardio_logs SET seconds = ${total}, running_since = NULL, finished = 1 WHERE finished = 0 AND date >= ?3 AND ${total} >= 60`,
    [now, MAX_OPEN_SECONDS, dayBefore(today)]);
}

/** Schließt das Training mit den bestätigten Werten ab, auch wenn die Uhr nie lief. */
export async function finishCardio(
  db: Db, date: string, planId: string, dayIndex: number, activity: Activity, seconds: number, distanceKm: number | null,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO cardio_logs (date, plan_id, day_index, activity, seconds, distance_km, finished) VALUES (?, ?, ?, ?, ?, ?, 1)
     ON CONFLICT (date, plan_id, day_index)
     DO UPDATE SET seconds = excluded.seconds, distance_km = excluded.distance_km, running_since = NULL, finished = 1`,
    [date, planId, dayIndex, activity, seconds, distanceKm]);
}

export async function deleteCardio(db: Db, date: string, planId: string, dayIndex: number): Promise<void> {
  await db.runAsync('DELETE FROM cardio_logs WHERE date = ? AND plan_id = ? AND day_index = ?', [date, planId, dayIndex]);
}
