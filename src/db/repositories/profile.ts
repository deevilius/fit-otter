import type { BodyWeight, Db, Everyday, Experience, Goal, Profile, Sex } from '../types';

interface ProfileRow {
  goal: Goal | null; experience: Experience | null; joints: string | null; height_cm: number | null; birth_year: number | null;
  sex: Sex | null; everyday: Everyday | null;
}

export const EMPTY_PROFILE: Profile = { goal: null, experience: null, joints: null, heightCm: null, birthYear: null, sex: null, everyday: null };

const COLUMN: Record<keyof Profile, keyof ProfileRow> = {
  goal: 'goal', experience: 'experience', joints: 'joints', heightCm: 'height_cm', birthYear: 'birth_year', sex: 'sex', everyday: 'everyday',
};

export async function getProfile(db: Db): Promise<Profile> {
  const r = await db.getFirstAsync<ProfileRow>('SELECT * FROM profile WHERE id = 1', []);
  if (!r) return EMPTY_PROFILE;
  return {
    goal: r.goal, experience: r.experience, joints: r.joints === null ? null : JSON.parse(r.joints), heightCm: r.height_cm,
    birthYear: r.birth_year, sex: r.sex, everyday: r.everyday,
  };
}

/** Ändert nur die übergebenen Angaben. */
export async function updateProfile(db: Db, patch: Partial<Profile>): Promise<void> {
  const keys = (Object.keys(COLUMN) as (keyof Profile)[]).filter((k) => patch[k] !== undefined);
  if (keys.length === 0) return;
  await db.runAsync(`UPDATE profile SET ${keys.map((k) => `${COLUMN[k]} = ?`).join(', ')} WHERE id = 1`,
    keys.map((k) => {
      const value = patch[k]!;
      return Array.isArray(value) ? JSON.stringify(value) : value;
    }));
}

/** Alle Gewichte, älteste zuerst. */
export async function getBodyWeights(db: Db): Promise<BodyWeight[]> {
  return db.getAllAsync<BodyWeight>('SELECT date, weight_kg AS kg FROM body_weights ORDER BY date', []);
}

export async function deleteBodyWeight(db: Db, date: string): Promise<void> {
  await db.runAsync('DELETE FROM body_weights WHERE date = ?', [date]);
}

/** Je Tag gilt der zuletzt eingetragene Wert. */
export async function saveBodyWeight(db: Db, date: string, kg: number): Promise<void> {
  await db.runAsync('INSERT INTO body_weights (date, weight_kg) VALUES (?, ?) ON CONFLICT (date) DO UPDATE SET weight_kg = excluded.weight_kg', [date, kg]);
}
