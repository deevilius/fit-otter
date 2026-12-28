import { openDatabaseAsync } from 'expo-sqlite';
import { migrate } from './schema';
import { seed } from './seed';
import type { Db } from './types';

let ready: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  ready ??= open().catch((error) => {
    ready = null; // nächster Versuch darf neu öffnen
    throw error;
  });
  return ready;
}

async function open(): Promise<Db> {
  const db = await openDatabaseAsync('fitness.db');
  await migrate(db);
  await seed(db);
  return db;
}
