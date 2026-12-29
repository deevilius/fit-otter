import type { Db } from '../types';

export async function getLearned(db: Db): Promise<string[]> {
  return (await db.getAllAsync<{ exercise_id: string }>('SELECT exercise_id FROM learned_exercises', [])).map((r) => r.exercise_id);
}

export async function markLearned(db: Db, exerciseId: string, today: string): Promise<void> {
  await db.runAsync('INSERT INTO learned_exercises (exercise_id, learned_on) VALUES (?, ?) ON CONFLICT (exercise_id) DO NOTHING', [exerciseId, today]);
}
