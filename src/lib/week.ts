import type { CardioLog, Plan, PlanDay } from '../db/types';
import { weekOf } from './format';

export const weekdayOf = (iso: string) => weekOf(iso).indexOf(iso);

export interface Suggested {
  dayIndex: number;
  /** Heute ist nichts geplant. `dayIndex` ist dann das nächste Training. */
  resting: boolean;
}

/** Heute begonnenes Training oder eine noch offene Uhr, sonst das für heute geplante, sonst das nächste. `last` ist das zuletzt begonnene. */
export function suggestDay(plan: Plan, today: string, last: { date: string; dayIndex: number; open?: boolean } | null): Suggested {
  const { days } = plan;
  const position = days.findIndex((d) => d.dayIndex === last?.dayIndex);
  if (last && (last.open || last.date === today) && position >= 0) return { dayIndex: last.dayIndex, resting: false };
  const fixed = days.filter((d) => d.weekday !== null);
  if (fixed.length === 0) return { dayIndex: days[(position + 1) % days.length].dayIndex, resting: false };
  const weekday = weekdayOf(today);
  const ahead = (d: PlanDay) => (d.weekday! - weekday + 7) % 7;
  const next = fixed.reduce((a, b) => (ahead(b) < ahead(a) ? b : a));
  return { dayIndex: next.dayIndex, resting: ahead(next) > 0 };
}

/** Jüngstes Training dieser Woche, das vor heute geplant war und nicht gemacht wurde. `done` sind die trainierten Tage der Woche. */
export function missedDay(plan: Plan, today: string, done: number[]): PlanDay | null {
  const week = weekOf(today);
  return plan.days.filter((d) => d.weekday !== null && week[d.weekday] < today && week[d.weekday] >= (plan.createdOn ?? '') && !done.includes(d.dayIndex))
    .sort((a, b) => b.weekday! - a.weekday!)[0] ?? null;
}

/** Minuten zum Anzeigen, mindestens eine. */
export const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** Gestoppte Zeit in ganzen Sekunden. `now` in Millisekunden. */
export const elapsedSeconds = ({ seconds, runningSince }: Pick<CardioLog, 'seconds' | 'runningSince'>, now: number) =>
  seconds + (runningSince === null ? 0 : Math.max(0, Math.floor((now - runningSince) / 1000)));
