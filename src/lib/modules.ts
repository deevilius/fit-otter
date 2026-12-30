import type { PlanDay } from '../db/types';
import { formatCount, pastDay } from './format';
import type { Needs } from './nutrition';

/** Stand des heutigen Trainings. */
export interface TodayState {
  day: Pick<PlanDay, 'name'>;
  /** Gestern war ein Krafttag: Heute darf Pause sein. */
  resting: boolean;
  begun: boolean;
  finished: boolean;
}

/** Statuszeile der Kachel „Training“. */
export function trainingStatus({ day, resting, begun, finished }: TodayState): string {
  if (resting) return 'Heute darf Pause sein';
  if (finished) return `Geschafft: ${day.name}`;
  return begun ? `Läuft gerade: ${day.name}` : `Heute: ${day.name}`;
}

/** Text des Startknopfs. Er fehlt, wenn heute alles geschafft ist oder es nichts zu trainieren gibt. */
export function startAction({ begun, finished, empty }: { begun: boolean; finished: boolean; empty: boolean }): string | null {
  if (finished || empty) return null;
  return begun ? 'Training fortsetzen' : 'Training starten';
}

/** Was die Startseite unten anbietet. `walked` ist ein Ruhetag, an dem schon Bewegung eingetragen ist. */
export type HomeMoment = 'none' | 'done' | 'resume' | 'rest' | 'walked' | 'start';

/**
 * `afterStrength`: Gestern war ein Krafttag. `chosen`: Für heute steht etwas fest, etwa ein Mini, ein gemeinsames Training
 * oder ein Ausdauertag, dann geht das vor der Pause. `trainedToday`: Heute zählt schon etwas fürs Wochenziel.
 */
export function homeMoment({ begun, finished, empty, afterStrength, chosen, trainedToday }: {
  begun: boolean; finished: boolean; empty: boolean; afterStrength: boolean; chosen: boolean; trainedToday: boolean;
}): HomeMoment {
  if (empty) return 'none';
  if (finished) return 'done';
  if (begun) return 'resume';
  if (afterStrength && !chosen) return trainedToday ? 'walked' : 'rest';
  return 'start';
}

/** Zweite Zeile der Kachel „Training“: was einen erwartet oder wie weit man ist. */
export function trainingDetail(moment: HomeMoment, { minutes, place, done, total }: { minutes: number; place: string | null; done: number; total: number }): string | null {
  if (moment === 'start') return [`ca. ${minutes} Min.`, place].filter(Boolean).join(', ');
  return moment === 'resume' && total > 0 ? `${done} von ${total} Sätzen geschafft` : null;
}

export const progressStatus = (lastTrained: string | null, today: string): string =>
  (lastTrained === null ? 'Noch kein Training' : `Zuletzt ${lastTrained >= today ? 'heute' : pastDay(lastTrained, today)}`);

export function nutritionStatus(needs: Needs): string {
  if (needs.status === 'ok') return `${formatCount(needs.kcal)} kcal, ${needs.proteinG} g Eiweiß`;
  return needs.status === 'minor' ? 'Nur für Erwachsene' : 'Angaben fehlen';
}
