import type { Activity, Db, Movement } from '../types';

export async function addActivity(db: Db, date: string, activity: Activity, minutes: number): Promise<void> {
  await db.runAsync('INSERT INTO activities (date, activity, minutes) VALUES (?, ?, ?)', [date, activity, minutes]);
}

export async function deleteActivity(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM activities WHERE id = ?', [id]);
}

/** Eingetragene Bewegung und abgeschlossene Ausdauertrainings, `from` und `to` eingeschlossen, älteste zuerst. */
export async function getMovement(db: Db, from: string, to: string): Promise<Movement[]> {
  return db.getAllAsync<Movement>(
    `SELECT id, date, activity, minutes FROM activities WHERE date BETWEEN ?1 AND ?2
     UNION ALL
     SELECT NULL, date, activity, seconds / 60.0 FROM cardio_logs WHERE finished = 1 AND date BETWEEN ?1 AND ?2
     ORDER BY date, id`, [from, to]);
}
