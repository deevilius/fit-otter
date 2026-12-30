import { beforeEach, describe, expect, it } from 'vitest';
import { finishCardio, getCardio, startCardio } from '../src/db/repositories/cardio';
import { addDayChanges, clearDayChanges, getDayChanges } from '../src/db/repositories/dayChanges';
import { getExercises } from '../src/db/repositories/exercises';
import { deleteSet, getAllLogs, getLatestSets, getLastWeights, getLastStarted, getLastTrained, getLastWorkout, getPreviousSets, getSets, getTrainedDates, saveSet, setPainFlag } from '../src/db/repositories/logs';
import { getMovement } from '../src/db/repositories/movement';
import { getLearned, markLearned } from '../src/db/repositories/learned';
import { addPlanExercise, createPlan, getActivePlan, removePlanExercise, savePlanExercise, swapInPlan } from '../src/db/repositories/plans';
import { deleteBodyWeight, EMPTY_PROFILE, getBodyWeights, getProfile, saveBodyWeight, updateProfile } from '../src/db/repositories/profile';
import { getWorkouts } from '../src/db/repositories/progress';
import { dismissUpdate, getOnboarded, getRemind, getRestSeconds, getUpdateSettings, getWorkoutView, markUpdateSearch, saveUpdateSearch, saveWorkoutView, setRemind, setRestSeconds, setUpdateCheck } from '../src/db/repositories/settings';
import { MIGRATIONS, migrate } from '../src/db/schema';
import { EXERCISES, seed } from '../src/db/seed';
import type { DayChange, Db, NewSet, Plan } from '../src/db/types';
import { dayProgress, nextOpenSet, setCount, suggestSet, withLogged } from '../src/lib/workout';
import { suggestDay } from '../src/lib/week';
import { formatKg, localDate, parseNumber, pastDay, weekOf } from '../src/lib/format';
import { memoryDb, saveOldSet } from './memoryDb';
import { SEED_DAYS, SEED_PLAN_ID, seedSample } from './samplePlan';

const set = (over: Partial<NewSet> = {}): NewSet => ({
  date: '2026-12-28', planId: SEED_PLAN_ID, dayIndex: 0, exerciseId: 'bench_press', setNumber: 1,
  weightKg: 40, reps: 8, rir: 2, painFlag: null, ...over,
});

let db: Db;
let plan: Plan;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await seedSample(db);
  plan = (await getActivePlan(db))!;
});

describe('Übungskatalog', () => {
  it('hat mindestens 20 eindeutige Übungen mit gültigen Alternativen', async () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    expect(ids.size).toBe(EXERCISES.length);
    expect(ids.size).toBeGreaterThanOrEqual(20);
    for (const e of EXERCISES) {
      expect(e.alternatives.length, e.id).toBeGreaterThan(0);
      for (const a of e.alternatives) expect(ids.has(a) && a !== e.id, `${e.id} -> ${a}`).toBe(true);
    }
    expect(await getExercises(db)).toHaveLength(EXERCISES.length);
  });
});

describe('Start der Datenbank', () => {
  it('lässt eigene Planänderungen und Logs bei erneutem Start unangetastet', async () => {
    await removePlanExercise(db, plan.days[0].exercises[0].id);
    await saveSet(db, set());
    await migrate(db);
    await seed(db);
    expect((await getActivePlan(db))!.days[0].exercises).toHaveLength(SEED_DAYS[0].exercises.length - 1);
    expect(await getSets(db, '2026-12-28', plan.id, 0)).toHaveLength(1);
  });
});

describe('Update einer installierten App', () => {
  it('hebt Version 1 an und behält Plan und Logs', async () => {
    const old = memoryDb();
    await old.execAsync(MIGRATIONS[0]);
    await old.execAsync('PRAGMA user_version = 1');
    await seedSample(old);
    await saveOldSet(old, set());
    await migrate(old);
    await seed(old);
    expect((await getActivePlan(old))!.days[0].exercises[0].weightSetOn).toBeNull();
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(1);
  });
});

describe('Hanteln im Profil', () => {
  it('kommen in eine App mit dem vorigen Stand: Profil, Plan und Sätze bleiben', async () => {
    const old = memoryDb();
    const before = MIGRATIONS.findIndex((sql) => sql.includes('dumbbell_kg'));
    for (const sql of MIGRATIONS.slice(0, before)) await old.execAsync(sql);
    await old.execAsync(`PRAGMA user_version = ${before}`);
    await old.execAsync("UPDATE profile SET dumbbells = 1, whys = '[\"back\"]'");
    await seedSample(old);
    await saveOldSet(old, set());
    await migrate(old);
    await seed(old);
    expect(await getProfile(old)).toMatchObject({ dumbbells: true, whys: ['back'], dumbbellKg: null });
    expect((await getActivePlan(old))!.days).toHaveLength(3);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(1);
    await updateProfile(old, { dumbbellKg: [2.5, 5] });
    expect((await getProfile(old)).dumbbellKg).toEqual([2.5, 5]);
  });
});

describe('Stand des Trainings', () => {
  it('kommt in eine App mit dem vorigen Stand: Einstellungen, Plan und Sätze bleiben', async () => {
    const old = memoryDb();
    const before = MIGRATIONS.findIndex((sql) => sql.includes('workout_view'));
    for (const sql of MIGRATIONS.slice(0, before)) await old.execAsync(sql);
    await old.execAsync(`PRAGMA user_version = ${before}`);
    await setRestSeconds(old, 120);
    await seedSample(old);
    await saveOldSet(old, set());
    await migrate(old);
    await seed(old);
    expect(await getRestSeconds(old)).toBe(120);
    expect((await getActivePlan(old))!.days).toHaveLength(3);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(await getWorkoutView(old)).toBeNull();
    await saveWorkoutView(old, '{"key":"k"}');
    expect(await getWorkoutView(old)).toBe('{"key":"k"}');
  });
});

describe('Sätze vom letzten Mal', () => {
  it('kommen vom jüngsten Tag, leichtere Tage zählen nicht', async () => {
    const log = (date: string, dayIndex: number, weightKg: number, eased?: 'lighter') => saveSet(db, { ...set({ date, dayIndex, weightKg }), eased });
    await log('2026-12-21', 0, 40);
    await log('2026-12-23', 1, 45);
    await log('2026-12-24', 0, 30, 'lighter');
    expect((await getLatestSets(db, 'bench_press', '2026-12-26')).map((l) => l.weightKg)).toEqual([45]);
    expect((await getSets(db, '2026-12-24', set().planId, 0))[0].eased).toBe('lighter');
    expect(await getLatestSets(db, 'bench_press', '2026-12-21')).toEqual([]);
  });
});

describe('Kennengelernte Übungen', () => {
  it('kommen in eine App mit Version 6: Trainiertes gilt als bekannt, Plan und Sätze bleiben', async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 6)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 6');
    await seedSample(old);
    await saveOldSet(old, set());
    await saveOldSet(old, set({ setNumber: 2 }));
    await finishCardio(old, '2026-12-27', SEED_PLAN_ID, 1, 'running', 1800, 5);
    await migrate(old);
    await seed(old);
    expect((await getActivePlan(old))!.days).toHaveLength(3);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(2);
    expect(await getCardio(old, '2026-12-27', SEED_PLAN_ID, 1)).toMatchObject({ seconds: 1800 });
    expect(await getLearned(old)).toEqual(['bench_press']);
  });

  it('umfassen nach dem Update auch, was ohne Anleitung trainiert wurde', async () => {
    const old = memoryDb();
    const before = MIGRATIONS.findIndex((sql) => sql.startsWith('INSERT OR IGNORE INTO learned_exercises'));
    for (const sql of MIGRATIONS.slice(0, before)) await old.execAsync(sql);
    await old.execAsync(`PRAGMA user_version = ${before}`);
    await seedSample(old);
    await markLearned(old, 'push_up', '2026-12-20');
    await saveSet(old, set({ exerciseId: 'push_up' }));
    await saveSet(old, set());
    await migrate(old);
    await seed(old);
    expect((await getLearned(old)).sort()).toEqual(['bench_press', 'push_up']);
    expect((await getActivePlan(old))!.days).toHaveLength(3);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(2);
  });

  it('merkt sich jede nur einmal', async () => {
    await markLearned(db, 'push_up', '2026-12-28');
    await markLearned(db, 'push_up', '2026-12-29');
    expect(await getLearned(db)).toEqual(['push_up']);
  });

  it('tauscht eine Stufe an allen Tagen, außer wo die neue schon steht', async () => {
    const t = { targetSets: 2, targetRepsMin: 8, targetRepsMax: 15, targetWeightKg: 0 };
    for (const [day, id] of [[0, 'wall_push_up'], [1, 'wall_push_up'], [1, 'table_push_up'], [2, 'wall_push_up']] as const) await addPlanExercise(db, plan.id, day, id, t, '2026-12-28');
    await swapInPlan(db, plan.id, 'wall_push_up', 'table_push_up', { ...t, targetSets: 9 }, '2026-12-28');
    const ids = (await getActivePlan(db))!.days.map((d) => d.exercises.filter((e) => e.exercise.id.endsWith('push_up')).map((e) => [e.exercise.id, e.targetSets]));
    expect(ids).toEqual([[['table_push_up', 2]], [['wall_push_up', 2], ['table_push_up', 2]], [['table_push_up', 2]]]);
  });
});

describe('Freies Wochenziel', () => {
  it('kommt in eine App mit Version 7: Tage, Reihenfolge, Sätze und Ausdauer bleiben', async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 7)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 7');
    await seedSample(old);
    // Der dritte Tag liegt vor dem ersten.
    for (const [day, weekday] of [[0, 3], [1, 5], [2, 1]]) await old.runAsync('UPDATE plan_days SET weekday = ? WHERE day_index = ?', [weekday, day]);
    await saveOldSet(old, set());
    await finishCardio(old, '2026-12-27', SEED_PLAN_ID, 1, 'running', 1800, 5);
    await migrate(old);
    const kept = (await getActivePlan(old))!;
    expect(kept.days.map((d) => d.dayIndex)).toEqual([2, 0, 1]);
    expect(kept.targetDaysPerWeek).toBe(3);
    expect(suggestDay(kept, '2026-12-29', await getLastStarted(old, kept.id, '2026-12-29'))).toBe(1);
    expect(await getAllLogs(old)).toHaveLength(1);
    expect(await getMovement(old, '2026-12-01', '2026-12-31')).toEqual([{ id: null, date: '2026-12-27', activity: 'running', minutes: 30 }]);
  });
});

describe('Onboarding', () => {
  it('kommt einmal in eine App mit Version 9: Plan, Sätze, Profil und Gewicht bleiben', async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 9)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 9');
    await seedSample(old);
    await saveSet(old, set());
    await saveBodyWeight(old, '2026-12-28', 80);
    await old.runAsync("UPDATE profile SET goal = 'strength', experience = 'advanced', joints = ? WHERE id = 1", ['["knee"]']);
    await migrate(old);
    await seed(old);
    expect(await getOnboarded(old)).toBe(false);
    expect((await getActivePlan(old))!.id).toBe(SEED_PLAN_ID);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(await getBodyWeights(old)).toHaveLength(1);
    expect(await getProfile(old)).toEqual({ ...EMPTY_PROFILE, goal: 'strength', experience: 'advanced', joints: ['knee'] });
  });
});

describe('Erinnerungen', () => {
  it('kommen in eine App mit Version 11: Plan, Sätze, Pause und Outfit bleiben', async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 11)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 11');
    await seedSample(old);
    await saveSet(old, set());
    await setRestSeconds(old, 150);
    await old.runAsync("UPDATE settings SET outfit = 'scarf', onboarded = 1 WHERE id = 1", []);
    await migrate(old);
    expect((await getActivePlan(old))!.id).toBe(SEED_PLAN_ID);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(await getRestSeconds(old)).toBe(150);
    expect(await getOnboarded(old)).toBe(true);
    expect(await old.getFirstAsync('SELECT outfit FROM settings', [])).toEqual({ outfit: 'scarf' });
    expect(await getRemind(old)).toBeNull();
  });

  it('merken sich An und Aus', async () => {
    await setRemind(db, true);
    expect(await getRemind(db)).toBe(true);
    await setRemind(db, false);
    expect(await getRemind(db)).toBe(false);
  });
});

describe('Mehrere Ziele', () => {
  const installed = async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 12)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 12');
    await seedSample(old);
    await saveSet(old, set());
    return old;
  };

  it('kommen in eine App mit Version 12: Plan, Sätze und der bisherige Wunsch bleiben', async () => {
    const old = await installed();
    await old.runAsync("UPDATE profile SET why = 'back', goal = 'fitness' WHERE id = 1", []);
    await migrate(old);
    expect((await getActivePlan(old))!.id).toBe(SEED_PLAN_ID);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(await getProfile(old)).toEqual({ ...EMPTY_PROFILE, whys: ['back'], goal: 'fitness' });
    await updateProfile(old, { whys: ['back', 'lose'] });
    expect((await getProfile(old)).whys).toEqual(['back', 'lose']);
  });

  it('bleiben ohne bisherigen Wunsch offen', async () => {
    const old = await installed();
    await migrate(old);
    expect((await getProfile(old)).whys).toBeNull();
  });
});

describe('Suche nach Updates', () => {
  it('kommt in eine App mit Version 5, ohne Plan, Sätze, Profil und Pausenlänge zu verlieren', async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 5)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 5');
    await seedSample(old);
    await saveOldSet(old, set());
    await updateProfile(old, { goal: 'strength' });
    await setRestSeconds(old, 150);
    await migrate(old);
    await seed(old);
    expect((await getActivePlan(old))!.days).toHaveLength(3);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(await getProfile(old)).toMatchObject({ goal: 'strength' });
    expect(await getRestSeconds(old)).toBe(150);
    expect(await getUpdateSettings(old)).toEqual({ check: true, checkedOn: null, found: null, dismissed: null });
  });

  it('merkt sich Auswahl, Fund und „Später“', async () => {
    await setUpdateCheck(db, false);
    await saveUpdateSearch(db, '2027-01-02', '{}');
    await dismissUpdate(db, 8);
    expect(await getUpdateSettings(db)).toEqual({ check: false, checkedOn: '2027-01-02', found: '{}', dismissed: 8 });
    await markUpdateSearch(db, '2027-01-04');
    expect(await getUpdateSettings(db)).toMatchObject({ checkedOn: '2027-01-04', found: '{}' });
    await setUpdateCheck(db, true);
    await saveUpdateSearch(db, '2027-01-03', null);
    expect(await getUpdateSettings(db)).toEqual({ check: true, checkedOn: '2027-01-03', found: null, dismissed: 8 });
  });
});

describe('Profil, Körpergewicht und Einstellungen', () => {
  it('kommen auch in eine App mit Version 4, ohne Plan, Sätze und Ausdauer zu verlieren', async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 4)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 4');
    await seedSample(old);
    await saveOldSet(old, set());
    await finishCardio(old, '2026-12-27', SEED_PLAN_ID, 1, 'running', 1800, 5);
    await migrate(old);
    await seed(old);
    expect((await getActivePlan(old))!.days).toHaveLength(3);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(await getCardio(old, '2026-12-27', SEED_PLAN_ID, 1)).toMatchObject({ seconds: 1800, distanceKm: 5, finished: true });
    expect(await getProfile(old)).toEqual(EMPTY_PROFILE);
    expect(await getRestSeconds(old)).toBe(90);
  });

  it('ändern nur die übergebenen Angaben und unterscheiden „keine Beschwerden“ von „nicht gefragt“', async () => {
    await updateProfile(db, { goal: 'strength', heightCm: 178.5 });
    await updateProfile(db, { joints: [], sex: 'unspecified' });
    await updateProfile(db, {});
    expect(await getProfile(db)).toEqual({ ...EMPTY_PROFILE, goal: 'strength', heightCm: 178.5, joints: [], sex: 'unspecified' });
    await updateProfile(db, { goal: null, joints: ['knee'] });
    expect(await getProfile(db)).toMatchObject({ goal: null, joints: ['knee'], heightCm: 178.5 });
  });

  it('merken sich das Gewicht je Tag und die Pausenlänge auch nach einem Neustart', async () => {
    await saveBodyWeight(db, '2026-12-28', 80);
    await saveBodyWeight(db, '2026-12-20', 81.5);
    await saveBodyWeight(db, '2026-12-28', 79.5);
    await setRestSeconds(db, 120);
    await migrate(db);
    await seed(db);
    expect(await getBodyWeights(db)).toEqual([{ date: '2026-12-20', kg: 81.5 }, { date: '2026-12-28', kg: 79.5 }]);
    await deleteBodyWeight(db, '2026-12-28');
    expect(await getBodyWeights(db)).toEqual([{ date: '2026-12-20', kg: 81.5 }]);
    expect(await getRestSeconds(db)).toBe(120);
  });
});

describe('Vergangene Trainings', () => {
  it('stehen mit Namen und neueste zuerst da, auch aus einem alten Plan und nur abgeschlossene', async () => {
    await saveSet(db, set());
    await saveSet(db, set({ setNumber: 2 }));
    await finishCardio(db, '2026-12-29', plan.id, 1, 'running', 1500, 4.2);
    await startCardio(db, '2026-12-30', plan.id, 1, 'running', 0);
    await createPlan(db, 'neu', { name: 'Neu', days: [{ name: 'Anders', exercises: [] }] }, '2026-12-30');
    expect((await getAllLogs(db)).map((l) => l.setNumber)).toEqual([1, 2]);
    expect(await getLastTrained(db)).toBe('2026-12-29');
    expect(await getWorkouts(db)).toEqual([
      { date: '2026-12-29', planId: plan.id, dayIndex: 1, name: plan.days[1].name, setCount: 0, seconds: 1500, distanceKm: 4.2 },
      { date: '2026-12-28', planId: plan.id, dayIndex: 0, name: plan.days[0].name, setCount: 2, seconds: null, distanceKm: null },
    ]);
  });
});

describe('Anpassungen für einen Tag', () => {
  it('kommen auch in eine App mit Version 2, ohne Plan und Logs zu verlieren', async () => {
    const old = memoryDb();
    for (const sql of MIGRATIONS.slice(0, 2)) await old.execAsync(sql);
    await old.execAsync('PRAGMA user_version = 2');
    await seedSample(old);
    await saveOldSet(old, set());
    await migrate(old);
    expect((await getActivePlan(old))!.days).toHaveLength(3);
    expect(await getSets(old, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(1);
    expect(await getDayChanges(old, '2026-12-28', SEED_PLAN_ID, 0)).toEqual([]);
  });

  it('gelten nur für Datum und Trainingstag und lassen sich zurücksetzen', async () => {
    const change: DayChange = { type: 'shorten_workout', sets: [{ itemId: 1, exerciseIds: ['leg_press'], targetSets: 2 }] };
    await addDayChanges(db, '2026-12-28', plan.id, 0, [change, change]);
    expect(await getDayChanges(db, '2026-12-28', plan.id, 0)).toEqual([change, change]);
    expect(await getDayChanges(db, '2026-12-29', plan.id, 0)).toEqual([]);
    expect(await getDayChanges(db, '2026-12-28', plan.id, 1)).toEqual([]);
    await clearDayChanges(db, '2026-12-28', plan.id, 0);
    expect(await getDayChanges(db, '2026-12-28', plan.id, 0)).toEqual([]);
  });
});

describe('Nach einem Tausch mitten im Training', () => {
  it('bleiben die gemachten Sätze sichtbar und zählen mit, ohne neue zu verlangen', () => {
    const sets = [1, 3].map((n) => ({ ...set({ exerciseId: 'push_up', setNumber: n }), id: n }));
    const day = withLogged(plan.days[0].exercises, sets, EXERCISES);
    expect(day.map((e) => e.exercise.id)[0]).toBe('push_up');
    expect(dayProgress(day, sets)).toMatchObject({ done: 2, total: 17, minutes: dayProgress(plan.days[0].exercises, []).minutes });
    expect(nextOpenSet(day, sets, {}, 'push_up')).toEqual({ exerciseId: 'leg_press', setNumber: 1 });
  });
});

describe('Vorgabe für den nächsten Satz', () => {
  const logged = (over: Partial<NewSet>) => ({ ...set(over), id: 1 });
  const bench = () => plan.days[0].exercises[1];

  it('nimmt heute den Satz davor, sonst die letzte Einheit, sonst das Ziel', () => {
    const previous = [logged({ date: '2026-12-21', weightKg: 35, reps: 9 }), logged({ date: '2026-12-21', setNumber: 2, weightKg: 35, reps: 8 })];
    expect(suggestSet(bench(), 1, [], [])).toEqual({ weightKg: 30, reps: 6 });
    expect(suggestSet(bench(), 1, [], previous)).toEqual({ weightKg: 35, reps: 10 });
    expect(suggestSet(bench(), 3, [], previous)).toEqual({ weightKg: 35, reps: 9 });
    expect(suggestSet(bench(), 2, [logged({ weightKg: 37.5, reps: 7 })], previous)).toEqual({ weightKg: 37.5, reps: 7 });
  });

  it('steigt um eine Wiederholung bis zum Ziel, nach „Leicht“ um zwei, nach „Schwer“ oder Schmerz gar nicht', () => {
    const after = (over: Partial<NewSet>) => suggestSet(bench(), 1, [], [logged({ date: '2026-12-21', weightKg: 35, reps: 7, ...over })]).reps;
    expect([after({ rir: 2 }), after({ rir: null }), after({ rir: 4 }), after({ rir: 0 }), after({ painFlag: 'shoulder' })]).toEqual([8, 8, 9, 7, 7]);
    expect([after({ reps: 9, rir: 4 }), after({ reps: 10 }), after({ reps: 14 })]).toEqual([10, 10, 14]);
  });

  it('lässt schwächere spätere Sätze für sich steigen, außer heute geht mehr als gedacht', () => {
    const previous = [9, 8, 6].map((reps, i) => logged({ date: '2026-12-21', setNumber: i + 1, weightKg: 30, reps, rir: 2 }));
    const second = (reps: number) => suggestSet(bench(), 2, [logged({ setNumber: 1, weightKg: 30, reps })], previous).reps;
    expect([second(10), second(7), second(12)]).toEqual([9, 7, 12]);
  });

  it('steigt beim Halten in Schritten von fünf Sekunden', () => {
    const plank = { ...bench(), exercise: EXERCISES.find((e) => e.id === 'plank')!, targetRepsMin: 20, targetRepsMax: 40, targetWeightKg: 0 };
    const after = (reps: number, rir: number) => suggestSet(plank, 1, [], [logged({ date: '2026-12-21', exerciseId: 'plank', weightKg: 0, reps, rir })]).reps;
    expect([after(20, 2), after(20, 4), after(38, 2), after(20, 0)]).toEqual([25, 30, 40, 20]);
  });

  it('bevorzugt ein im Plan neu gesetztes Gewicht vor der letzten Einheit', () => {
    const previous = [logged({ date: '2026-12-21', weightKg: 35, reps: 9 })];
    expect(suggestSet({ ...bench(), targetWeightKg: 40, weightSetOn: '2026-12-22' }, 1, [], previous).weightKg).toBe(40);
    expect(suggestSet({ ...bench(), targetWeightKg: 30, weightSetOn: '2026-12-20' }, 1, [], previous).weightKg).toBe(35);
    expect(suggestSet({ ...bench(), targetWeightKg: 0, weightSetOn: '2026-12-22' }, 1, [], previous).weightKg).toBe(35);
  });

  it('merkt sich nur geänderte Gewichte als neu gesetzt', async () => {
    const e = bench();
    const t = { targetSets: 4, targetRepsMin: 6, targetRepsMax: 10, targetWeightKg: 30 };
    await savePlanExercise(db, e.id, e.exercise.id, t, '2026-12-28');
    expect((await getActivePlan(db))!.days[0].exercises[1].weightSetOn).toBeNull();
    await savePlanExercise(db, e.id, e.exercise.id, { ...t, targetWeightKg: 32.5 }, '2026-12-28');
    expect((await getActivePlan(db))!.days[0].exercises[1].weightSetOn).toBe('2026-12-28');
  });

  it('bleibt bei der begonnenen Übung und springt dann zur ersten offenen', () => {
    const day = plan.days[0].exercises;
    expect(nextOpenSet(day, [], {})).toEqual({ exerciseId: 'leg_press', setNumber: 1 });
    const one = [logged({ exerciseId: 'seated_row' })];
    expect(nextOpenSet(day, one, {}, 'seated_row')).toEqual({ exerciseId: 'seated_row', setNumber: 2 });
    const all = [1, 2, 3].map((n) => logged({ exerciseId: 'seated_row', setNumber: n }));
    expect(nextOpenSet(day, all, {}, 'seated_row')).toEqual({ exerciseId: 'leg_press', setNumber: 1 });
    expect(setCount(day[2], all, 1)).toBe(4);
    const everything = day.flatMap((e) => [1, 2, 3].map((n) => logged({ exerciseId: e.exercise.id, setNumber: n })));
    expect(nextOpenSet(day, everything, {})).toBeNull();
  });
});

describe('Plan', () => {
  it('liest Tage und Übungen in Reihenfolge', () => {
    expect(plan.days.map((d) => d.exercises.map((e) => e.exercise.id))).toEqual(SEED_DAYS.map((d) => d.exercises.map(([id]) => id)));
  });

  it('ändert, tauscht, ergänzt und entfernt Übungen', async () => {
    const t = { targetSets: 4, targetRepsMin: 5, targetRepsMax: 8, targetWeightKg: 42.5 };
    await savePlanExercise(db, plan.days[0].exercises[1].id, 'db_bench_press', t, '2026-12-28');
    await addPlanExercise(db, plan.id, 0, 'calf_raise', t, '2026-12-28');
    await removePlanExercise(db, plan.days[0].exercises[0].id);
    const day = (await getActivePlan(db))!.days[0].exercises;
    expect(day[0]).toMatchObject({ ...t, exercise: { id: 'db_bench_press' } });
    expect(day.at(-1)!.exercise.id).toBe('calf_raise');
    expect(day.map((e) => e.exercise.id)).not.toContain('leg_press');
  });

  it('kann einem leeren Tag eine Übung hinzufügen', async () => {
    for (const e of plan.days[1].exercises) await removePlanExercise(db, e.id);
    await addPlanExercise(db, plan.id, 1, 'squat', { targetSets: 3, targetRepsMin: 5, targetRepsMax: 8, targetWeightKg: 50 }, '2026-12-28');
    expect((await getActivePlan(db))!.days[1].exercises.map((e) => e.exercise.id)).toEqual(['squat']);
  });
});

describe('Neuer Plan', () => {
  const next = { name: 'Neu', days: [{ name: 'Tag 1', exercises: [{ exerciseId: 'squat', targetSets: 4, targetRepsMin: 4, targetRepsMax: 6, targetWeightKg: 50, weightSetOn: '2026-12-27' }] }] };

  it('wird aktiv, übersteht den Neustart und lässt Logs und alten Plan stehen', async () => {
    await saveSet(db, set({ weightKg: 40 }));
    await saveSet(db, set({ setNumber: 2, weightKg: 42.5 }));
    await createPlan(db, 'plan_1', next, '2026-12-28');
    await migrate(db);
    await seed(db);
    const active = (await getActivePlan(db))!;
    expect(active).toMatchObject({ id: 'plan_1', name: 'Neu', targetDaysPerWeek: 1 });
    expect(active.days[0].exercises[0]).toMatchObject({ targetSets: 4, targetWeightKg: 50, weightSetOn: '2026-12-27', exercise: { id: 'squat' } });
    expect(await getSets(db, '2026-12-28', SEED_PLAN_ID, 0)).toHaveLength(2);
    expect(await getLastWeights(db)).toEqual({ bench_press: { kg: 42.5, date: '2026-12-28' } });
  });

  it('wird ganz oder gar nicht gespeichert', async () => {
    const broken = { ...next, days: [...next.days, { name: 'Tag 2', exercises: [{ ...next.days[0].exercises[0], exerciseId: 'gibt_es_nicht' }] }] };
    await expect(createPlan(db, 'plan_1', broken, '2026-12-28')).rejects.toThrow();
    expect((await getActivePlan(db))!.id).toBe(SEED_PLAN_ID);
  });
});

describe('Protokoll', () => {
  it('überschreibt denselben Satz statt ihn zu verdoppeln und kann ihn löschen', async () => {
    await saveSet(db, set());
    await saveSet(db, set({ reps: 10 }));
    const sets = await getSets(db, '2026-12-28', plan.id, 0);
    expect(sets).toHaveLength(1);
    expect(sets[0].reps).toBe(10);
    await deleteSet(db, sets[0].id);
    expect(await getSets(db, '2026-12-28', plan.id, 0)).toHaveLength(0);
  });

  it('setzt die Schmerzmarkierung nur für diese Übung', async () => {
    await saveSet(db, set());
    await saveSet(db, set({ exerciseId: 'leg_press' }));
    await setPainFlag(db, '2026-12-28', plan.id, 0, 'bench_press', 'shoulder');
    const sets = await getSets(db, '2026-12-28', plan.id, 0);
    expect(sets.map((s) => [s.exerciseId, s.painFlag])).toEqual([['bench_press', 'shoulder'], ['leg_press', null]]);
  });

  it('findet die letzte Einheit vor heute', async () => {
    await saveSet(db, set({ date: '2026-12-20', weightKg: 35 }));
    await saveSet(db, set({ date: '2026-12-24', weightKg: 37.5 }));
    await saveSet(db, set({ date: '2026-12-24', setNumber: 2, weightKg: 37.5 }));
    await saveSet(db, set());
    expect((await getPreviousSets(db, 'bench_press', '2026-12-28', plan.id, 0)).map((s) => [s.date, s.setNumber])).toEqual([['2026-12-24', 1], ['2026-12-24', 2]]);
    expect(await getPreviousSets(db, 'squat', '2026-12-28', plan.id, 0)).toEqual([]);
    // Ein anderer Trainingstag zählt nur, solange es für diesen noch keine Einheit gibt.
    await saveSet(db, set({ date: '2026-12-26', dayIndex: 1, weightKg: 50 }));
    expect((await getPreviousSets(db, 'bench_press', '2026-12-28', plan.id, 0))[0].weightKg).toBe(37.5);
    expect((await getPreviousSets(db, 'bench_press', '2026-12-28', plan.id, 2))[0].weightKg).toBe(50);
  });

  it('schlägt ohne Wochentage den nächsten Trainingstag vor', async () => {
    const suggested = async (today: string) => suggestDay(plan, today, await getLastStarted(db, plan.id, today));
    expect(await suggested('2026-12-28')).toBe(0);
    await saveSet(db, set());
    expect(await suggested('2026-12-28')).toBe(0);
    expect(await suggested('2026-12-29')).toBe(1);
    await saveSet(db, set({ date: '2026-12-30', dayIndex: 2, exerciseId: 'squat' }));
    expect(await suggested('2027-01-01')).toBe(0);
    // Nach einem Mini steht das volle Training am nächsten Tag noch aus.
    await saveSet(db, set({ date: '2027-01-01', eased: 'mini' }));
    expect(await suggested('2027-01-01')).toBe(0);
    expect(await suggested('2027-01-02')).toBe(0);
  });
});

describe('Startseite', () => {
  it('kennt die trainierten Tage der Woche, jeden nur einmal', async () => {
    for (const date of ['2026-12-27', '2026-12-28', '2026-12-30', '2027-01-04']) await saveSet(db, set({ date }));
    await saveSet(db, set({ date: '2026-12-30', setNumber: 2 }));
    expect(await getTrainedDates(db, '2026-12-28', '2027-01-03')).toEqual(['2026-12-28', '2026-12-30']);
  });

  it('findet die letzte Einheit vor heute mit ihrer Satzzahl', async () => {
    expect(await getLastWorkout(db, plan.id, '2026-12-30')).toBeNull();
    await saveSet(db, set({ dayIndex: 0 }));
    await saveSet(db, set({ dayIndex: 1, exerciseId: 'lat_pulldown' }));
    await saveSet(db, set({ dayIndex: 1, exerciseId: 'lat_pulldown', setNumber: 2 }));
    await saveSet(db, set({ date: '2026-12-30', dayIndex: 2 }));
    expect(await getLastWorkout(db, plan.id, '2026-12-30')).toEqual({ date: '2026-12-28', dayIndex: 1, setCount: 2, mini: false });
  });

  it('zählt zusätzliche Sätze nicht zum Tagesziel', async () => {
    for (let setNumber = 1; setNumber <= 4; setNumber++) await saveSet(db, set({ setNumber }));
    const { done, total } = dayProgress(plan.days[0].exercises, await getSets(db, '2026-12-28', plan.id, 0));
    expect([done, total]).toEqual([3, 15]);
  });
});

describe('Formatierung', () => {
  it('bildet die Woche von Montag bis Sonntag, auch über den Jahreswechsel und die Zeitumstellung', () => {
    const week = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
    expect(weekOf('2026-12-28')).toEqual(week);
    expect(weekOf('2027-01-03')).toEqual(week);
    expect(weekOf('2026-03-29')).toEqual(['2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29']);
  });

  it('benennt vergangene Tage', () => {
    expect(pastDay('2026-12-29', '2026-12-30')).toBe('gestern');
    expect(pastDay('2026-12-28', '2026-12-30')).toBe('am Montag');
    expect(pastDay('2026-12-23', '2026-12-30')).toBe('am 23.12.');
  });

  it('versteht Komma und Punkt', () => {
    expect([parseNumber('22,5'), parseNumber('22.5'), parseNumber('abc'), parseNumber('-3'), parseNumber('')]).toEqual([22.5, 22.5, null, null, null]);
    expect(formatKg(22.5)).toBe('22,5');
  });
  it('nutzt das lokale Datum', () => {
    expect(localDate(new Date(2026, 11, 28, 0, 30))).toBe('2026-12-28');
  });
});
