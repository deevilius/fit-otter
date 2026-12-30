import { beforeEach, describe, expect, it } from 'vitest';
import { getSets, saveSet, setEffort } from '../src/db/repositories/logs';
import { getActivePlan } from '../src/db/repositories/plans';
import { migrate } from '../src/db/schema';
import { EXERCISES } from '../src/db/seed';
import type { Db, LoggedSet, PlanExercise } from '../src/db/types';
import { formatClock } from '../src/lib/format';
import { EFFORT, exercisePosition, finishesExercise, restLeft, keptView, restoredView, viewFor } from '../src/lib/workout';
import { memoryDb } from './memoryDb';
import { seedSample } from './samplePlan';

const TODAY = '2026-12-28';
const item = (exerciseId: string, over: Partial<PlanExercise> = {}): PlanExercise => ({
  id: 1, dayIndex: 0, orderIndex: 0, weightSetOn: null, exercise: EXERCISES.find((e) => e.id === exerciseId)!,
  targetSets: 3, targetRepsMin: 8, targetRepsMax: 12, targetWeightKg: 40, ...over,
});
const logged = (exerciseId: string, ...numbers: number[]): LoggedSet[] => numbers.map((setNumber) => ({
  id: setNumber, date: TODAY, planId: 'p', dayIndex: 0, exerciseId, setNumber, weightKg: 40, reps: 8, rir: null, painFlag: null,
}));

describe('Letzter Satz einer Übung', () => {
  const bench = item('bench_press');

  it('ist der, mit dem alle geplanten Sätze erledigt sind, egal in welcher Reihenfolge', () => {
    expect(finishesExercise(bench, logged('bench_press', 1), 2)).toBe(false);
    expect(finishesExercise(bench, logged('bench_press', 1, 2), 3)).toBe(true);
    expect(finishesExercise(bench, logged('bench_press', 1, 3), 2)).toBe(true);
    expect(finishesExercise(bench, logged('push_up', 1, 2), 3)).toBe(false);
  });

  it('ist weder eine Korrektur noch ein zusätzlicher Satz', () => {
    expect(finishesExercise(bench, logged('bench_press', 1, 2, 3), 3)).toBe(false);
    expect(finishesExercise(bench, logged('bench_press', 1, 2), 2)).toBe(false);
    expect(finishesExercise(bench, logged('bench_press', 1, 2, 3), 4)).toBe(false);
  });

  it('kommt mit „Noch ein Satz“ entsprechend später', () => {
    expect(finishesExercise(bench, logged('bench_press', 1, 2), 3, 1)).toBe(false);
    expect(finishesExercise(bench, logged('bench_press', 1, 2, 4), 3, 1)).toBe(true);
  });

  it('zählt nicht bei einer heute ausgetauschten Übung', () => {
    expect(finishesExercise(item('bench_press', { replaced: true }), logged('bench_press', 1, 2), 3)).toBe(false);
  });
});

it('zählt die Übungen ohne die ausgetauschten', () => {
  const day = [item('push_up', { replaced: true, targetSets: 1 }), item('bench_press'), item('leg_press')];
  expect(exercisePosition(day, 'leg_press')).toEqual({ position: 2, total: 2 });
  expect(exercisePosition(day, 'push_up')).toEqual({ position: 0, total: 2 });
});

it('rechnet die Pause aus der Endzeit', () => {
  expect(restLeft(90_000, 0)).toBe(90);
  expect(restLeft(90_000, 89_001)).toBe(1);
  expect(restLeft(90_000, 90_000)).toBe(0);
  expect(restLeft(90_000, 500_000)).toBe(0);
  expect([formatClock(72), formatClock(60), formatClock(5)]).toEqual(['1:12', '1:00', '0:05']);
});

describe('Anstrengung', () => {
  let db: Db;
  beforeEach(async () => {
    db = memoryDb();
    await migrate(db);
    await seedSample(db);
  });

  it('gilt für alle heutigen Sätze der Übung und für keine andere', async () => {
    const plan = (await getActivePlan(db))!;
    const save = (date: string, exerciseId: string, setNumber: number) =>
      saveSet(db, { date, planId: plan.id, dayIndex: 0, exerciseId, setNumber, weightKg: 40, reps: 8, rir: null, painFlag: null });
    await save('2026-12-21', 'bench_press', 1);
    await save(TODAY, 'bench_press', 1);
    await save(TODAY, 'bench_press', 2);
    await save(TODAY, 'leg_press', 1);
    await setEffort(db, TODAY, plan.id, 0, 'bench_press', EFFORT.easy);
    expect((await getSets(db, TODAY, plan.id, 0)).map((s) => [s.exerciseId, s.rir])).toEqual([['bench_press', 4], ['bench_press', 4], ['leg_press', null]]);
    expect((await getSets(db, '2026-12-21', plan.id, 0))[0].rir).toBeNull();
  });
});

describe('Ansicht des laufenden Trainings', () => {
  it('bleibt beim Verlassen erhalten und beginnt bei einem anderen Tag oder einer Anpassung von vorn', () => {
    const view = { key: 'a', chosen: null, current: 'squat', extra: { squat: 1 }, asking: 'squat', rest: { endsAt: 5, after: { exerciseId: 'squat', setNumber: 1 } }, draft: null, cardioForm: null };
    expect(viewFor(view, 'a')).toBe(view);
    expect(viewFor(view, 'b')).toEqual({ key: 'b', chosen: null, extra: {}, asking: null, rest: null, draft: null, cardioForm: null });
    expect(viewFor(null, 'b').rest).toBeNull();
  });
});

describe('Stand des Trainings über einen Neustart', () => {
  const view = { ...viewFor(null, 'k'), extra: { squat: 1 }, asking: 'squat', rest: { endsAt: 100_000, after: { exerciseId: 'squat', setNumber: 1 } }, draft: { set: 'squat-2', weight: '4', reps: '8' } };

  it('bleibt mit laufender Pause erhalten, halb Getipptes nicht', () => {
    expect(restoredView(keptView(view), [], 60_000)).toEqual({ ...view, draft: null });
  });

  it('kommt ohne abgelaufene oder unmögliche Pause zurück', () => {
    expect(restoredView(keptView(view), [], 100_000)).toMatchObject({ rest: null, asking: 'squat' });
    expect(restoredView(keptView(view), [], 100_000 - 2 * 3_600_000)).toMatchObject({ rest: null });
    expect(restoredView(null, [], 0)).toBeNull();
    expect(restoredView('kaputt', [], 0)).toBeNull();
  });

  it('öffnet einen schon gespeicherten Satz nicht noch einmal', () => {
    const kept = keptView({ ...view, chosen: { exerciseId: 'squat', setNumber: 1 } });
    expect(restoredView(kept, [], 0)!.chosen).toEqual({ exerciseId: 'squat', setNumber: 1 });
    expect(restoredView(kept, [{ exerciseId: 'squat', setNumber: 1 } as LoggedSet], 0)!.chosen).toBeNull();
  });
});
