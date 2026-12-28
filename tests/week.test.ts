import { beforeEach, describe, expect, it } from 'vitest';
import { deleteCardio, finishCardio, getCardio, pauseCardio, startCardio } from '../src/db/repositories/cardio';
import { getDoneDays, getLastStarted, getLastWorkout, getSets, getTrainedDates, saveSet } from '../src/db/repositories/logs';
import { createPlan, getActivePlan, moveDay, setCardioMinutes } from '../src/db/repositories/plans';
import { getDayChanges } from '../src/db/repositories/dayChanges';
import { MIGRATIONS, migrate } from '../src/db/schema';
import { EXERCISES, SEED_PLAN_ID, seed } from '../src/db/seed';
import type { Db, NewPlan, Plan } from '../src/db/types';
import { substitute } from '../src/lib/suggestions';
import { elapsedSeconds, missedDay, suggestDay } from '../src/lib/week';
import { memoryDb } from './memoryDb';

const squat = { exerciseId: 'squat', targetSets: 3, targetRepsMin: 8, targetRepsMax: 12, targetWeightKg: 40, weightSetOn: null };
// Mo Studio, Di Joggen, Do Rudergerät, Sa zu Hause
const NEW: NewPlan = {
  name: 'Woche', days: [
    { name: 'A', weekday: 0, place: 'gym', exercises: [squat] },
    { name: 'Joggen', weekday: 1, place: 'outside', cardio: { activity: 'running', minutes: 30 }, exercises: [] },
    { name: 'Rudergerät', weekday: 3, place: 'home', cardio: { activity: 'rower', minutes: 20 }, exercises: [] },
    { name: 'B', weekday: 5, place: 'dumbbells', exercises: [{ ...squat, exerciseId: 'goblet_squat' }] },
  ],
};
// 2026-12-28 ist ein Montag.
const [MON, TUE, WED, THU, , , SUN] = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];

let db: Db;
let plan: Plan;
const reload = async () => { plan = (await getActivePlan(db))!; };
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await seed(db);
  await createPlan(db, 'p', NEW, MON);
  await reload();
});
const setOn = (date: string, dayIndex: number) =>
  saveSet(db, { date, planId: 'p', dayIndex, exerciseId: 'squat', setNumber: 1, weightKg: 40, reps: 8, rir: null, painFlag: null });

describe('Training für heute', () => {
  it('richtet sich nach dem Wochentag und kennt Ruhetage', () => {
    expect(suggestDay(plan, MON, null)).toEqual({ dayIndex: 0, resting: false });
    expect(suggestDay(plan, TUE, { date: MON, dayIndex: 0 })).toEqual({ dayIndex: 1, resting: false });
    expect(suggestDay(plan, WED, null)).toEqual({ dayIndex: 2, resting: true });
    expect(suggestDay(plan, SUN, null)).toEqual({ dayIndex: 0, resting: true });
  });

  it('bleibt beim heute begonnenen Training', async () => {
    await setOn(WED, 0);
    expect(suggestDay(plan, WED, await getLastStarted(db, 'p', WED))).toEqual({ dayIndex: 0, resting: false });
    await startCardio(db, WED, 'p', 1, 'running', 0);
    expect(await getLastStarted(db, 'p', WED)).toMatchObject({ date: WED, dayIndex: 1 });
    await finishCardio(db, WED, 'p', 1, 'running', 60, null);
    expect(await getLastStarted(db, 'p', WED)).toMatchObject({ date: WED, dayIndex: 0 });
  });
});

describe('Verpasstes Training', () => {
  it('ist das jüngste offene dieser Woche und verschwindet nach dem Nachholen', async () => {
    const missed = async (today: string) => missedDay(plan, today, await getDoneDays(db, 'p', MON, SUN))?.dayIndex;
    expect(await missed(MON)).toBeUndefined();
    expect(await missed(TUE)).toBe(0);
    expect(await missed(THU)).toBe(1);
    await finishCardio(db, WED, 'p', 1, 'running', 1800, null);
    expect(await missed(THU)).toBe(0);
    await setOn(THU, 0);
    expect(await missed(THU)).toBeUndefined();
    expect(await missed('2027-01-04')).toBeUndefined();
  });

  it('zählt keine Tage, bevor es den Plan gab', () => {
    expect(missedDay({ ...plan, createdOn: WED }, THU, [])).toBeNull();
    expect(missedDay({ ...plan, createdOn: TUE }, THU, [])?.dayIndex).toBe(1);
  });
});

describe('Woche ändern', () => {
  it('legt auf freie Tage und tauscht mit belegten, Logs bleiben zugeordnet', async () => {
    await setOn(MON, 0);
    await moveDay(db, 'p', 0, 6);
    await reload();
    expect(plan.days.map((d) => [d.weekday, d.name])).toEqual([[1, 'Joggen'], [3, 'Rudergerät'], [5, 'B'], [6, 'A']]);
    await moveDay(db, 'p', 0, 1);
    await reload();
    expect(plan.days.map((d) => [d.weekday, d.name])).toEqual([[1, 'A'], [3, 'Rudergerät'], [5, 'B'], [6, 'Joggen']]);
    await moveDay(db, 'p', 0, 1);
    await reload();
    expect(plan.days[0]).toMatchObject({ weekday: 1, name: 'A' });
    expect(await getSets(db, MON, 'p', 0)).toHaveLength(1);
  });

  it('ändert die Dauer nur an Ausdauertagen', async () => {
    await setCardioMinutes(db, 'p', 1, 45);
    await setCardioMinutes(db, 'p', 0, 45);
    await reload();
    expect(plan.days.map((d) => d.cardio?.minutes)).toEqual([undefined, 45, 20, undefined]);
  });
});

describe('Uhr', () => {
  const now = Date.parse('2026-12-29T18:00:00Z');
  const clock = () => getCardio(db, TUE, 'p', 1);

  it('zählt Abschnitte zusammen und läuft anhand der Startzeit weiter', async () => {
    await startCardio(db, TUE, 'p', 1, 'running', now);
    await startCardio(db, TUE, 'p', 1, 'running', now + 5000); // doppelter Tipp
    expect(elapsedSeconds((await clock())!, now + 61_500)).toBe(61);
    await pauseCardio(db, TUE, 'p', 1, now + 60_000);
    await pauseCardio(db, TUE, 'p', 1, now + 90_000);
    expect(elapsedSeconds((await clock())!, now + 900_000)).toBe(60);
    await startCardio(db, TUE, 'p', 1, 'running', now + 100_000);
    expect(elapsedSeconds((await clock())!, now + 110_000)).toBe(70);
  });

  it('zählt erst abgeschlossen als trainiert, auch ohne gestoppte Zeit', async () => {
    await startCardio(db, TUE, 'p', 1, 'running', now);
    expect(await getTrainedDates(db, MON, SUN)).toEqual([]);
    await finishCardio(db, TUE, 'p', 1, 'running', 1920, 5.2);
    expect(await clock()).toMatchObject({ seconds: 1920, distanceKm: 5.2, runningSince: null, finished: true });
    await startCardio(db, TUE, 'p', 1, 'running', now);
    expect((await clock())!.runningSince).toBeNull();
    await finishCardio(db, THU, 'p', 2, 'rower', 1200, null);
    expect(await getTrainedDates(db, MON, SUN)).toEqual([TUE, THU]);
    expect(await getLastWorkout(db, 'p', THU)).toMatchObject({ date: TUE, dayIndex: 1 });
    await deleteCardio(db, TUE, 'p', 1);
    expect(await clock()).toBeNull();
  });
});

describe('Uhr über Mitternacht', () => {
  it('bleibt am nächsten Tag erreichbar, bis das Training abgeschlossen ist', async () => {
    await startCardio(db, TUE, 'p', 1, 'running', 0);
    await pauseCardio(db, TUE, 'p', 1, 12_445.5);
    expect(await getCardio(db, WED, 'p', 1)).toMatchObject({ date: TUE, seconds: 12 });
    expect(suggestDay(plan, WED, await getLastStarted(db, 'p', WED))).toEqual({ dayIndex: 1, resting: false });
    // Eine vergessene Uhr von vorgestern hält nicht mehr auf.
    expect(await getCardio(db, THU, 'p', 1)).toBeNull();
    expect(suggestDay(plan, THU, await getLastStarted(db, 'p', THU))).toEqual({ dayIndex: 2, resting: false });
    await finishCardio(db, TUE, 'p', 1, 'running', 1800, null);
    expect(await getCardio(db, WED, 'p', 1)).toBeNull();
    expect(suggestDay(plan, WED, await getLastStarted(db, 'p', WED)).resting).toBe(true);
  });
});

describe('Ersatzübung', () => {
  it('passt zum Ort des Tages, auch wenn an anderen Tagen im Studio trainiert wird', () => {
    const lunge = EXERCISES.find((e) => e.id === 'goblet_squat')!;
    expect(['dumbbell', 'bodyweight']).toContain(substitute(plan, EXERCISES, lunge, [], 3)!.equipment);
    expect(['machine', 'barbell']).toContain(substitute(plan, EXERCISES, lunge, [], 0)!.equipment);
  });
});

describe('Update einer App mit Version 3', () => {
  it('behält Plan, Logs und Anpassungen und läuft als Abfolge weiter', async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 3)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 3');
    await seed(old);
    await saveSet(old, { date: MON, planId: SEED_PLAN_ID, dayIndex: 0, exerciseId: 'squat', setNumber: 1, weightKg: 40, reps: 8, rir: null, painFlag: null });
    await old.runAsync('INSERT INTO day_changes (date, plan_id, day_index, change_json) VALUES (?, ?, ?, ?)', [MON, SEED_PLAN_ID, 0, '{"type":"shorten_workout","sets":[]}']);
    await migrate(old);
    const kept = (await getActivePlan(old))!;
    expect(kept.days.map((d) => [d.weekday, d.cardio, d.exercises.length])).toEqual([[null, null, 5], [null, null, 5], [null, null, 5]]);
    expect(await getSets(old, MON, SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(await getDayChanges(old, MON, SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(suggestDay(kept, TUE, await getLastStarted(old, kept.id, TUE))).toEqual({ dayIndex: 1, resting: false });
    expect(missedDay(kept, SUN, [])).toBeNull();
  });
});
