import { REST_SECONDS } from '../../lib/workout';
import type { Db } from '../types';

export async function getRestSeconds(db: Db): Promise<number> {
  const row = await db.getFirstAsync<{ rest_seconds: number }>('SELECT rest_seconds FROM settings WHERE id = 1', []);
  return row?.rest_seconds ?? REST_SECONDS;
}

export async function setRestSeconds(db: Db, seconds: number): Promise<void> {
  await db.runAsync('UPDATE settings SET rest_seconds = ? WHERE id = 1', [seconds]);
}

/** Ist das Onboarding abgeschlossen? */
export async function getOnboarded(db: Db): Promise<boolean> {
  return (await db.getFirstAsync<{ onboarded: number }>('SELECT onboarded FROM settings WHERE id = 1', []))?.onboarded === 1;
}

export async function setOnboarded(db: Db): Promise<void> {
  await db.runAsync('UPDATE settings SET onboarded = 1 WHERE id = 1', []);
}

/** Erinnerungen ans Wochenziel. Null, solange niemand gefragt wurde. */
export async function getRemind(db: Db): Promise<boolean | null> {
  const row = await db.getFirstAsync<{ remind: number | null }>('SELECT remind FROM settings WHERE id = 1', []);
  return row?.remind == null ? null : row.remind === 1;
}

export async function setRemind(db: Db, on: boolean): Promise<void> {
  await db.runAsync('UPDATE settings SET remind = ? WHERE id = 1', [on ? 1 : 0]);
}

/** Stand des laufenden Trainings als JSON. */
export async function getWorkoutView(db: Db): Promise<string | null> {
  return (await db.getFirstAsync<{ workout_view: string | null }>('SELECT workout_view FROM settings WHERE id = 1', []))?.workout_view ?? null;
}

export async function saveWorkoutView(db: Db, view: string): Promise<void> {
  await db.runAsync('UPDATE settings SET workout_view = ? WHERE id = 1', [view]);
}

export interface UpdateSettings {
  /** Von selbst nach Updates suchen. */
  check: boolean;
  checkedOn: string | null;
  /** Zuletzt gefundenes Update als JSON, damit der Hinweis einen Neustart übersteht. */
  found: string | null;
  /** versionCode, den die Person mit „Später“ ausgeblendet hat. */
  dismissed: number | null;
}

export async function getUpdateSettings(db: Db): Promise<UpdateSettings> {
  const row = await db.getFirstAsync<{ update_check: number; update_checked_on: string | null; update_found: string | null; update_dismissed: number | null }>(
    'SELECT update_check, update_checked_on, update_found, update_dismissed FROM settings WHERE id = 1', []);
  return { check: row?.update_check !== 0, checkedOn: row?.update_checked_on ?? null, found: row?.update_found ?? null, dismissed: row?.update_dismissed ?? null };
}

export async function setUpdateCheck(db: Db, check: boolean): Promise<void> {
  await db.runAsync('UPDATE settings SET update_check = ? WHERE id = 1', [check ? 1 : 0]);
}

export async function saveUpdateSearch(db: Db, date: string, found: string | null): Promise<void> {
  await db.runAsync('UPDATE settings SET update_checked_on = ?, update_found = ? WHERE id = 1', [date, found]);
}

/** Merkt sich eine Suche ohne brauchbares Ergebnis. Ein früher gefundenes Update bleibt stehen. */
export async function markUpdateSearch(db: Db, date: string): Promise<void> {
  await db.runAsync('UPDATE settings SET update_checked_on = ? WHERE id = 1', [date]);
}

export async function dismissUpdate(db: Db, versionCode: number): Promise<void> {
  await db.runAsync('UPDATE settings SET update_dismissed = ? WHERE id = 1', [versionCode]);
}
