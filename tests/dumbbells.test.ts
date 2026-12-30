import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/db/seed';
import type { LoggedSet, NewPlan, Plan, PlanExercise } from '../src/db/types';
import { arrangeDay, chooseExercise, NO_SETUP, type DayInput } from '../src/lib/daySetup';
import { applyDayChanges } from '../src/lib/dayRules';
import { equipDay, ownDumbbells, toggledKg, withDumbbells } from '../src/lib/dumbbells';
import { NO_WISHES, proposePlan, type Interview } from '../src/lib/planRules';
import { fitKg, lighter, repsBeforeMore, stepKg, weightStep } from '../src/lib/progression';
import { planSuggestions } from '../src/lib/suggestions';
import { suggestSet } from '../src/lib/workout';

const equip = (kgs: number[] | null) => withDumbbells(EXERCISES, 'dumbbells', kgs);
const owned = (id: string, kgs: number[] | null) => equip(kgs).find((e) => e.id === id)!;
const home: Interview = { goal: 'fitness', experience: 'beginner', place: 'dumbbells', days: 2, minutes: 45, joints: [] };

const planFrom = (p: NewPlan): Plan => ({
  id: 'p', name: p.name, targetDaysPerWeek: 2,
  days: p.days.map((d, dayIndex) => ({
    dayIndex, name: d.name, place: d.place ?? null, cardio: null,
    exercises: d.exercises.map(({ exerciseId, ...t }, i) => ({ ...t, id: dayIndex * 100 + i + 1, dayIndex, orderIndex: i, exercise: EXERCISES.find((e) => e.id === exerciseId)! })),
  })),
} as Plan);
const log = (exerciseId: string, date: string, setNumber: number, weightKg: number, reps: number, rir: number | null = 4): LoggedSet =>
  ({ id: setNumber, date, planId: 'p', dayIndex: 0, exerciseId, setNumber, weightKg, reps, rir, painFlag: null, eased: null } as unknown as LoggedSet);

describe('Eigene Hanteln', () => {
  it('ändern ohne Angabe nichts', () => {
    expect(equip(null)).toBe(EXERCISES);
    expect(equip([])).toBe(EXERCISES);
    expect(withDumbbells(EXERCISES, 'gym', [5])).toBe(EXERCISES);
    expect(owned('bench_press', [5]).weights).toBeUndefined();
  });

  it('werden sortiert an- und abgewählt', () => {
    expect(toggledKg([2, 10], 5)).toEqual([2, 5, 10]);
    expect(toggledKg([2, 5], 5)).toEqual([2]);
  });

  it('runden ab, zur leichtesten nur mit kleinem Sprung', () => {
    expect(fitKg(owned('goblet_squat', [5, 10]), 12)).toBe(10);
    expect(fitKg(owned('goblet_squat', [5, 10]), 4)).toBe(5);
    expect(fitKg(owned('lateral_raise', [10]), 4)).toBe(4);
    expect(fitKg(owned('goblet_squat', null), 11)).toBe(11);
  });

  it('bestimmen den nächsten Schritt, aber nie einen viel zu schweren', () => {
    const e = owned('goblet_squat', [4, 6, 12]);
    expect([weightStep(e, 4), weightStep(e, 6), weightStep(e, 12)]).toEqual([2, 0, 0]);
    expect([lighter(e, 12), lighter(e, 4)]).toEqual([6, 0]);
    expect([stepKg(e, 6, true), stepKg(e, 12, true), stepKg(e, 6, false), stepKg(e, 4, false)]).toEqual([12, 13, 4, 3]);
    expect([weightStep(e, 0), weightStep(owned('lunge', [20]), 0)]).toEqual([4, 0]);
    expect(repsBeforeMore(e, 12, 8, 12)).toBe(12);
    expect(repsBeforeMore(e, 4, 8, 12)).toBeGreaterThan(20);
  });
});

describe('Hanteln im Profil', () => {
  it('zählen nur, wenn man sie dort auch sieht', () => {
    const p = { venue: 'home' as const, dumbbells: true, dumbbellKg: [5] };
    expect(ownDumbbells(p)).toEqual([5]);
    expect(ownDumbbells({ ...p, dumbbells: null })).toEqual([5]);
    expect(ownDumbbells({ ...p, dumbbells: false })).toBeNull();
    expect(ownDumbbells({ ...p, venue: 'gym' })).toBeNull();
  });
});

describe('Plan mit eigenen Hanteln', () => {
  it('nennt nur Gewichte, die es gibt', () => {
    for (const kgs of [[5], [10], [2, 5], [4, 8, 12], [20]]) {
      const { plan } = proposePlan(equip(kgs), home, NO_WISHES, {});
      for (const e of plan.days.flatMap((d) => d.exercises)) if (e.targetWeightKg > 0) expect(kgs).toContain(e.targetWeightKg);
    }
  });

  it('lässt weg, wofür jede Hantel zu schwer ist', () => {
    const { plan } = proposePlan(equip([10]), home, NO_WISHES, {});
    expect(plan.days.flatMap((d) => d.exercises.map((e) => e.exerciseId))).not.toContain('lateral_raise');
  });
});

describe('Training mit eigenen Hanteln', () => {
  const { plan: proposed } = proposePlan(EXERCISES, home, NO_WISHES, {});
  const plan = planFrom(proposed);
  const item = plan.days[0].exercises.find((e) => e.exercise.equipment === 'dumbbell')!;
  const only = (i: PlanExercise): Plan => ({ ...plan, days: [{ ...plan.days[0], exercises: [i] }] });

  it('gilt nur zu Hause', () => {
    expect(equipDay(plan.days[0], 'gym', [3])).toEqual(plan.days[0]);
    expect(equipDay(plan.days[0], 'dumbbells', [3]).exercises.find((e) => e.id === item.id)!.targetWeightKg).toBe(3);
  });

  it('übernimmt kein Gewicht aus dem Studio, das zu Hause fehlt', () => {
    const own = { ...item, exercise: owned(item.exercise.id, [5, 10]), targetWeightKg: 10 };
    expect(suggestSet(own, 1, [], [log(item.exercise.id, '2026-12-28', 1, 14, 10)]).weightKg).toBe(10);
  });

  it('steigert über Sätze, wenn die nächste Hantel fehlt', () => {
    const i = { ...item, targetSets: 2, targetWeightKg: 10 };
    const suggest = (kgs: number[], sets: LoggedSet[]) => planSuggestions(only(i), EXERCISES, sets, [], {}, '2026-12-30', [], kgs);
    const logs = [1, 2].map((n) => log(i.exercise.id, '2026-12-28', n, 10, i.targetRepsMax));
    expect(suggest([5, 10], logs)).toMatchObject([{ change: { type: 'adjust_volume', targetSets: 3 } }]);
    const heavy = logs.map((l) => ({ ...l, reps: 30 }));
    expect(suggest([10, 12], heavy)).toMatchObject([{ change: { type: 'adjust_weight', toKg: 12 } }]);
    // Der zweite Satz ging mit einer Hantel, die es nicht mehr gibt.
    const mixed = logs.map((l, n) => ({ ...l, weightKg: n === 0 ? 8 : 10 }));
    expect(suggest([8], mixed)).toMatchObject([{ change: { type: 'adjust_volume' } }]);
    expect(suggest([8, 10], mixed)).toMatchObject([{ change: { type: 'adjust_weight', toKg: 10 } }]);
  });

  it('schlägt keinen Ersatz vor, für den jede Hantel zu schwer ist', () => {
    const press = { ...item, exercise: owned('db_shoulder_press', null), targetWeightKg: 10 };
    const pain = [1, 2].map((n) => ({ ...log('db_shoulder_press', '2026-12-28', n, 10, 10), painFlag: 'elbow' as const }));
    const to = (kgs: number[] | null) => planSuggestions(only(press), EXERCISES, pain, [], {}, '2026-12-30', [], kgs).map((s) => s.change.type === 'swap_exercise' && s.change.toExerciseId);
    expect(to([10])).not.toContain('lateral_raise');
  });

  it('lässt eine selbst ausgesuchte Übung stehen, auch wenn die Hantel schwer ist', () => {
    const one = only({ ...item, exercise: owned('db_shoulder_press', null), targetWeightKg: 10 });
    const input: DayInput = {
      plan: one, planned: one.days[0], sets: [], exercises: EXERCISES, dumbbells: [10], kg: {}, trained: [], experience: 'beginner', joints: [],
      changes: [{ type: 'setup', setup: { ...NO_SETUP, place: 'dumbbells' }, changes: [] }],
    };
    const day = applyDayChanges(one.days[0], chooseExercise(input, item.id, 'lateral_raise'), EXERCISES);
    expect(day.exercises.map((e) => e.exercise.id)).toEqual(['lateral_raise']);
  });

  it('macht „Leichter“ mit der nächsten leichteren Hantel, sonst mit weniger Wiederholungen', () => {
    const one = only({ ...item, targetWeightKg: 10 });
    const input: DayInput = { plan: one, planned: one.days[0], changes: [], sets: [], exercises: EXERCISES, kg: {}, trained: [], experience: 'beginner', joints: [] };
    const today = (dumbbells: number[], kg = {}) =>
      equipDay(applyDayChanges(one.days[0], arrangeDay({ ...input, dumbbells, kg }, { ...NO_SETUP, lighter: true }), EXERCISES), 'dumbbells', dumbbells).exercises[0];
    expect(today([5, 10])).toMatchObject({ targetWeightKg: 5, targetRepsMin: item.targetRepsMin });
    // Zuletzt im Studio mit 14 kg, zu Hause wären es 10.
    expect(today([5, 10], { [item.exercise.id]: 14 }).targetWeightKg).toBe(5);
    expect(today([10]).targetWeightKg).toBe(10);
    expect(today([10]).targetRepsMin).toBeLessThan(item.targetRepsMin);
  });
});
