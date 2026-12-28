import { DatabaseSync } from 'node:sqlite';
import type { Db } from '../src/db/types';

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
