import type { CardioLog, Plan } from '../db/types';
import { dayBefore } from './format';

/** Heute begonnenes Training oder eine noch offene Uhr, sonst das nächste in der Reihe. `last` ist das zuletzt begonnene. */
export function suggestDay({ days }: Plan, today: string, last: { date: string; dayIndex: number; open?: boolean } | null): number {
  const position = days.findIndex((d) => d.dayIndex === last?.dayIndex);
  if (last && (last.open || last.date === today) && position >= 0) return last.dayIndex;
  return days[(position + 1) % days.length].dayIndex;
}

/** Nach einem Krafttag gestern tut heute eine Pause gut. Das ist nur ein Hinweis. */
export const restSuggested = (today: string, lastStrength: string | null, trainedDates: string[]) =>
  lastStrength === dayBefore(today) && !trainedDates.includes(today);

export const WEEK_GOALS = [1, 2, 3, 4, 5];
/** Stand des Wochenziels. Jeder Tag mit Training oder Bewegung zählt einmal. */
export const weekGoal = (plan: Pick<Plan, 'targetDaysPerWeek'>, trainedDates: string[]) =>
  ({ done: trainedDates.length, goal: plan.targetDaysPerWeek, reached: trainedDates.length >= plan.targetDaysPerWeek });

/** Ab so vielen Minuten zählt Bewegung neben dem Plan als Training. */
export const MIN_ACTIVITY_MINUTES = 10;
export const validActivityMinutes = (minutes: number | null): minutes is number =>
  minutes !== null && Number.isInteger(minutes) && minutes >= MIN_ACTIVITY_MINUTES && minutes <= 600;

/** Minuten zum Anzeigen, mindestens eine. */
export const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** Gestoppte Zeit in ganzen Sekunden. `now` in Millisekunden. */
export const elapsedSeconds = ({ seconds, runningSince }: Pick<CardioLog, 'seconds' | 'runningSince'>, now: number) =>
  seconds + (runningSince === null ? 0 : Math.max(0, Math.floor((now - runningSince) / 1000)));
