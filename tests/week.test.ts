import { beforeEach, describe, expect, it } from 'vitest';
import { deleteCardio, finishCardio, finishOpenCardio, getCardio, pauseCardio, startCardio } from '../src/db/repositories/cardio';
import { getAllLogs, getLastStarted, getLastStrength, getLastTrained, getLastWorkout, getSets, getTrainedDates, saveSet } from '../src/db/repositories/logs';
import { createPlan, getActivePlan, setCardioMinutes, setWeekGoal } from '../src/db/repositories/plans';
import { getDayChanges } from '../src/db/repositories/dayChanges';
import { addActivity, deleteActivity, getMovement } from '../src/db/repositories/movement';
import { getWorkouts } from '../src/db/repositories/progress';
import { MIGRATIONS, migrate } from '../src/db/schema';
import { EXERCISES } from '../src/db/seed';
import type { Db, NewPlan, Plan } from '../src/db/types';
import { substitute } from '../src/lib/suggestions';
import { elapsedSeconds, restSuggested, suggestDay, validActivityMinutes, weekGoal } from '../src/lib/week';
import { memoryDb, saveOldSet } from './memoryDb';
import { SEED_PLAN_ID, seedSample } from './samplePlan';

const squat = { exerciseId: 'squat', targetSets: 3, targetRepsMin: 8, targetRepsMax: 12, targetWeightKg: 40, weightSetOn: null };
// Studio, Joggen, Rudergerät, zu Hause
const NEW: NewPlan = {
  name: 'Woche', days: [
    { name: 'A', place: 'gym', exercises: [squat] },
    { name: 'Joggen', place: 'outside', cardio: { activity: 'running', minutes: 30 }, exercises: [] },
    { name: 'Rudergerät', place: 'home', cardio: { activity: 'rower', minutes: 20 }, exercises: [] },
    { name: 'B', place: 'dumbbells', exercises: [{ ...squat, exerciseId: 'goblet_squat' }] },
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
  await seedSample(db);
  await createPlan(db, 'p', NEW, MON);
  await reload();
});
const setOn = (date: string, dayIndex: number) =>
  saveSet(db, { date, planId: 'p', dayIndex, exerciseId: 'squat', setNumber: 1, weightKg: 40, reps: 8, rir: null, painFlag: null });

describe('Training für heute', () => {
  it('ist das nächste in der Reihe, egal an welchem Wochentag', () => {
    expect(suggestDay(plan, MON, null)).toBe(0);
    expect(suggestDay(plan, SUN, { date: MON, dayIndex: 0 })).toBe(1);
    expect(suggestDay(plan, WED, { date: MON, dayIndex: 3 })).toBe(0);
  });

  it('bleibt beim heute begonnenen Training', async () => {
    await setOn(WED, 0);
    expect(suggestDay(plan, WED, await getLastStarted(db, 'p', WED))).toBe(0);
    await startCardio(db, WED, 'p', 1, 'running', 0);
    expect(await getLastStarted(db, 'p', WED)).toMatchObject({ date: WED, dayIndex: 1 });
    await finishCardio(db, WED, 'p', 1, 'running', 60, null);
    expect(await getLastStarted(db, 'p', WED)).toMatchObject({ date: WED, dayIndex: 0 });
  });

  it('darf nach einem Krafttag ausfallen, nach einem Mini nicht nötig', async () => {
    await setOn(MON, 0);
    expect(await getLastStrength(db, TUE)).toBe(MON);
    expect([restSuggested(TUE, MON, [MON]), restSuggested(TUE, MON, [MON, TUE]), restSuggested(WED, MON, [MON])]).toEqual([true, false, false]);
    await db.runAsync("UPDATE workout_logs SET eased = 'mini'", []);
    expect(await getLastStrength(db, TUE)).toBeNull();
    // Das volle Training kommt nach dem Mini noch dran.
    expect(await getLastStarted(db, 'p', MON)).toMatchObject({ dayIndex: 0 });
    expect(await getLastStarted(db, 'p', TUE)).toBeNull();
    expect((await getWorkouts(db))[0].name).toBe('5-Minuten-Mini');
  });
});

describe('Offene Uhr', () => {
  it('wird abgeschlossen, bevor ein neuer Plan sie unerreichbar macht', async () => {
    const start = Date.now();
    await startCardio(db, TUE, 'p', 1, 'running', start);
    await finishOpenCardio(db, TUE, start + 30_000);
    expect((await getCardio(db, TUE, 'p', 1))!.finished).toBe(false); // zu kurz für ein Training
    await finishOpenCardio(db, TUE, start + 20 * 60_000);
    expect(await getCardio(db, TUE, 'p', 1)).toMatchObject({ finished: true, seconds: 1200, runningSince: null });
    await startCardio(db, WED, 'p', 1, 'running', start);
    await finishOpenCardio(db, WED, start + 20 * 3_600_000);
    expect((await getCardio(db, WED, 'p', 1))!.seconds).toBe(3 * 3600);
  });
});

describe('Bewegung neben dem Plan', () => {
  it('zählt fürs Wochenziel, höchstens einmal am Tag, und lässt sich löschen', async () => {
    await setWeekGoal(db, 'p', 2);
    await reload();
    await setOn(MON, 0);
    await addActivity(db, MON, 'walking', 20);
    await addActivity(db, WED, 'cycling', 45);
    await finishCardio(db, TUE, 'p', 1, 'running', 1800, null);
    expect(weekGoal(plan, await getTrainedDates(db, MON, SUN))).toEqual({ done: 3, goal: 2, reached: true });
    expect((await getMovement(db, MON, SUN)).map((m) => [m.date, m.activity, m.minutes])).toEqual([[MON, 'walking', 20], [TUE, 'running', 30], [WED, 'cycling', 45]]);
    expect((await getWorkouts(db)).map((x) => [x.name, x.seconds])).toEqual([['Radfahren', 2700], ['Joggen', 1800], ['A', null], ['Spazieren', 1200]]);
    expect(await getLastWorkout(db, 'p', THU)).toMatchObject({ date: TUE });
    await deleteActivity(db, (await getMovement(db, WED, WED))[0].id!);
    expect(await getLastTrained(db)).toBe(TUE);
    expect(await getAllLogs(db)).toHaveLength(1);
  });

  it('zählt ab zehn Minuten', () => {
    expect([null, 9, 10, 12.5, 600, 601].map(validActivityMinutes)).toEqual([false, false, true, false, true, false]);
  });
});

describe('Ausdauertage', () => {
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
    expect(suggestDay(plan, WED, await getLastStarted(db, 'p', WED))).toBe(1);
    // Eine vergessene Uhr von vorgestern hält nicht mehr auf.
    expect(await getCardio(db, THU, 'p', 1)).toBeNull();
    expect(suggestDay(plan, THU, await getLastStarted(db, 'p', THU))).toBe(2);
    await finishCardio(db, TUE, 'p', 1, 'running', 1800, null);
    expect(await getCardio(db, WED, 'p', 1)).toBeNull();
    expect(suggestDay(plan, WED, await getLastStarted(db, 'p', WED))).toBe(2);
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
    await seedSample(old);
    await saveOldSet(old, { date: MON, planId: SEED_PLAN_ID, dayIndex: 0, exerciseId: 'squat', setNumber: 1, weightKg: 40, reps: 8, rir: null, painFlag: null });
    await old.runAsync('INSERT INTO day_changes (date, plan_id, day_index, change_json) VALUES (?, ?, ?, ?)', [MON, SEED_PLAN_ID, 0, '{"type":"shorten_workout","sets":[]}']);
    await migrate(old);
    const kept = (await getActivePlan(old))!;
    expect(kept.days.map((d) => [d.cardio, d.exercises.length])).toEqual([[null, 5], [null, 5], [null, 5]]);
    expect(await getSets(old, MON, SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(await getDayChanges(old, MON, SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(suggestDay(kept, TUE, await getLastStarted(old, kept.id, TUE))).toBe(1);
  });
});
