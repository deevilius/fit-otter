import type { PlanDay, Profile } from '../db/types';
import { GOAL } from './labels';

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

export function profileStatus(profile: Profile): string {
  if (profile.goal) return GOAL[profile.goal];
  return Object.values(profile).some((v) => v !== null) ? 'Ziel fehlt noch' : 'Noch leer';
}
