import type { PlanDay } from '../db/types';

/** Stand des heutigen Trainings. */
export interface TodayState {
  day: Pick<PlanDay, 'name'>;
  resting: boolean;
  begun: boolean;
  finished: boolean;
}

/** Statuszeile der Kachel „Training“. */
export function trainingStatus({ day, resting, begun, finished }: TodayState): string {
  if (resting) return 'Heute ist Ruhetag';
  if (finished) return `Geschafft: ${day.name}`;
  return begun ? `Läuft gerade: ${day.name}` : `Heute: ${day.name}`;
}
