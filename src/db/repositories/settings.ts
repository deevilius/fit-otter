import { REST_SECONDS } from '../../lib/workout';
import type { Db } from '../types';

export async function getRestSeconds(db: Db): Promise<number> {
  const row = await db.getFirstAsync<{ rest_seconds: number }>('SELECT rest_seconds FROM settings WHERE id = 1', []);
  return row?.rest_seconds ?? REST_SECONDS;
}

export async function setRestSeconds(db: Db, seconds: number): Promise<void> {
  await db.runAsync('UPDATE settings SET rest_seconds = ? WHERE id = 1', [seconds]);
}
