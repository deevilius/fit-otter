import { beforeEach, describe, expect, it } from 'vitest';
import { getPlanLogs, saveSet } from '../src/db/repositories/logs';
import { addPlanExercise, createPlan, getActivePlan, savePlanExercise } from '../src/db/repositories/plans';
import { decide, getDecided, replacePending } from '../src/db/repositories/suggestions';
import { migrate } from '../src/db/schema';
import { EXERCISES } from '../src/db/seed';
import type { Db, Exercise, Joint, LoggedSet, Plan, PlanExercise, Suggestion } from '../src/db/types';
import { planSuggestions, substitute, swapTargets } from '../src/lib/suggestions';
import { EFFORT } from '../src/lib/workout';
import { memoryDb } from './memoryDb';
import { seedSample } from './samplePlan';

const TODAY = '2026-12-28';
const find = (id: string) => EXERCISES.find((e) => e.id === id)!;
const row = (id: string, over: Partial<PlanExercise> = {}): PlanExercise => ({
  id: 1, dayIndex: 0, orderIndex: 0, weightSetOn: null, exercise: find(id),
  targetSets: 3, targetRepsMin: 8, targetRepsMax: 12, targetWeightKg: 40, ...over,
});
const NO_WEEKDAY = { weekday: null, place: null, cardio: null };
const planOf = (...exercises: PlanExercise[]): Plan => ({ id: 'p', name: 'Test', targetDaysPerWeek: 3, createdOn: null, days: [{ ...NO_WEEKDAY, dayIndex: 0, name: 'A', exercises }] });

let nextId = 1;
const session = (exerciseId: string, date: string, weightKg: number, reps: number[], over: { rir?: number; painFlag?: Joint; dayIndex?: number } = {}): LoggedSet[] =>
  reps.map((r, i) => ({
    id: nextId++, date, planId: 'p', dayIndex: over.dayIndex ?? 0, exerciseId, setNumber: i + 1, weightKg, reps: r, rir: over.rir ?? null, painFlag: over.painFlag ?? null,
  }));
const suggest = (plan: Plan, logs: LoggedSet[], decided: Suggestion[] = [], exercises: Exercise[] = EXERCISES) =>
  planSuggestions(plan, exercises, logs, decided, {}, TODAY);
const bench = planOf(row('bench_press'));

describe('Steigerung', () => {
  it('lässt sich von einem schweren Zusatzsatz nicht täuschen', () => {
    const logs = session('bench_press', '2026-12-21', 40, [12, 12, 12, 5]);
    logs[3].weightKg = 45;
    expect(suggest(bench, logs)).toMatchObject([{ change: { fromKg: 40, toKg: 42.5 } }]);
  });

  it('gibt ohne Gewicht erst am nächsten Tag einen Satz mehr', () => {
    expect(suggest(planOf(row('push_up', { targetWeightKg: 0 })), session('push_up', TODAY, 0, [12, 12, 12]))).toEqual([]);
  });

  it('kommt erst, wenn alle Sätze das obere Ende erreichen', () => {
    expect(suggest(bench, session('bench_press', '2026-12-21', 40, [12, 12, 11]))).toEqual([]);
    expect(suggest(bench, session('bench_press', '2026-12-21', 40, [12, 12]))).toEqual([]);
    expect(suggest(bench, session('bench_press', '2026-12-21', 40, [12, 13, 12]))).toMatchObject([
      { rule: 'progress', basis: '2026-12-21', change: { type: 'adjust_weight', fromKg: 40, toKg: 42.5 } }]);
  });

  it('erkennt an der RIR ein zu leichtes Gewicht', () => {
    expect(suggest(bench, session('bench_press', '2026-12-21', 40, [9, 9, 9], { rir: EFFORT.easy }))).toMatchObject([{ change: { toKg: 42.5 } }]);
    expect(suggest(bench, session('bench_press', '2026-12-21', 40, [9, 9, 9], { rir: EFFORT.right }))).toEqual([]);
    expect(suggest(bench, session('bench_press', '2026-12-21', 40, [9, 9, 9], { rir: 3 }))).toEqual([]);
    expect(suggest(bench, session('bench_press', '2026-12-21', 40, [7, 7, 7], { rir: 4 }))).toEqual([]);
  });

  it('richtet den Sprung nach Übung und Gewicht', () => {
    for (const [id, kg, toKg] of [['leg_press', 60, 65], ['leg_curl', 25, 27.5], ['lateral_raise', 5, 6], ['db_bench_press', 14, 16]] as const) {
      expect(suggest(planOf(row(id)), session(id, '2026-12-21', kg, [12, 12, 12])), id).toMatchObject([{ change: { toKg } }]);
    }
  });

  it('gleicht bei gemischten Gewichten erst alle Sätze an', () => {
    const logs = session('bench_press', '2026-12-21', 40, [12, 12, 12]);
    logs[2].weightKg = 35;
    expect(suggest(bench, logs)).toMatchObject([{ change: { fromKg: 35, toKg: 40 } }]);
  });

  it('steigert ohne Gewicht erst Sätze, dann Wiederholungen bis zur Grenze', () => {
    const at = (targetSets: number, targetRepsMax: number) => suggest(
      planOf(row('push_up', { targetSets, targetRepsMax, targetWeightKg: 0 })), session('push_up', '2026-12-21', 0, Array(targetSets).fill(targetRepsMax)));
    expect(at(3, 15)).toMatchObject([{ change: { type: 'adjust_volume', targetSets: 4, targetRepsMax: 15 } }]);
    expect(at(4, 15)).toMatchObject([{ change: { type: 'adjust_volume', targetSets: 4, targetRepsMin: 10, targetRepsMax: 17 } }]);
    expect(at(4, 20)).toEqual([]);
  });

  it('wartet heute, bis die Übung fertig ist, und achtet ein von Hand gesetztes Gewicht', () => {
    expect(suggest(bench, session('bench_press', TODAY, 40, [12, 12]))).toEqual([]);
    expect(suggest(bench, session('bench_press', TODAY, 40, [12, 12, 12]))).toHaveLength(1);
    const changed = planOf(row('bench_press', { targetWeightKg: 45, weightSetOn: '2026-12-22' }));
    expect(suggest(changed, session('bench_press', '2026-12-21', 40, [12, 12, 12]))).toEqual([]);
  });
});

describe('Stufen', () => {
  const wall = planOf(row('wall_push_up', { targetWeightKg: 0 }));
  const good = (date: string, over = {}) => session('wall_push_up', date, 0, [12, 12, 12], over);

  it('gehen erst nach zwei guten Einheiten hoch, nicht nach einer und nicht, wenn es schwer war', () => {
    expect(suggest(wall, good('2026-12-21'))).toEqual([]);
    expect(suggest(wall, [...good('2026-12-19'), ...good('2026-12-21', { rir: EFFORT.hard })])).toEqual([]);
    expect(suggest(wall, [...good('2026-12-19'), ...good('2026-12-21', { rir: EFFORT.right })])).toMatchObject([
      { rule: 'progress', change: { type: 'swap_exercise', toExerciseId: 'table_push_up', targets: { targetSets: 3, targetRepsMin: 8, targetRepsMax: 15, targetWeightKg: 0 } } }]);
  });

  it('kommen an jedem Tag, an dem die Übung steht', () => {
    const twoDays: Plan = { ...wall, days: [wall.days[0], { ...wall.days[0], dayIndex: 1, name: 'B', exercises: [row('wall_push_up', { id: 2, dayIndex: 1, targetWeightKg: 0 })] }] };
    const logs = [...good('2026-12-15'), ...good('2026-12-17', { dayIndex: 1 }), ...good('2026-12-19'), ...good('2026-12-21', { dayIndex: 1 })];
    expect(suggest(twoDays, logs).map((s) => [s.dayIndex, s.change.type === 'swap_exercise' && s.change.toExerciseId])).toEqual([[0, 'table_push_up'], [1, 'table_push_up']]);
  });

  it('öffnen ein heute fertiges Training nicht wieder', () => {
    expect(suggest(wall, [...good('2026-12-21'), ...good(TODAY)])).toEqual([]);
  });

  it('werden nach einem Nein nicht wieder angeboten, dann kommt ein Satz mehr', () => {
    const logs = [...good('2026-12-19'), ...good('2026-12-21')];
    const decided: Suggestion[] = [{ ...suggest(wall, logs)[0], id: 1, status: 'rejected' }];
    expect(suggest(wall, [...logs, ...good('2026-12-23')], decided)).toMatchObject([{ change: { type: 'adjust_volume', targetSets: 4 } }]);
  });

  it('gehen nach zwei schwachen Einheiten eine zurück', () => {
    const table = planOf(row('table_push_up', { targetWeightKg: 0 }));
    const weak = [...session('table_push_up', '2026-12-19', 0, [6, 5, 5]), ...session('table_push_up', '2026-12-21', 0, [6, 5, 4])];
    expect(suggest(table, weak)).toMatchObject([{ rule: 'too_heavy', change: { type: 'swap_exercise', toExerciseId: 'wall_push_up' } }]);
  });

  it('steigern Halteübungen oben in Sekunden, höchstens bis eine Minute', () => {
    const at = (max: number) => suggest(planOf(row('plank', { targetSets: 4, targetRepsMin: 20, targetRepsMax: max, targetWeightKg: 0 })), session('plank', '2026-12-21', 0, Array(4).fill(max)));
    expect(at(40)).toMatchObject([{ change: { targetRepsMin: 30, targetRepsMax: 50 }, reason: expect.stringContaining('Sekunden') }]);
    expect(at(60)).toEqual([]);
  });

  it('übertragen beim Tausch keine Wiederholungen auf Sekunden', () => {
    expect(swapTargets(row('crunch', { targetWeightKg: 0 }), find('plank'), {})).toMatchObject({ targetRepsMin: 20, targetRepsMax: 40 });
  });
});

describe('Zu schwer und Plateau', () => {
  it('senkt erst nach zwei schwachen Einheiten', () => {
    const first = session('bench_press', '2026-12-18', 40, [7, 6, 6]);
    expect(suggest(bench, first)).toEqual([]);
    expect(suggest(bench, [...first, ...session('bench_press', '2026-12-21', 40, [8, 7, 6])])).toMatchObject([
      { rule: 'too_heavy', change: { fromKg: 40, toKg: 35 } }]);
  });

  it('zählt abgebrochene Einheiten nicht mit', () => {
    const split = [...session('bench_press', '2026-12-20', 40, [7, 6]), ...session('bench_press', '2026-12-21', 40, [6])];
    expect(suggest(bench, split)).toEqual([]);
    const short = session('bench_press', '2026-12-01', 40, [10]);
    expect(suggest(bench, [...short, ...stuck(3).slice(0, 9)])).toEqual([]);
  });

  const stuck = (from: number, kg = 40) => [0, 1, 2, 3].flatMap((i) => session('bench_press', `2026-12-${String(from + i * 2).padStart(2, '0')}`, kg, [10, 9, 9]));

  it('erkennt drei Einheiten ohne Fortschritt, aber nicht früher und nicht bei Fortschritt', () => {
    expect(suggest(bench, stuck(1).slice(0, 9))).toEqual([]);
    expect(suggest(bench, stuck(1))).toMatchObject([{ rule: 'plateau', change: { type: 'adjust_weight', toKg: 35 } }]);
    const better = stuck(1);
    better.at(-1)!.reps = 10;
    expect(suggest(bench, better)).toEqual([]);
  });

  it('hält sinkende Wiederholungen nach mehr Gewicht nicht für ein Plateau', () => {
    const logs = [
      ...session('bench_press', '2026-12-01', 40, [12, 12, 12]), ...session('bench_press', '2026-12-03', 42.5, [8, 8, 8]),
      ...session('bench_press', '2026-12-05', 42.5, [9, 8, 8]), ...session('bench_press', '2026-12-07', 42.5, [9, 9, 8]),
    ];
    expect(suggest(bench, logs)).toEqual([]);
  });

  it('schlägt beim nächsten Plateau eine andere Übung vor', () => {
    const logs = stuck(1);
    const [first] = suggest(bench, logs);
    const decided: Suggestion[] = [{ ...first, id: 1, status: 'accepted' }];
    expect(suggest(bench, logs, decided)).toEqual([]);
    expect(suggest(bench, [...logs, ...stuck(10, 35).slice(0, 9)], decided)).toEqual([]);
    expect(suggest(bench, [...logs, ...stuck(10, 35)], decided)).toMatchObject([
      { rule: 'plateau', change: { type: 'swap_exercise', toExerciseId: 'chest_press_machine' } }]);
  });
});

describe('Schmerz und Ersatz', () => {
  it('geht vor Steigerung und meidet das Gelenk', () => {
    const logs = session('bench_press', '2026-12-21', 40, [12, 12, 12], { painFlag: 'elbow' });
    const [s] = suggest(bench, logs);
    expect(s).toMatchObject({ rule: 'pain', change: { type: 'swap_exercise', toExerciseId: 'cable_fly', targets: { targetSets: 3, targetWeightKg: 7.5 } } });
    expect(suggest(bench, logs, [{ ...s, id: 1, status: 'rejected' }])).toEqual([]);
  });

  it('ersetzt bei Schulterschmerz kein Drücken durch anderes Drücken', () => {
    expect(suggest(bench, session('bench_press', '2026-12-21', 40, [12, 12, 12], { painFlag: 'shoulder' }))).toMatchObject([
      { rule: 'pain', change: { type: 'adjust_weight', toKg: 35 }, reason: expect.stringContaining('lass die Übung weg') }]);
  });

  it('kommt sofort, auch mitten in der Übung', () => {
    expect(suggest(bench, session('bench_press', TODAY, 40, [8], { painFlag: 'elbow' }))).toMatchObject([{ change: { toExerciseId: 'cable_fly' } }]);
  });

  it('senkt das Gewicht, wenn es keinen Ersatz gibt', () => {
    const calves = planOf(row('calf_raise'));
    expect(suggest(calves, session('calf_raise', '2026-12-21', 40, [12, 12, 12], { painFlag: 'ankle' }))).toMatchObject([
      { rule: 'pain', change: { type: 'adjust_weight', fromKg: 40, toKg: 35 } }]);
  });

  it('bleibt bei den Geräten des Plans und nimmt nichts, was am selben Tag schon dran ist', () => {
    const home = planOf(row('db_shoulder_press'), row('push_up'));
    for (const e of home.days[0].exercises.map((x) => x.exercise)) {
      const to = substitute(home, EXERCISES, e, [], 0);
      expect(['dumbbell', 'bodyweight'], e.id).toContain(to!.equipment);
      expect(to!.muscleGroup).toBe(e.muscleGroup);
    }
    expect(substitute(planOf(row('bench_press'), row('chest_press_machine')), EXERCISES, find('bench_press'), ['shoulder'], 0)).toBeNull();
  });

  it('hebt ein von Hand gesenktes Gewicht nicht wieder an', () => {
    const calves = planOf(row('calf_raise', { targetWeightKg: 20, weightSetOn: '2026-12-22' }));
    expect(suggest(calves, session('calf_raise', '2026-12-21', 40, [12, 12, 12], { painFlag: 'ankle' }))).toEqual([]);
  });

  it('bringt kein Gelenk ins Spiel, das gemeldet wurde oder im Plan fehlt', () => {
    const plan = planOf(row('seated_row'), row('lateral_raise'));
    expect(substitute(plan, EXERCISES, find('seated_row'), ['shoulder'], 0)!.jointStress).toEqual(['elbow']);
    expect(substitute(plan, EXERCISES, find('seated_row'), ['elbow'], 0)).toBeNull();
    // Das Handgelenk fehlt im Plan, also kommt kein Bankdrücken mit der Langhantel.
    expect(substitute(planOf(row('chest_press_machine')), EXERCISES, find('chest_press_machine'), [], 0)!.jointStress).not.toContain('wrist');
  });

  it('meidet Beschwerden aus dem Profil, auch wenn der Plan die Stelle schon belastet', () => {
    const plan = planOf(row('wall_push_up', { targetWeightKg: 0 }), row('db_row'));
    const logs = session('wall_push_up', '2026-12-21', 0, [8, 8, 8], { painFlag: 'wrist' });
    expect(planSuggestions(plan, EXERCISES, logs, [], {}, TODAY)).toMatchObject([{ change: { toExerciseId: 'db_bench_press' } }]);
    expect(planSuggestions(plan, EXERCISES, logs, [], {}, TODAY, ['elbow'])).toEqual([]);
  });

  it('nimmt zuerst Übungen, die die App erklären kann', () => {
    const plan = planOf(row('knee_plank', { targetWeightKg: 0 }));
    expect(substitute(plan, EXERCISES, find('knee_plank'), ['shoulder'], 0)!.id).toMatch(/^dead_bug/);
  });

  it('gibt zwei Übungen nicht denselben Ersatz', () => {
    const both = planOf(row('biceps_curl'), row('seated_row'), row('lat_pulldown'));
    const logs = ['seated_row', 'lat_pulldown'].flatMap((id) => session(id, '2026-12-21', 30, [8, 8, 8], { painFlag: 'shoulder' }));
    const ids = suggest(both, logs).flatMap((s) => (s.change.type === 'swap_exercise' ? [s.change.toExerciseId] : []));
    expect(ids.length).toBe(2);
    expect(new Set(ids).size).toBe(2);
  });
});

describe('Gleiche Übung an zwei Tagen', () => {
  const twice: Plan = {
    id: 'p', name: 'Test', targetDaysPerWeek: 2, createdOn: null, days: [
      { ...NO_WEEKDAY, dayIndex: 0, name: 'A', exercises: [row('bench_press', { targetSets: 4, targetRepsMin: 4, targetRepsMax: 6 })] },
      { ...NO_WEEKDAY, dayIndex: 1, name: 'B', exercises: [row('bench_press', { id: 2, dayIndex: 1, targetRepsMin: 6, targetRepsMax: 10 })] },
    ],
  };

  it('bewertet jeden Tag nach seinen eigenen Zielen', () => {
    const a = session('bench_press', '2026-12-18', 60, [5, 5, 5, 5]);
    const b = session('bench_press', '2026-12-21', 60, [5, 5, 6], { dayIndex: 1 });
    expect(suggest(twice, [...a, ...b])).toEqual([]);
    const top = session('bench_press', '2026-12-23', 60, [6, 6, 6, 6]);
    expect(suggest(twice, [...a, ...b, ...top])).toMatchObject([{ dayIndex: 0, change: { toKg: 62.5 } }]);
  });

  it('meldet Schmerz für beide Tage', () => {
    const logs = session('bench_press', '2026-12-21', 60, [5], { painFlag: 'shoulder' });
    expect(suggest(twice, logs).map((s) => s.dayIndex)).toEqual([0, 1]);
  });
});

describe('Entscheidung', () => {
  let db: Db;
  let plan: Plan;
  const evaluate = async () => {
    plan = (await getActivePlan(db))!;
    return replacePending(db, planSuggestions(plan, EXERCISES, await getPlanLogs(db, plan.id), await getDecided(db, plan.id), {}, TODAY), TODAY);
  };
  const log = async (reps: number[], painFlag: Joint | null = null) => {
    for (const [i, r] of reps.entries()) {
      await saveSet(db, { date: TODAY, planId: plan.id, dayIndex: 0, exerciseId: 'bench_press', setNumber: i + 1, weightKg: 30, reps: r, rir: null, painFlag });
    }
  };
  const item = async () => (await getActivePlan(db))!.days[0].exercises[1];
  beforeEach(async () => {
    db = memoryDb();
    await migrate(db);
    await seedSample(db);
    plan = (await getActivePlan(db))!;
  });

  it('übernimmt angenommenes Gewicht genau einmal in den Plan', async () => {
    await log([10, 10, 10]);
    const [s] = await evaluate();
    expect(s.reason).toContain('allen 3 Sätzen');
    await decide(db, s.id, true, TODAY);
    expect(await item()).toMatchObject({ targetWeightKg: 32.5, weightSetOn: TODAY });
    await savePlanExercise(db, (await item()).id, 'bench_press', { targetSets: 3, targetRepsMin: 6, targetRepsMax: 10, targetWeightKg: 50 }, TODAY);
    await decide(db, s.id, true, TODAY);
    expect((await item()).targetWeightKg).toBe(50);
    expect(await evaluate()).toEqual([]);
  });

  it('lässt den Plan beim Ablehnen unverändert und fragt zur selben Einheit nicht noch einmal', async () => {
    await log([10, 10, 10]);
    const [s] = await evaluate();
    await decide(db, s.id, false, TODAY);
    expect((await item()).targetWeightKg).toBe(30);
    expect(await evaluate()).toEqual([]);
  });

  it('tauscht die Übung samt Zielwerten', async () => {
    await log([8], 'elbow');
    const [s] = await evaluate();
    await decide(db, s.id, true, TODAY);
    expect(await item()).toMatchObject({ exercise: { id: 'cable_fly' }, targetSets: 3, targetRepsMin: 6, targetRepsMax: 10, targetWeightKg: 7.5 });
  });

  it('ändert nur den betroffenen Tag und räumt nach einem neuen Plan auf', async () => {
    await addPlanExercise(db, plan.id, 1, 'bench_press', { targetSets: 4, targetRepsMin: 4, targetRepsMax: 6, targetWeightKg: 45 }, '2026-12-01');
    await log([10, 10, 10]);
    const [s] = await evaluate();
    await decide(db, s.id, true, TODAY);
    expect((await item()).targetWeightKg).toBe(32.5);
    expect((await getActivePlan(db))!.days[1].exercises.at(-1)).toMatchObject({ targetSets: 4, targetWeightKg: 45 });
    await log([10, 10, 10], 'shoulder');
    expect(await evaluate()).not.toEqual([]);
    await createPlan(db, 'neu', { name: 'Neu', days: [{ name: 'A', exercises: [] }] }, TODAY);
    expect(await evaluate()).toEqual([]);
  });

  it('behält unveränderte Vorschläge und entfernt überholte', async () => {
    await log([10, 10, 10]);
    const [s] = await evaluate();
    expect((await evaluate()).map((x) => x.id)).toEqual([s.id]);
    await log([10, 10, 9]);
    expect(await evaluate()).toEqual([]);
  });
});
