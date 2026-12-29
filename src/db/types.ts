export type Joint = 'shoulder' | 'elbow' | 'wrist' | 'lower_back' | 'hip' | 'knee' | 'ankle';
export type MuscleGroup =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'core';
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight';

/** Womit an einem Krafttag trainiert wird. */
export type Place = 'gym' | 'dumbbells' | 'none';
export type CardioPlace = 'gym' | 'home' | 'outside';
export type Activity = 'treadmill' | 'rower' | 'elliptical' | 'gym_bike' | 'home_bike' | 'running' | 'cycling' | 'walking';

export type Goal = 'muscle' | 'strength' | 'fitness';
export type Experience = 'beginner' | 'returning' | 'advanced';
/** `unspecified` heißt: gefragt, aber keine Angabe. */
export type Sex = 'female' | 'male' | 'unspecified';
/** Bewegung im Alltag, ohne Training. */
export type Everyday = 'sitting' | 'mixed' | 'standing';

/** Angaben zur Person. `null` heißt: noch nicht angegeben. */
export interface Profile {
  goal: Goal | null;
  experience: Experience | null;
  /** Eine leere Liste heißt: keine Beschwerden. */
  joints: Joint[] | null;
  heightCm: number | null;
  birthYear: number | null;
  sex: Sex | null;
  everyday: Everyday | null;
}

export interface BodyWeight {
  date: string;
  kg: number;
}

/** Eine vergangene Einheit. An Ausdauertagen steht die Dauer in `seconds`, sonst ist sie `null`. */
export interface PastWorkout {
  date: string;
  planId: string;
  dayIndex: number;
  name: string;
  setCount: number;
  seconds: number | null;
  distanceKm: number | null;
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment;
  jointStress: Joint[];
  alternatives: string[];
  avgDurationMin: number;
}

export interface Targets {
  targetSets: number;
  targetRepsMin: number;
  targetRepsMax: number;
  targetWeightKg: number;
}

export interface PlanExercise extends Targets {
  id: number;
  dayIndex: number;
  orderIndex: number;
  weightSetOn: string | null;
  /** Heute schon trainiert, steht aber nach einem Tausch nicht mehr im Training. */
  replaced?: true;
  exercise: Exercise;
}

export interface LastWorkout {
  date: string;
  dayIndex: number;
  setCount: number;
}

export interface Cardio {
  activity: Activity;
  minutes: number;
}

export interface PlanDay {
  dayIndex: number;
  name: string;
  /** 0 = Montag. `null` in Plänen ohne feste Wochentage. */
  weekday: number | null;
  place: Place | CardioPlace | null;
  /** Nur an Ausdauertagen. Sie haben keine Übungen. */
  cardio: Cardio | null;
  exercises: PlanExercise[];
}

/** Ein Ausdauertraining. Die Uhr läuft, solange `runningSince` (Millisekunden) gesetzt ist. */
export interface CardioLog {
  date: string;
  planId: string;
  dayIndex: number;
  activity: Activity;
  /** Gestoppte Zeit ohne den laufenden Abschnitt. */
  seconds: number;
  runningSince: number | null;
  distanceKm: number | null;
  finished: boolean;
}

export interface Plan {
  id: string;
  name: string;
  targetDaysPerWeek: number;
  /** Unbekannt bei Plänen aus älteren Versionen. */
  createdOn: string | null;
  days: PlanDay[];
}

/** Bekanntes Gewicht einer Übung. `setOn` nur, wenn es nach der letzten Einheit im Plan gesetzt wurde. */
export interface KnownWeight {
  kg: number;
  setOn: string | null;
}

export interface NewPlan {
  name: string;
  days: {
    name: string;
    weekday?: number;
    place?: Place | CardioPlace;
    cardio?: Cardio;
    exercises: (Targets & { exerciseId: string; weightSetOn: string | null })[];
  }[];
}

export interface NewSet {
  date: string; // lokales Datum, YYYY-MM-DD
  planId: string;
  dayIndex: number;
  exerciseId: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  rir: number | null;
  painFlag: Joint | null;
}

export interface LoggedSet extends NewSet {
  id: number;
}

/** Eine Planänderung. Die Typen entsprechen `action_type` in `plan_suggestions`. */
export type SuggestionChange =
  | { type: 'adjust_weight'; fromKg: number; toKg: number }
  | { type: 'adjust_volume'; targetSets: number; targetRepsMin: number; targetRepsMax: number }
  | { type: 'swap_exercise'; toExerciseId: string; targets: Targets };

export interface NewSuggestion {
  planId: string;
  dayIndex: number;
  exerciseId: string;
  rule: 'pain' | 'progress' | 'too_heavy' | 'plateau';
  /** Datum der Einheit, auf der der Vorschlag beruht. */
  basis: string;
  change: SuggestionChange;
  reason: string;
}

export interface Suggestion extends NewSuggestion {
  id: number;
  status: 'pending' | 'accepted' | 'rejected';
}

/** Geänderte Satzzahl. Sie gilt nur, solange an dieser Stelle eine Übung aus `exerciseIds` steht. */
export interface DaySets { itemId: number; exerciseIds: string[]; targetSets: number }
/** Eine Anpassung, die nur für einen Tag gilt. `itemId` ist die Zeile in `plan_exercises`, 0 Sätze heißt auslassen. */
export type DayChange =
  | { type: 'swap_exercise'; itemId: number; fromExerciseId: string; toExerciseId: string; targets: Targets }
  | { type: 'shorten_workout'; sets: DaySets[] };

/** Der Teil von expo-sqlite, den die Repositories brauchen. Tests nutzen node:sqlite dahinter. */
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: (string | number | null)[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: (string | number | null)[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: (string | number | null)[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
