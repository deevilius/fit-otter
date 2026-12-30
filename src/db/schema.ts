import type { Db } from './types';

// Jeder Eintrag hebt PRAGMA user_version um eins. Ausgelieferte Einträge nie ändern, nur anhängen.
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE exercises (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    muscle_group TEXT NOT NULL,
    secondary_muscles TEXT NOT NULL DEFAULT '[]',
    equipment TEXT NOT NULL,
    joint_stress TEXT NOT NULL DEFAULT '[]',
    alternatives TEXT NOT NULL DEFAULT '[]',
    avg_duration_min INTEGER NOT NULL
  );
  CREATE TABLE workout_plans (
    plan_id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    target_days_per_week INTEGER NOT NULL
  );
  CREATE TABLE plan_days (
    plan_id TEXT NOT NULL REFERENCES workout_plans(plan_id) ON DELETE CASCADE,
    day_index INTEGER NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (plan_id, day_index)
  );
  CREATE TABLE plan_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_id TEXT NOT NULL,
    day_index INTEGER NOT NULL,
    order_index INTEGER NOT NULL,
    exercise_id TEXT NOT NULL REFERENCES exercises(id),
    target_sets INTEGER NOT NULL,
    target_reps_min INTEGER NOT NULL,
    target_reps_max INTEGER NOT NULL,
    target_weight_kg REAL NOT NULL,
    UNIQUE (plan_id, day_index, exercise_id),
    FOREIGN KEY (plan_id, day_index) REFERENCES plan_days(plan_id, day_index) ON DELETE CASCADE
  );
  CREATE TABLE workout_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    day_index INTEGER NOT NULL,
    exercise_id TEXT NOT NULL REFERENCES exercises(id),
    set_number INTEGER NOT NULL,
    weight_kg REAL NOT NULL,
    reps INTEGER NOT NULL,
    rir INTEGER,
    pain_flag TEXT,
    UNIQUE (date, plan_id, day_index, exercise_id, set_number)
  );
  CREATE INDEX idx_logs_exercise_date ON workout_logs (exercise_id, date);
  CREATE TABLE plan_suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL,
    action_type TEXT NOT NULL CHECK (action_type IN ('swap_exercise', 'adjust_weight', 'adjust_volume', 'shorten_workout')),
    payload_json TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected'))
  );
  `,
  // Tag, an dem das Zielgewicht zuletzt von Hand gesetzt wurde. Es gilt dann vor dem Gewicht der letzten Einheit.
  `ALTER TABLE plan_exercises ADD COLUMN weight_set_on TEXT;`,
  // Anpassungen, die nur an einem Tag gelten. Der Plan bleibt dabei unverändert.
  `
  CREATE TABLE day_changes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    day_index INTEGER NOT NULL,
    change_json TEXT NOT NULL
  );
  CREATE INDEX idx_day_changes ON day_changes (date, plan_id, day_index);
  `,
  // Feste Wochentage (0 = Montag) und Ausdauertage. Ohne Wochentag bleibt der Plan eine Abfolge.
  // `running_since` ist der Start der laufenden Uhr in Millisekunden, `seconds` die Zeit davor.
  `
  ALTER TABLE workout_plans ADD COLUMN created_on TEXT;
  ALTER TABLE plan_days ADD COLUMN weekday INTEGER;
  ALTER TABLE plan_days ADD COLUMN place TEXT;
  ALTER TABLE plan_days ADD COLUMN activity TEXT;
  ALTER TABLE plan_days ADD COLUMN target_minutes INTEGER;
  CREATE TABLE cardio_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    day_index INTEGER NOT NULL,
    activity TEXT NOT NULL,
    seconds INTEGER NOT NULL DEFAULT 0,
    running_since INTEGER,
    distance_km REAL,
    finished INTEGER NOT NULL DEFAULT 0,
    UNIQUE (date, plan_id, day_index)
  );
  `,
  // Angaben zur Person und Einstellungen, je genau eine Zeile. Alles im Profil ist freiwillig.
  `
  CREATE TABLE profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    goal TEXT,
    experience TEXT,
    joints TEXT,
    height_cm REAL,
    birth_year INTEGER,
    sex TEXT,
    everyday TEXT
  );
  INSERT INTO profile (id) VALUES (1);
  CREATE TABLE body_weights (
    date TEXT PRIMARY KEY NOT NULL,
    weight_kg REAL NOT NULL
  );
  CREATE TABLE settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    rest_seconds INTEGER NOT NULL DEFAULT 90
  );
  INSERT INTO settings (id) VALUES (1);
  `,
  // Suche nach Updates der App: eingeschaltet, zuletzt gesucht am, gefundenes Update als JSON, mit „Später“ ausgeblendeter versionCode.
  `
  ALTER TABLE settings ADD COLUMN update_check INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE settings ADD COLUMN update_checked_on TEXT;
  ALTER TABLE settings ADD COLUMN update_found TEXT;
  ALTER TABLE settings ADD COLUMN update_dismissed INTEGER;
  `,
  // Übungen, die jemand kennengelernt hat. Was schon trainiert wurde, gilt als bekannt.
  `
  CREATE TABLE learned_exercises (
    exercise_id TEXT PRIMARY KEY NOT NULL REFERENCES exercises(id),
    learned_on TEXT NOT NULL
  );
  INSERT INTO learned_exercises (exercise_id, learned_on) SELECT exercise_id, MIN(date) FROM workout_logs GROUP BY exercise_id;
  `,
  // Bewegung neben dem Plan, zum Beispiel ein Spaziergang.
  `
  CREATE TABLE activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    activity TEXT NOT NULL,
    minutes INTEGER NOT NULL
  );
  CREATE INDEX idx_activities_date ON activities (date);
  `,
  // Sätze an einem bewusst leichteren Tag ('lighter') oder aus dem 5-Minuten-Mini ('mini').
  `ALTER TABLE workout_logs ADD COLUMN eased TEXT;`,
  // Antworten aus dem Onboarding. Wer die App schon benutzt, durchläuft es einmal neu.
  `
  ALTER TABLE profile ADD COLUMN why TEXT;
  ALTER TABLE profile ADD COLUMN venue TEXT;
  ALTER TABLE profile ADD COLUMN dumbbells INTEGER;
  ALTER TABLE profile ADD COLUMN minutes INTEGER;
  ALTER TABLE settings ADD COLUMN onboarded INTEGER NOT NULL DEFAULT 0;
  `,
  // Taros Weltreise: Wochen mit geschafftem Wochenziel (Montag), angesehene Postkarten und Outfits, und was Taro trägt.
  // Den Ort berechnet die App aus den Trainingstagen.
  `
  CREATE TABLE reached_weeks (week TEXT PRIMARY KEY NOT NULL);
  ALTER TABLE settings ADD COLUMN seen_stops INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE settings ADD COLUMN seen_outfits INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE settings ADD COLUMN outfit TEXT;
  `,
  // Stimme im Training und Erinnerungen ans Wochenziel. NULL heißt: noch nicht gefragt.
  `
  ALTER TABLE settings ADD COLUMN voice INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE settings ADD COLUMN remind INTEGER;
  `,
  // Mehrere Wünsche auf einmal, als JSON-Liste. Die alte Spalte `why` wird nicht mehr gelesen.
  `
  ALTER TABLE profile ADD COLUMN whys TEXT;
  UPDATE profile SET whys = '["' || why || '"]' WHERE why IS NOT NULL;
  `,
  // Kurzhanteln zu Hause, je Hand in kg als JSON-Liste. NULL heißt: nicht gefragt.
  `ALTER TABLE profile ADD COLUMN dumbbell_kg TEXT;`,
  // Stand des laufenden Trainings (Pause, offene Frage, zusätzliche Sätze) als JSON, damit er einen Neustart übersteht.
  `ALTER TABLE settings ADD COLUMN workout_view TEXT;`,
  // Seit alle Übungen eine Anleitung haben: Was schon trainiert wurde, stellt die App nicht noch einmal als neu vor.
  `INSERT OR IGNORE INTO learned_exercises (exercise_id, learned_on) SELECT exercise_id, MIN(date) FROM workout_logs GROUP BY exercise_id;`,
];

export async function migrate(db: Db): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
