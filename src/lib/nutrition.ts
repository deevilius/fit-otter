import type { Activity, Everyday, Plan, Profile } from '../db/types';

// Quellen stehen in docs/entwicklung.md unter „Ernährung“.

/** Energiebedarf im Alltag als Vielfaches des Grundumsatzes (PAL der DGE). */
const PAL: Record<Everyday, number> = { sitting: 1.4, mixed: 1.6, standing: 1.8 };
/** Energieverbrauch als Vielfaches des Verbrauchs in Ruhe (MET). */
const STRENGTH_MET = 3.5;
const MET: Record<Activity, number> = {
  treadmill: 7.5, running: 7.5, rower: 5, elliptical: 5, gym_bike: 6.8, home_bike: 6.8, cycling: 7, walking: 4.8,
};

/** Unter diesem BMI rechnet die App kein Minus, damit niemand ins Untergewicht rutscht. */
const MIN_BMI_FOR_DEFICIT = 20;
/** So weit zieht die App höchstens ab. Wer ohnehin weniger braucht, bekommt kein Minus. */
const MIN_KCAL_WITH_DEFICIT = 1500;
/** Ab diesem Alter gehört Abnehmen in ärztliche Begleitung, weil dabei leicht Muskeln verloren gehen. */
const SENIOR_AGE = 65;
const UNDERWEIGHT_BMI = 18.5;
/** Beim Eiweiß zählt höchstens das Gewicht bei diesem BMI, weil Körperfett kaum Eiweiß braucht. */
const MAX_BMI_FOR_PROTEIN = 30;

export type MissingField = 'heightCm' | 'weight' | 'birthYear' | 'sex' | 'everyday';
export type Needs =
  | { status: 'missing'; fields: MissingField[] }
  | { status: 'minor' }
  | { status: 'ok'; kcal: number; proteinG: number; /** Training im Schnitt pro Tag. */ trainingKcal: number; deficitKcal: number; strength: boolean; underweight: boolean };

/** Verbrauch durch das Training pro Woche, ohne den Teil, den der Körper auch in Ruhe braucht. */
function weeklyTrainingKcal(plan: Plan, kg: number): number {
  const total = plan.days.reduce((sum, d) => {
    const [met, minutes] = d.cardio ? [MET[d.cardio.activity], d.cardio.minutes]
      : [STRENGTH_MET, d.exercises.reduce((m, e) => m + e.exercise.avgDurationMin, 0)];
    return sum + (met - 1) * kg * (minutes / 60);
  }, 0);
  return plan.days.length === 0 ? 0 : total * (plan.targetDaysPerWeek / plan.days.length);
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

/** Grobe Richtwerte pro Tag aus Profil und Trainingsplan. */
export function dailyNeeds(profile: Profile, kg: number | null, plan: Plan, today: string): Needs {
  const { heightCm, birthYear, sex, everyday, goal } = profile;
  const age = birthYear === null ? null : Number(today.slice(0, 4)) - birthYear;
  // Bekannt ist nur das Jahr. Wer dieses Jahr 18 wird, kann noch 17 sein.
  if (age !== null && age <= 18) return { status: 'minor' };
  if (heightCm === null || kg === null || age === null || sex === null || everyday === null) {
    const given = { heightCm, weight: kg, birthYear, sex, everyday };
    return { status: 'missing', fields: (Object.keys(given) as MissingField[]).filter((k) => given[k] === null) };
  }

  const resting = 10 * kg + 6.25 * heightCm - 5 * age + { male: 5, female: -161, unspecified: -78 }[sex];
  const trainingKcal = weeklyTrainingKcal(plan, kg) / 7;
  const need = resting * PAL[everyday] + trainingKcal;
  const squared = (heightCm / 100) ** 2;
  // Höchstens 15 %, damit bleibt der Wert immer über dem Grundumsatz.
  const deficit = goal === 'fitness' && kg / squared >= MIN_BMI_FOR_DEFICIT && age < SENIOR_AGE
    ? Math.max(0, Math.min(500, need * 0.15, need - MIN_KCAL_WITH_DEFICIT)) : 0;
  const strength = plan.days.some((d) => !d.cardio);
  const perKg = strength ? 1.6 : age >= SENIOR_AGE ? 1 : 0.8;
  return {
    status: 'ok', strength, underweight: kg / squared < UNDERWEIGHT_BMI,
    kcal: roundTo(need - deficit, 50),
    proteinG: roundTo(Math.min(kg, MAX_BMI_FOR_PROTEIN * squared) * perKg, 5),
    trainingKcal: roundTo(trainingKcal, 10),
    deficitKcal: roundTo(deficit, 50),
  };
}
