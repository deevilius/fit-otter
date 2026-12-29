import { weekOf } from '../../lib/format';
import { isOutfit, outfitsOf, type JourneyRecord } from '../../lib/journey';
import type { OutfitId } from '../../content/journey';
import type { Db } from '../types';
import { WORKOUTS } from './logs';

export async function getJourney(db: Db, today: string): Promise<JourneyRecord> {
  const row = (await db.getFirstAsync<{ days: number; weeks: number; this_week: number; seen_stops: number; seen_outfits: number; outfit: string | null }>(
    `SELECT (SELECT COUNT(DISTINCT date) FROM (${WORKOUTS})) AS days, (SELECT COUNT(*) FROM reached_weeks) AS weeks,
       EXISTS (SELECT 1 FROM reached_weeks WHERE week = ?) AS this_week, seen_stops, seen_outfits, outfit
     FROM settings WHERE id = 1`, [weekOf(today)[0]]))!;
  return { days: row.days, weeks: row.weeks, thisWeek: row.this_week === 1, seenStops: row.seen_stops, seenOutfits: row.seen_outfits, outfit: isOutfit(row.outfit) ? row.outfit : null };
}

/** Hält ein geschafftes Wochenziel fest. Es bleibt, auch wenn das Ziel später steigt. Das neue Outfit zieht Taro gleich an. */
export async function rewardWeek(db: Db, monday: string): Promise<void> {
  if (await db.getFirstAsync('SELECT week FROM reached_weeks WHERE week = ?', [monday])) return;
  await db.withTransactionAsync(async () => {
    const before = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM reached_weeks', []))!.n;
    await db.runAsync('INSERT INTO reached_weeks (week) VALUES (?)', [monday]);
    const added = outfitsOf(before + 1)[before];
    if (added) await db.runAsync('UPDATE settings SET outfit = ? WHERE id = 1', [added.id]);
  });
}

export async function setOutfit(db: Db, outfit: OutfitId | null): Promise<void> {
  await db.runAsync('UPDATE settings SET outfit = ? WHERE id = 1', [outfit]);
}

/** Merkt sich, was angesehen ist. Weniger wird es nie. */
export async function markSeen(db: Db, stops: number, outfits: number): Promise<void> {
  await db.runAsync('UPDATE settings SET seen_stops = MAX(seen_stops, ?), seen_outfits = MAX(seen_outfits, ?) WHERE id = 1', [stops, outfits]);
}
