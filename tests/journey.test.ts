import { beforeEach, describe, expect, it } from 'vitest';
import { OUTFITS, STOPS } from '../src/content/journey';
import { saveBodyWeight } from '../src/db/repositories/profile';
import { getJourney, markSeen, rewardWeek, setOutfit } from '../src/db/repositories/journey';
import { deleteSet, getSets, saveSet } from '../src/db/repositories/logs';
import { addActivity } from '../src/db/repositories/movement';
import { MIGRATIONS, migrate } from '../src/db/schema';
import { seed } from '../src/db/seed';
import type { Db } from '../src/db/types';
import { journeyNote, journeyOf, journeyStatus, NO_JOURNEY, outfitsOf, STAGES, wayText } from '../src/lib/journey';
import { memoryDb } from './memoryDb';

const set = (date: string, setNumber = 1) => ({ date, planId: 'p', dayIndex: 0, exerciseId: 'plank', setNumber, weightKg: 0, reps: 20, rir: null, painFlag: null });

describe('Weltreise', () => {
  it('beginnt in Australien und erreicht nach je vier Trainingstagen den nächsten Ort', () => {
    expect(journeyOf(0)).toMatchObject({ visited: [{ id: 'uluru' }], next: { id: 'bali' }, done: 0, left: 4 });
    expect(journeyOf(3)).toMatchObject({ next: { id: 'bali' }, done: 3, left: 1 });
    expect(journeyOf(4)).toMatchObject({ visited: [{ id: 'uluru' }, { id: 'bali' }], next: { id: 'fuji' }, done: 0, left: 4 });
  });

  it('geht mit jedem Tag weiter und nie zurück, auch über das Ende hinaus', () => {
    let before = 0;
    for (let days = 0; days < STAGES * STOPS.length + 20; days++) {
      const { visited, next, left } = journeyOf(days);
      expect(visited.length).toBeGreaterThanOrEqual(before);
      if (next) expect(left).toBeGreaterThan(0);
      before = visited.length;
    }
    expect(journeyOf(500)).toMatchObject({ next: null, left: 0 });
    expect(wayText(500)).toBe('Alle 12 Orte gesehen');
  });

  it('hat 12 verschiedene Orte und 12 verschiedene Outfits', () => {
    expect(new Set(STOPS.map((x) => x.id)).size).toBe(12);
    expect(new Set(OUTFITS.map((x) => x.id)).size).toBe(12);
    expect(outfitsOf(2).map((o) => o.id)).toEqual(['bandana', 'sunglasses']);
    expect(outfitsOf(99)).toHaveLength(12);
  });

  it('meldet Neues, bis es angesehen ist', () => {
    const record = { ...NO_JOURNEY, days: 3 };
    expect(journeyStatus(record)).toBe('Noch 1 Etappe bis nach Bali');
    expect(journeyNote(record)).toEqual({ title: 'Etappe geschafft', text: 'Noch 1 Etappe bis nach Bali' });
    expect(journeyStatus({ ...record, days: 4 })).toBe('Neue Postkarte: Bali');
    expect(journeyNote({ ...record, days: 4 }).title).toBe('Taro ist angekommen!');
    expect(journeyNote({ ...record, days: 4, weeks: 1, thisWeek: true }))
      .toEqual({ title: 'Wochenziel geschafft!', text: 'Neu für Taro: Halstuch. Und eine Postkarte: Bali' });
    // Ungeöffnetes von früher ist nicht das Ergebnis von heute.
    expect(journeyNote({ ...record, days: 5, weeks: 1 })).toEqual({ title: 'Etappe geschafft', text: 'Noch 3 Etappen bis zum Fuji' });
    expect(journeyNote({ ...record, days: 60 }).title).toBe('Wieder ein Tag geschafft');
    expect(journeyStatus({ ...record, days: 20 })).toBe('5 neue Postkarten');
    expect(journeyStatus({ ...record, weeks: 1 })).toBe('Neu für Taro: Halstuch');
    expect(journeyStatus({ ...record, days: 4, weeks: 1 })).toBe('Neue Post und etwas zum Anziehen');
    expect(journeyStatus({ ...record, days: 4, weeks: 1, seenStops: 2, seenOutfits: 1 })).toBe('Noch 4 Etappen bis zum Fuji');
  });
});

describe('Reise in der Datenbank', () => {
  let db: Db;
  beforeEach(async () => {
    db = memoryDb();
    await migrate(db);
    await seed(db);
  });

  it('zählt jeden Tag einmal, mit Kraft oder Bewegung', async () => {
    expect(await getJourney(db, '2026-12-29')).toEqual(NO_JOURNEY);
    await saveSet(db, set('2026-12-28'));
    await saveSet(db, set('2026-12-28', 2));
    await addActivity(db, '2026-12-28', 'walking', 30);
    await addActivity(db, '2026-12-29', 'walking', 30);
    expect((await getJourney(db, '2026-12-29')).days).toBe(2);
    await deleteSet(db, (await getSets(db, '2026-12-28', 'p', 0))[0].id);
    expect((await getJourney(db, '2026-12-29')).days).toBe(2);
  });

  it('gibt je Woche ein Outfit, zieht es an und lässt die eigene Wahl danach stehen', async () => {
    await rewardWeek(db, '2026-12-21');
    expect(await getJourney(db, '2026-12-29')).toMatchObject({ weeks: 1, outfit: 'bandana' });
    await setOutfit(db, null);
    await rewardWeek(db, '2026-12-21');
    expect(await getJourney(db, '2026-12-29')).toMatchObject({ weeks: 1, outfit: null });
    await rewardWeek(db, '2026-12-28');
    expect(await getJourney(db, '2026-12-29')).toMatchObject({ weeks: 2, outfit: 'sunglasses', thisWeek: true });
    expect((await getJourney(db, '2027-01-04')).thisWeek).toBe(false);
  });

  it('behält die Wahl, wenn es keine neuen Outfits mehr gibt', async () => {
    for (let i = 0; i < 12; i++) await rewardWeek(db, `2026-01-${10 + i}`);
    await setOutfit(db, 'cap');
    await rewardWeek(db, '2026-02-02');
    expect(await getJourney(db, '2026-12-29')).toMatchObject({ weeks: 13, outfit: 'cap' });
  });

  it('merkt sich Angesehenes und zählt nie zurück', async () => {
    await markSeen(db, 3, 2);
    await markSeen(db, 2, 1);
    expect(await getJourney(db, '2026-12-29')).toMatchObject({ seenStops: 3, seenOutfits: 2 });
  });

  it('kommt in eine App mit Version 10, bisherige Trainings zählen mit', async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 10)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 10');
    await seed(old);
    await saveBodyWeight(old, '2026-12-20', 80);
    for (let day = 10; day < 19; day++) await saveSet(old, set(`2026-12-${day}`));
    await old.runAsync('UPDATE settings SET rest_seconds = 60, onboarded = 1 WHERE id = 1', []);
    await migrate(old);
    expect(await getJourney(old, '2026-12-29')).toEqual({ ...NO_JOURNEY, days: 9 });
    expect(await old.getFirstAsync('SELECT rest_seconds, onboarded FROM settings', [])).toMatchObject({ rest_seconds: 60, onboarded: 1 });
    expect(await old.getAllAsync('SELECT * FROM body_weights', [])).toHaveLength(1);
  });
});
