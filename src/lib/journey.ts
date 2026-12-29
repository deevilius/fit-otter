import { OUTFITS, STOPS, type OutfitId, type Stop } from '../content/journey';

/** So viele Trainingstage liegen zwischen zwei Orten. */
export const STAGES = 4;

/** Was die Datenbank über Taros Reise weiß. */
export interface JourneyRecord {
  /** Alle Tage mit Training oder Bewegung, über alle Pläne. */
  days: number;
  /** Wochen, in denen das Wochenziel geschafft war. */
  weeks: number;
  /** Das Wochenziel dieser Woche ist geschafft und belohnt. */
  thisWeek: boolean;
  /** So viele Postkarten und Outfits hat die Person schon angesehen. */
  seenStops: number;
  seenOutfits: number;
  /** Was Taro trägt. */
  outfit: OutfitId | null;
}

export const NO_JOURNEY: JourneyRecord = { days: 0, weeks: 0, thisWeek: false, seenStops: 1, seenOutfits: 0, outfit: null };

/** Wo Taro steht. Am ersten Ort ist er von Anfang an, am letzten wartet er auf neue. */
export function journeyOf(days: number): { visited: Stop[]; next: Stop | null; done: number; left: number } {
  const arrived = Math.min(STOPS.length, 1 + Math.floor(days / STAGES));
  const next = STOPS[arrived] ?? null;
  const done = next ? days % STAGES : STAGES;
  return { visited: STOPS.slice(0, arrived), next, done, left: STAGES - done };
}

/** Je geschaffte Woche ein Outfit, solange es welche gibt. */
export const outfitsOf = (weeks: number) => OUTFITS.slice(0, weeks);

export const isOutfit = (id: string | null): id is OutfitId => OUTFITS.some((o) => o.id === id);

/** Postkarten und Outfits, die noch niemand angesehen hat. */
export const newsOf = ({ days, weeks, seenStops, seenOutfits }: JourneyRecord) =>
  ({ stops: journeyOf(days).visited.slice(seenStops), outfits: outfitsOf(weeks).slice(seenOutfits) });

/** „Noch 2 Etappen bis nach Bali“. */
export function wayText(days: number): string {
  const { next, left } = journeyOf(days);
  return next ? `Noch ${left} ${left === 1 ? 'Etappe' : 'Etappen'} ${next.until}` : `Alle ${STOPS.length} Orte gesehen`;
}

/** Statuszeile der Kachel „Weltreise“. */
export function journeyStatus(record: JourneyRecord): string {
  const { stops, outfits } = newsOf(record);
  if (stops.length > 0 && outfits.length > 0) return 'Neue Post und etwas zum Anziehen';
  if (stops.length > 0) return stops.length === 1 ? `Neue Postkarte: ${stops[0].name}` : `${stops.length} neue Postkarten`;
  if (outfits.length > 0) return outfits.length === 1 ? `Neu für Taro: ${outfits[0].name}` : `${outfits.length} neue Outfits`;
  return wayText(record.days);
}

/** Was das heutige Training auf der Reise bewirkt hat. Älteres, das noch niemand angesehen hat, meldet die Startseite. */
export function journeyNote(record: JourneyRecord): { title: string; text: string } {
  const { visited } = journeyOf(record.days);
  const stop = record.days === (visited.length - 1) * STAGES && visited.length > 1 ? visited[visited.length - 1] : undefined;
  const outfit = record.thisWeek ? newsOf(record).outfits.at(-1) : undefined;
  if (outfit) return { title: 'Wochenziel geschafft!', text: `Neu für Taro: ${outfit.name}${stop ? `. Und eine Postkarte: ${stop.name}` : ''}` };
  if (stop) return { title: 'Taro ist angekommen!', text: `Neue Postkarte: ${stop.name}` };
  return { title: record.days > (STOPS.length - 1) * STAGES ? 'Wieder ein Tag geschafft' : 'Etappe geschafft', text: wayText(record.days) };
}
