import { ACTIVITY, MINI_NAME } from '../../lib/labels';
import type { Activity, Db, PastWorkout } from '../types';
import { WORKOUTS } from './logs';

/** Alle Einheiten aus allen Plänen, neueste zuerst. */
export async function getWorkouts(db: Db): Promise<PastWorkout[]> {
  const rows = await db.getAllAsync<{
    date: string; plan_id: string; day_index: number; name: string | null; set_count: number; mini: number; seconds: number | null; distance_km: number | null; activity: Activity | null;
  }>(
    `SELECT w.date, w.plan_id, w.day_index, w.set_count, w.mini, d.name, COALESCE(c.seconds, a.minutes * 60) AS seconds, c.distance_km, a.activity FROM (${WORKOUTS}) w
     LEFT JOIN plan_days d ON d.plan_id = w.plan_id AND d.day_index = w.day_index
     LEFT JOIN cardio_logs c ON w.strength = 0 AND c.id = w.last_id
     LEFT JOIN activities a ON w.strength = -1 AND a.id = w.last_id
     ORDER BY w.date DESC, w.strength DESC, w.last_id DESC`, []);
  return rows.map((r) => ({
    date: r.date, planId: r.plan_id, dayIndex: r.day_index, name: r.mini ? MINI_NAME : r.name ?? (r.activity ? ACTIVITY[r.activity] : 'Training'), setCount: r.set_count, seconds: r.seconds, distanceKm: r.distance_km,
  }));
}
