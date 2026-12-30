import type { PlanDay, Profile } from '../db/types';
import { formatCount, pastDay } from './format';
import { GOAL, WHY } from './labels';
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

export function profileStatus(profile: Profile): string {
  const { whys } = profile;
  if (whys?.length) return whys.length === 1 ? WHY[whys[0]] : `${whys.length} Ziele`;
  if (whys === null && profile.goal) return GOAL[profile.goal];
  return Object.values(profile).some((v) => v !== null) ? 'Ziele fehlen noch' : 'Noch leer';
}

export const progressStatus = (lastTrained: string | null, today: string): string =>
  (lastTrained === null ? 'Noch kein Training' : `Zuletzt ${lastTrained >= today ? 'heute' : pastDay(lastTrained, today)}`);

export function nutritionStatus(needs: Needs): string {
  if (needs.status === 'ok') return `${formatCount(needs.kcal)} kcal, ${needs.proteinG} g Eiweiß`;
  return needs.status === 'minor' ? 'Nur für Erwachsene' : 'Angaben fehlen';
}
