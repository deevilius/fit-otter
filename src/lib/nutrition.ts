import type { Activity, Everyday, Movement, Plan, Profile } from '../db/types';
import { dayMinutes } from './workout';

// Quellen stehen in docs/entwicklung.md unter „Ernährung“.

/** Energiebedarf im Alltag als Vielfaches des Grundumsatzes (PAL der DGE). */
const PAL: Record<Everyday, number> = { sitting: 1.4, mixed: 1.6, standing: 1.8 };
/** Energieverbrauch als Vielfaches des Verbrauchs in Ruhe (MET). */
const STRENGTH_MET = 3.5;
const MET: Record<Activity, number> = {
  treadmill: 7.5, running: 7.5, rower: 5, elliptical: 5, gym_bike: 6.8, home_bike: 6.8, cycling: 7, walking: 3.5,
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

/** So viele Wochen zählt eingetragene Bewegung mit. */
export const MOVEMENT_WEEKS = 4;

/** Was in den letzten `MOVEMENT_WEEKS` Wochen war. */
export interface Recent {
  movement: Movement[];
  /** Tage mit Krafttraining. */
  strengthDays: number;
}

/**
 * Verbrauch durch das Training pro Woche, ohne den Teil, den der Körper auch in Ruhe braucht. Ausdauer kommt aus dem, was
 * eingetragen ist, Kraft aus den trainierten Tagen oder dem Rest des Wochenziels. Weniger als das geplante Krafttraining
 * wird es nie: Ein Spaziergang mehr soll den Richtwert nicht senken.
 */
function weeklyTrainingKcal(plan: Plan, { movement, strengthDays }: Recent, kg: number): number {
  const kcal = (met: number, minutes: number) => (met - 1) * kg * (minutes / 60);
  const endurance = movement.reduce((sum, m) => sum + kcal(MET[m.activity], m.minutes), 0) / MOVEMENT_WEEKS;
  const days = plan.days.filter((d) => !d.cardio);
  if (days.length === 0) return endurance;
  const session = kcal(STRENGTH_MET, dayMinutes(days.flatMap((d) => d.exercises)) / days.length);
  // In älteren Plänen mit Ausdauertagen gehört nur ein Teil des Wochenziels dem Krafttraining.
  const planned = days.length < plan.days.length ? Math.min(days.length, plan.targetDaysPerWeek) : plan.targetDaysPerWeek;
  const moving = new Set(movement.map((m) => m.date)).size / MOVEMENT_WEEKS;
  return Math.max(planned * session, endurance + Math.max(strengthDays / MOVEMENT_WEEKS, Math.min(planned, plan.targetDaysPerWeek - moving), 0) * session);
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

/** Grobe Richtwerte pro Tag aus Profil, Trainingsplan und der Bewegung der letzten vier Wochen. */
export function dailyNeeds(profile: Profile, kg: number | null, plan: Plan, recent: Recent, today: string): Needs {
  const { heightCm, birthYear, sex, everyday, goal, whys } = profile;
  // „Fit werden und abnehmen“ war bis 0.4.0 ein gemeinsames Ziel.
  const losing = whys === null ? goal === 'fitness' : whys.includes('lose');
  const age = birthYear === null ? null : Number(today.slice(0, 4)) - birthYear;
  // Bekannt ist nur das Jahr. Wer dieses Jahr 18 wird, kann noch 17 sein.
  if (age !== null && age <= 18) return { status: 'minor' };
  if (heightCm === null || kg === null || age === null || sex === null || everyday === null) {
    const given = { heightCm, weight: kg, birthYear, sex, everyday };
    return { status: 'missing', fields: (Object.keys(given) as MissingField[]).filter((k) => given[k] === null) };
  }

  const resting = 10 * kg + 6.25 * heightCm - 5 * age + { male: 5, female: -161, unspecified: -78 }[sex];
  const trainingKcal = weeklyTrainingKcal(plan, recent, kg) / 7;
  const need = resting * PAL[everyday] + trainingKcal;
  const squared = (heightCm / 100) ** 2;
  // Höchstens 15 %, damit bleibt der Wert immer über dem Grundumsatz.
  const deficit = losing && kg / squared >= MIN_BMI_FOR_DEFICIT && age < SENIOR_AGE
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
