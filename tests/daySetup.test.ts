import { beforeEach, describe, expect, it } from 'vitest';
import { getLastStrength, getLastWeights, getPlanLogs, getPreviousSets, getTrained, saveSet } from '../src/db/repositories/logs';
import { createPlan, getActivePlan } from '../src/db/repositories/plans';
import { migrate } from '../src/db/schema';
import { EXERCISES, seed } from '../src/db/seed';
import type { DayChange, DaySetup, Db, Experience, Joint, LoggedSet, NewSet, Place, Plan } from '../src/db/types';
import { applyDayChanges } from '../src/lib/dayRules';
import { arrangeDay, canChoose, choicesFor, chooseExercise, miniFor, NO_SETUP, setupOf, type DayInput } from '../src/lib/daySetup';
import { introEdits, movementOf } from '../src/lib/ladders';
import { fitsPlace, NO_WISHES, proposePlan } from '../src/lib/planRules';
import { dayMinutes, suggestSet } from '../src/lib/workout';
import { memoryDb } from './memoryDb';

const TODAY = '2026-12-29';
const JOINTS: Joint[] = ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle'];
let db: Db;
let plan: Plan;
let count = 0;
const planFor = async (place: Place, experience: Experience = 'beginner') => {
  await createPlan(db, `p${count++}`, proposePlan(EXERCISES, { goal: 'fitness', experience, place, days: 2, minutes: 30, joints: [] }, NO_WISHES, {}).plan, TODAY);
  plan = (await getActivePlan(db))!;
};
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await seed(db);
  await planFor('gym');
});

const arrange = (patch: Partial<DaySetup>, over: Partial<DayInput> = {}) => {
  const changes = over.changes ?? [];
  return arrangeDay({ plan, planned: plan.days[0], changes, sets: [], exercises: EXERCISES, kg: {}, trained: [], experience: 'beginner', joints: [], ...over }, { ...setupOf(changes), ...patch });
};
const day = (changes: DayChange[]) => applyDayChanges(plan.days[0], changes, EXERCISES);
const ids = (changes: DayChange[]) => day(changes).exercises.map((i) => i.exercise.id);
const logged = (exerciseId: string, count: number): LoggedSet[] => Array.from({ length: count }, (_, i) => ({
  id: i + 1, date: TODAY, planId: plan.id, dayIndex: 0, exerciseId, setNumber: i + 1, weightKg: 20, reps: 10, rir: null, painFlag: null,
}));

describe('Ort heute', () => {
  it('erhält an jedem Ort jede Bewegung und nimmt nur, was dort geht', async () => {
    for (const experience of ['beginner', 'returning', 'advanced'] as const) {
      for (const from of ['gym', 'dumbbells', 'none'] as const) {
        await planFor(from, experience);
        for (const planned of plan.days) {
          for (const to of ['gym', 'dumbbells', 'none'] as const) {
            const after = applyDayChanges(planned, arrange({ place: to }, { planned, experience }), EXERCISES);
            const label = `${experience} ${from} → ${to} ${planned.name}`;
            const moves = (items: typeof after.exercises) => [...new Set(items.map((i) => movementOf(i.exercise)))].sort();
            expect(moves(after.exercises), label).toEqual(moves(planned.exercises));
            expect(after.exercises.every((i) => fitsPlace(i.exercise, to)), label).toBe(true);
            expect(new Set(after.exercises.map((i) => i.exercise.id)).size, label).toBe(after.exercises.length);
            expect(after.place).toBe(to);
          }
        }
      }
    }
  });

  it('führt zurück zum Plan', () => {
    const home = arrange({ place: 'none' });
    expect(ids(home)).not.toEqual(ids([]));
    expect(arrange({ place: null }, { changes: home })).toEqual([]);
  });

  it('nimmt die zuletzt trainierte Stufe und bekannte Gewichte', async () => {
    expect(ids(arrange({ place: 'none' }))).toContain('wall_push_up');
    expect(ids(arrange({ place: 'none' }, { trained: ['wall_push_up', 'knee_push_up'] }))).toContain('knee_push_up');
    await planFor('none');
    const press = day(arrange({ place: 'gym' }, { kg: { chest_press_machine: 32.5 } })).exercises.find((i) => i.exercise.id === 'chest_press_machine');
    expect(press?.targetWeightKg).toBe(32.5);
  });

  it('bringt keine Übung für eine Stelle, die wehtut', () => {
    const inputs: [Partial<DaySetup>, Partial<DayInput>][] = [
      [{ place: 'none', joints: ['shoulder'] }, {}], [{ place: 'none' }, { changes: [{ type: 'spare', joints: ['shoulder'] }] }],
    ];
    for (const [patch, over] of inputs) expect(day(arrange(patch, over)).exercises.some((i) => i.exercise.jointStress.includes('shoulder'))).toBe(false);
  });

  it('lässt Begonnenes stehen, auch beim Zurückwechseln', () => {
    const first = ids([])[0];
    expect(ids(arrange({ place: 'none' }, { sets: logged(first, 1) }))[0]).toBe(first);
    const home = arrange({ place: 'none' });
    const begun = ids(home)[0];
    const back = arrange({ place: null }, { changes: home, sets: logged(begun, 1) });
    expect(ids(back)).toEqual([begun, ...ids([]).slice(1)]);
  });
});

describe('Kürzer, leichter, etwas zwickt', () => {
  it('kürzt um etwa ein Drittel bis die Hälfte und behält jede Übung', () => {
    const after = day(arrange({ shorter: true }));
    expect(ids(arrange({ shorter: true }))).toEqual(ids([]));
    expect(dayMinutes(after.exercises)).toBeLessThanOrEqual(dayMinutes(plan.days[0].exercises) * 0.7);
  });

  it('nimmt eine leichtere Stufe, weniger Gewicht oder weniger Wiederholungen', async () => {
    const press = plan.days[0].exercises.find((i) => i.targetWeightKg > 0)!;
    const eased = day(arrange({ lighter: true }, { kg: { [press.exercise.id]: 50 } })).exercises.find((i) => i.id === press.id)!;
    expect(eased).toMatchObject({ targetWeightKg: 45, eased: 'lighter' });
    // Heute zählt die leichtere Vorgabe, nicht das letzte Gewicht.
    expect(suggestSet(eased, 1, [], logged(press.exercise.id, 1))).toEqual({ weightKg: 45, reps: eased.targetRepsMin });
    await planFor('none', 'returning');
    expect(ids(arrange({ lighter: true }))).toContain('knee_push_up');
  });

  it('macht mit jeder Einstellung kein Training schwerer', async () => {
    for (const place of ['gym', 'none'] as const) {
      await planFor(place, 'advanced');
      const after = day(arrange({ lighter: true })).exercises;
      plan.days[0].exercises.forEach((i, n) => {
        expect(after[n].targetSets).toBeLessThanOrEqual(i.targetSets);
        const same = after[n].exercise.id === i.exercise.id;
        if (same) expect(after[n].targetWeightKg < i.targetWeightKg || after[n].targetRepsMin < i.targetRepsMin, i.exercise.id).toBe(true);
      });
    }
  });

  it('sucht Ersatz am heutigen Ort', async () => {
    for (const from of ['gym', 'dumbbells', 'none'] as const) {
      await planFor(from, 'returning');
      for (const planned of plan.days) for (const place of ['gym', 'dumbbells', 'none'] as const) for (const joint of JOINTS) {
        const after = applyDayChanges(planned, arrange({ place, joints: [joint] }, { planned, experience: 'returning' }), EXERCISES);
        expect(after.exercises.filter((i) => !fitsPlace(i.exercise, place)).map((i) => i.exercise.id), `${from} → ${place}, ${joint}`).toEqual([]);
      }
    }
  });

  it('schließt für jede Stelle alle Übungen aus, die sie belasten', () => {
    for (const joint of JOINTS) expect(day(arrange({ joints: [joint] })).exercises.some((i) => i.exercise.jointStress.includes(joint)), joint).toBe(false);
  });

  it('lässt jede Einstellung einzeln zurücknehmen', () => {
    let changes: DayChange[] = [];
    for (const patch of [{ place: 'none' as const }, { shorter: true }, { lighter: true }, { joints: ['knee' as const] }]) changes = arrange(patch, { changes });
    expect(changes).toHaveLength(1);
    changes = arrange({ lighter: false }, { changes });
    changes = arrange({ joints: [] }, { changes });
    expect(changes).toEqual(arrange({ place: 'none', shorter: true }));
    expect(arrange(NO_SETUP, { changes })).toEqual([]);
  });

  it('behält, was der Coach und das Kennenlernen geändert haben', () => {
    const [item] = plan.days[0].exercises;
    const { targetSets, targetRepsMin, targetRepsMax } = item;
    const swap: DayChange = { type: 'swap_exercise', itemId: item.id, fromExerciseId: item.exercise.id, toExerciseId: 'leg_extension', targets: { targetSets, targetRepsMin, targetRepsMax, targetWeightKg: 20 } };
    expect(ids(arrange({ shorter: true }, { changes: [swap] }))[0]).toBe('leg_extension');
    const home = arrange({ place: 'none' });
    const push = day(home).exercises.find((i) => i.exercise.id === 'wall_push_up')!;
    const step: DayChange = { type: 'swap_exercise', itemId: push.id, fromExerciseId: 'wall_push_up', toExerciseId: 'table_push_up', targets: { targetSets: 2, targetRepsMin: 8, targetRepsMax: 15, targetWeightKg: 0 } };
    const after = arrange({ shorter: true }, { changes: [...home, step] });
    expect(ids(after)).toContain('table_push_up');
    expect(ids(after)).not.toContain('wall_push_up');
  });
});

describe('5-Minuten-Mini', () => {
  it('passt in fünf Minuten, braucht nichts und schont, was wehtut', () => {
    for (const joints of [[], ...JOINTS.map((j) => [j]), ['shoulder', 'knee']] as Joint[][]) {
      const mini = day([{ type: 'mini', items: miniFor(EXERCISES, joints) }]);
      expect(mini.exercises).toHaveLength(3);
      expect(dayMinutes(mini.exercises)).toBeLessThanOrEqual(5);
      expect(mini.exercises.every((i) => i.exercise.equipment === 'bodyweight' && !i.exercise.jointStress.some((j) => joints.includes(j)))).toBe(true);
    }
  });

  it('ersetzt auch einen Ausdauertag und lässt sich zurücknehmen', () => {
    const planned = { ...plan.days[0], cardio: { activity: 'running' as const, minutes: 30 }, exercises: [] };
    const changes = arrange({ mini: true }, { planned });
    expect(applyDayChanges(planned, changes, EXERCISES)).toMatchObject({ name: '5-Minuten-Mini', cardio: null, exercises: [{}, {}, {}] });
    expect(arrange({ mini: false }, { planned, changes })).toEqual([]);
  });
});

describe('Mini mitten im Training', () => {
  it('lässt danach alles, wie es war', () => {
    const first = ids([])[0];
    for (const [before, sets] of [
      [arrange({ place: 'none' }, { sets: logged(first, 1) }), logged(first, 1)],
      [arrange({ place: null }, { changes: arrange({ place: 'none' }), sets: logged('knee_push_up', 1).concat(logged('wall_push_up', 1)) }), logged('wall_push_up', 1)],
    ] as const) {
      const mini = arrange({ mini: true }, { changes: [...before], sets });
      expect(day(mini).name).toBe('5-Minuten-Mini');
      expect(day(arrange({ mini: false }, { changes: mini, sets }))).toEqual(day([...before]));
    }
  });
});

describe('Nach einem leichteren Tag', () => {
  const save = (date: string, weightKg: number, over: Partial<NewSet> = {}) =>
    saveSet(db, { date, planId: plan.id, dayIndex: 0, exerciseId: 'leg_press', setNumber: 1, weightKg, reps: 10, rir: 4, painFlag: null, ...over });

  it('gelten wieder die Werte vom letzten normalen Training', async () => {
    await save('2026-12-20', 60);
    await save('2026-12-23', 45, { eased: 'lighter' });
    expect((await getPreviousSets(db, 'leg_press', TODAY, plan.id, 0))[0].weightKg).toBe(60);
    expect((await getLastWeights(db)).leg_press.kg).toBe(60);
    expect((await getPlanLogs(db, plan.id)).map((l) => l.weightKg)).toEqual([60]);
    await save('2026-12-24', 0, { exerciseId: 'wall_push_up', eased: 'mini' });
    expect(await getTrained(db)).toEqual(['leg_press']);
    // Schmerz zählt trotzdem, und der Satz bleibt ein leichter.
    await save('2026-12-23', 45, { painFlag: 'knee' });
    expect(await getPlanLogs(db, plan.id)).toHaveLength(2);
    expect((await getLastWeights(db)).leg_press.kg).toBe(60);
  });

  it('zählen normale Sätze desselben Tages weiter', async () => {
    await save('2026-12-20', 60);
    await save('2026-12-23', 70);
    await save('2026-12-23', 0, { exerciseId: 'wall_push_up', eased: 'mini' });
    expect((await getLastWeights(db)).leg_press.kg).toBe(70);
    expect(await getLastStrength(db, TODAY)).toBe('2026-12-23');
  });
});

describe('Mitten im Training', () => {
  it('bleibt eine leichtere Übung fertig, wenn etwas anderes geändert wird', () => {
    const [first] = plan.days[0].exercises;
    const changes = arrange({ lighter: true });
    const [now] = day(changes).exercises;
    const after = day(arrange({ joints: ['ankle'] }, { changes, sets: logged(now.exercise.id, now.targetSets) })).exercises.find((i) => i.id === first.id)!;
    expect(after).toMatchObject({ targetSets: now.targetSets, targetWeightKg: now.targetWeightKg, eased: 'lighter' });
  });

  it('behält, was der Coach am anderen Ort weggelassen hat', () => {
    const home = arrange({ place: 'none' });
    const push = day(home).exercises.find((i) => i.exercise.id === 'wall_push_up')!;
    const skip: DayChange = { type: 'shorten_workout', sets: [{ itemId: push.id, exerciseIds: ['wall_push_up'], targetSets: 0 }] };
    const on = arrange({ shorter: true }, { changes: [...home, skip] });
    expect(ids(on)).not.toContain('wall_push_up');
    expect(ids(arrange({ shorter: false }, { changes: on }))).not.toContain('wall_push_up');
  });

  it('gilt die Antwort beim Kennenlernen auch an einem leichteren Tag', () => {
    const item = day(arrange({ lighter: true })).exercises.find((i) => i.targetWeightKg > 0)!;
    const planned = plan.days[0].exercises.find((i) => i.id === item.id)!;
    const less = introEdits(plan, item, { type: 'weight', kg: item.targetWeightKg - 1 });
    expect(less.targets).toMatchObject({ targetSets: planned.targetSets, targetWeightKg: item.targetWeightKg - 1 });
    expect(less.today).toMatchObject([{ targets: { targetWeightKg: item.targetWeightKg - 1 }, eased: 'lighter' }]);
    expect(introEdits(plan, item, { type: 'weight', kg: item.targetWeightKg + 1 }).targets).toBeNull();
  });
});

it('Beschwerden aus dem Profil schließen Ersatz aus, auch wenn der Plan die Stelle schon belastet', async () => {
  await planFor('none');
  plan = { ...plan, days: plan.days.map((d) => ({ ...d, place: 'dumbbells' as const })) };
  const added = (joints: Joint[]) => ids(arrange({ joints: ['wrist'] }, { joints })).filter((id) => !plan.days[0].exercises.some((i) => i.exercise.id === id));
  expect(ids([])).toContain('wall_push_up');
  expect(added([])).toContain('db_floor_press');
  expect(added(['elbow'])).toEqual([]);
});

describe('Selbst ausgesuchte Übung', () => {
  const input = (changes: DayChange[] = [], over: Partial<DayInput> = {}): DayInput =>
    ({ plan, planned: plan.days[0], changes, sets: [], exercises: EXERCISES, kg: {}, trained: [], experience: 'beginner', joints: [], ...over });
  const options = (n: number, over: Partial<Parameters<typeof choicesFor>[0]> = {}) =>
    choicesFor({ planned: plan.days[0], changes: [], exercises: EXERCISES, place: 'gym', joints: [], ...over }, day(over.changes ?? []).exercises[n]);
  const all = (o: ReturnType<typeof choicesFor>) => [...o.matching, ...o.others];

  it('lässt sich an jedem Ort für jede Zeile wählen, auch mit Einstellungen', async () => {
    for (const from of ['gym', 'dumbbells', 'none'] as const) {
      await planFor(from);
      for (const patch of [{}, { lighter: true }, { shorter: true }, { place: from }, { place: from, lighter: true, shorter: true }]) {
        const changes = arrange(patch);
        for (const [n, item] of day(changes).exercises.entries()) {
          for (const to of all(options(n, { changes, place: from }))) {
            const after = chooseExercise(input(changes), item.id, to.id);
            expect(ids(after)[n]).toBe(to.id);
            // Eine spätere Einstellung ändert nichts an der Wahl.
            expect(ids(arrange({ shorter: !setupOf(after).shorter }, { changes: after }))[n]).toBe(to.id);
            expect(ids(arrange({ lighter: !setupOf(after).lighter }, { changes: after }))[n]).toBe(to.id);
          }
        }
      }
    }
  });

  it('nimmt mit der geplanten Übung den Tausch zurück', () => {
    const [item] = plan.days[0].exercises;
    const swapped = chooseExercise(input(), item.id, options(0).matching[0].id);
    expect(chooseExercise(input(swapped), item.id, item.exercise.id)).toEqual([]);
  });

  it('zählt gemachte Sätze mit, auch über mehrere Tausche', () => {
    const [item] = plan.days[0].exercises;
    const [b, c] = options(0).matching;
    const sets = logged(item.exercise.id, 1);
    const first = chooseExercise(input([], { sets }), item.id, b.id);
    expect(day(first).exercises[0]).toMatchObject({ exercise: { id: b.id }, targetSets: Math.max(1, item.targetSets - 1) });
    const second = chooseExercise(input(first, { sets }), item.id, c.id);
    expect(day(second).exercises[0]).toMatchObject({ exercise: { id: c.id }, targetSets: Math.max(1, item.targetSets - 1) });
    expect(day(chooseExercise(input(second, { sets }), item.id, item.exercise.id)).exercises[0]).toMatchObject({ exercise: { id: item.exercise.id }, targetSets: item.targetSets });
    // Die begonnene Übung kommt auch nach „Kürzer“ nicht zurück.
    expect(ids(arrange({ shorter: true }, { changes: second, sets }))[0]).toBe(c.id);
  });

  it('weicht, wenn sie am neuen Ort nicht geht oder eine neue Beschwerde belastet', () => {
    const [item] = plan.days[0].exercises;
    const to = all(options(0)).find((e) => e.equipment === 'machine' && e.jointStress.length > 0)!;
    const changes = chooseExercise(input(), item.id, to.id);
    expect(ids(arrange({ place: 'none' }, { changes }))).not.toContain(to.id);
    expect(ids(arrange({ joints: [to.jointStress[0]] }, { changes }))).not.toContain(to.id);
  });

  it('bietet nichts an, was heute schon dran ist, am Ort nicht geht oder wehtut', () => {
    const list = all(options(0, { place: 'dumbbells', joints: ['shoulder'] }));
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((e) => fitsPlace(e, 'dumbbells') && !e.jointStress.includes('shoulder') && !plan.days[0].exercises.some((i) => i.exercise.id === e.id))).toBe(true);
  });

  it('geht nicht im Mini und nicht bei erledigten Übungen', () => {
    const [item] = plan.days[0].exercises;
    expect(canChoose(item, [])).toBe(true);
    expect(canChoose(item, logged(item.exercise.id, item.targetSets))).toBe(false);
    expect(canChoose(day(arrange({ mini: true })).exercises[0], [])).toBe(false);
  });

  it('lässt einen Tausch in einer anderen Zeile stehen', () => {
    const [a, d] = plan.days[0].exercises;
    const [b, c] = options(0).matching;
    const first = chooseExercise(input(), a.id, b.id);
    expect(all(options(1, { changes: first })).map((e) => e.id)).not.toContain(a.exercise.id);
    const other = all(options(1, { changes: first })).find((e) => e.id !== c.id)!;
    const both = chooseExercise(input(first), d.id, other.id);
    expect(ids(chooseExercise(input(both), a.id, c.id)).slice(0, 2)).toEqual([c.id, other.id]);
  });

  it('rechnet bei „Leichter“ und „Kürzer“ mit den schon gemachten Sätzen', () => {
    const item = plan.days[0].exercises.find((i) => i.targetSets === 3)!;
    const n = plan.days[0].exercises.indexOf(item);
    const sets = logged(item.exercise.id, 1);
    const to = options(n).matching[0].id;
    for (const patch of [{ lighter: true }, { shorter: true }]) {
      const changes = chooseExercise(input(arrange(patch), { sets }), item.id, to);
      expect(day(changes).exercises[n]).toMatchObject({ exercise: { id: to }, targetSets: 1 });
    }
  });

  it('behält eine Kürzung aus dem Coach', () => {
    const item = plan.days[0].exercises.find((i) => i.targetSets === 3)!;
    const n = plan.days[0].exercises.indexOf(item);
    const [b, c] = options(n).matching;
    const first = chooseExercise(input(), item.id, b.id);
    const shorter: DayChange[] = [...first, { type: 'shorten_workout', sets: [{ itemId: item.id, exerciseIds: [b.id], targetSets: 2 }] }];
    expect(day(chooseExercise(input(shorter), item.id, c.id)).exercises[n]).toMatchObject({ exercise: { id: c.id }, targetSets: 2 });
  });

  it('behält eine weggetauschte Übung, die ein Ortswechsel zurückbringt und die dann begonnen wird', () => {
    const planned = { ...plan.days[0], exercises: [{ ...plan.days[0].exercises[0], exercise: EXERCISES.find((e) => e.id === 'calf_raise_bw')! }] };
    const own = { ...plan, days: [planned, ...plan.days.slice(1)] };
    const base = (changes: DayChange[], sets: LoggedSet[] = []) => input(changes, { plan: own, planned, sets });
    const now = (changes: DayChange[]) => applyDayChanges(planned, changes, EXERCISES).exercises.map((i) => i.exercise.id);
    const chosen = chooseExercise(base([]), planned.exercises[0].id, 'calf_raise');
    const home = arrangeDay(base(chosen), { ...NO_SETUP, place: 'none' });
    expect([now(chosen), now(home)]).toEqual([['calf_raise'], ['calf_raise_bw']]);
    expect(now(arrangeDay(base(home, logged('calf_raise_bw', 1)), { ...NO_SETUP, place: 'gym' }))).toEqual(['calf_raise_bw']);
  });

  it('bleibt nach dem Kennenlernen eine Wahl und behält beim Zurücktauschen das neue Gewicht', () => {
    const [item] = plan.days[0].exercises;
    const chosen = chooseExercise(input(arrange({ place: 'gym' })), item.id, 'push_up');
    const pushUp = day(chosen).exercises.find((i) => i.exercise.id === 'push_up')!;
    const { today } = introEdits(plan, pushUp, { type: 'step', to: EXERCISES.find((e) => e.id === 'knee_push_up')! });
    expect(ids(arrange({ shorter: true }, { changes: [...chosen, ...today] }))).toContain('knee_push_up');

    const planned = { ...plan.days[0], exercises: plan.days[0].exercises.map((i) => ({ ...i, weightSetOn: TODAY })) };
    const [b] = options(0).matching;
    const sets = logged(b.id, 1);
    const away = chooseExercise(input([], { planned }), item.id, b.id);
    const back = chooseExercise(input(away, { planned, sets }), item.id, item.exercise.id);
    expect(applyDayChanges(planned, back, EXERCISES).exercises[0]).toMatchObject({ exercise: { id: item.exercise.id }, weightSetOn: TODAY, targetSets: item.targetSets - 1 });
  });
});
