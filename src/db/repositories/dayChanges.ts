import type { DayChange, Db } from '../types';

/** Anpassungen für einen Trainingstag an einem Datum, in der Reihenfolge, in der sie gelten. */
export async function getDayChanges(db: Db, date: string, planId: string, dayIndex: number): Promise<DayChange[]> {
  return (await db.getAllAsync<{ change_json: string }>(
    'SELECT change_json FROM day_changes WHERE date = ? AND plan_id = ? AND day_index = ? ORDER BY id', [date, planId, dayIndex]))
    .map((r) => JSON.parse(r.change_json));
}

export async function addDayChanges(db: Db, date: string, planId: string, dayIndex: number, changes: DayChange[]): Promise<void> {
  await db.withTransactionAsync(() => insertAll(db, date, planId, dayIndex, changes));
}

async function insertAll(db: Db, date: string, planId: string, dayIndex: number, changes: DayChange[]): Promise<void> {
  for (const change of changes) {
    await db.runAsync('INSERT INTO day_changes (date, plan_id, day_index, change_json) VALUES (?, ?, ?, ?)',
      [date, planId, dayIndex, JSON.stringify(change)]);
  }
}

/** Ersetzt alle Anpassungen des Tages. */
export async function replaceDayChanges(db: Db, date: string, planId: string, dayIndex: number, changes: DayChange[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    await clearDayChanges(db, date, planId, dayIndex);
    await insertAll(db, date, planId, dayIndex, changes);
  });
}

export async function clearDayChanges(db: Db, date: string, planId: string, dayIndex: number): Promise<void> {
  await db.runAsync('DELETE FROM day_changes WHERE date = ? AND plan_id = ? AND day_index = ?', [date, planId, dayIndex]);
}

/** Der Trainingstag, für den heute zuletzt ein gemeinsames Training übernommen wurde. */
export async function getSharedDay(db: Db, date: string, planId: string): Promise<number | null> {
  const rows = await db.getAllAsync<{ day_index: number; change_json: string }>(
    'SELECT day_index, change_json FROM day_changes WHERE date = ? AND plan_id = ? ORDER BY id DESC', [date, planId]);
  return rows.find((r) => (JSON.parse(r.change_json) as DayChange).type === 'shared')?.day_index ?? null;
}
