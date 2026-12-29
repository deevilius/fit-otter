import { DatabaseSync } from 'node:sqlite';
import type { Db, NewSet } from '../src/db/types';

export function memoryDb(): Db {
  const raw = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql) => raw.exec(sql),
    runAsync: async (sql, p) => raw.prepare(sql).run(...p),
    getAllAsync: async <T>(sql: string, p: (string | number | null)[]) => raw.prepare(sql).all(...p) as T[],
    getFirstAsync: async <T>(sql: string, p: (string | number | null)[]) => (raw.prepare(sql).get(...p) as T) ?? null,
    withTransactionAsync: async (task) => {
      raw.exec('BEGIN');
      try { await task(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; }
    },
  };
}

/** Satz, wie ihn frühere Versionen gespeichert haben. `saveSet` kennt nur das neueste Schema. */
export const saveOldSet = (db: Db, s: NewSet) => db.runAsync(
  'INSERT INTO workout_logs (date, plan_id, day_index, exercise_id, set_number, weight_kg, reps, rir, pain_flag) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  [s.date, s.planId, s.dayIndex, s.exerciseId, s.setNumber, s.weightKg, s.reps, s.rir, s.painFlag]);
