import { toQR } from 'toqr';
import { beforeEach, describe, expect, it } from 'vitest';
import { addDayChanges, getDayChanges, getSharedDay } from '../src/db/repositories/dayChanges';
import { createPlan, getActivePlan } from '../src/db/repositories/plans';
import { migrate } from '../src/db/schema';
import { EXERCISES, seed } from '../src/db/seed';
import type { DayChange, DaySetup, Db, Joint, LoggedSet, Place, Plan, SharedDay } from '../src/db/types';
import { applyDayChanges } from '../src/lib/dayRules';
import { arrangeDay, placeToday, setupOf } from '../src/lib/daySetup';
import { fitsPlace, NO_WISHES, proposePlan } from '../src/lib/planRules';
import { decodeShared, encodeShared, type Shared } from '../src/lib/shareCode';
import { adaptDay, adaptPlan, adoptedChanges, codeChanged, dayFor, finalDay, shareDay, sharePlan, swappedToday, type Person } from '../src/lib/together';
import { memoryDb } from './memoryDb';

const TODAY = '2026-12-30';
const JOINTS: Joint[] = ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle'];
let db: Db;
let plan: Plan;
let count = 0;
const planFor = async (place: Place, joints: Joint[] = [], days: 2 | 5 = 2) => {
  await createPlan(db, `p${count++}`, proposePlan(EXERCISES, { goal: 'fitness', experience: 'beginner', place, days, minutes: 45, joints }, NO_WISHES, {}).plan, TODAY);
  plan = (await getActivePlan(db))!;
  return plan;
};
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await seed(db);
  await planFor('gym');
});

const item = (exerciseId: string, targetSets = 3, targetRepsMin = 8, targetRepsMax = 12) => ({ exerciseId, targetSets, targetRepsMin, targetRepsMax });
const gymDay = (...ids: string[]): SharedDay => ({ name: 'Ganzkörper A', place: 'gym', items: ids.map((id) => item(id)) });
const person = (over: Partial<Person> = {}): Person => ({ plan, exercises: EXERCISES, known: {}, trained: [], experience: 'beginner', joints: [], ...over });
const today = (changes: DayChange[] = [], sets: LoggedSet[] = []) => ({ planned: plan.days[0], changes, sets });
const logged = (exerciseId: string, n: number): LoggedSet[] => Array.from({ length: n }, (_, i) => ({
  id: i + 1, date: TODAY, planId: plan.id, dayIndex: 0, exerciseId, setNumber: i + 1, weightKg: 20, reps: 10, rir: null, painFlag: null,
}));
const ids = (day: { items: { exercise: { id: string } }[] }) => day.items.map((i) => i.exercise.id);
const scanned = (day: SharedDay, who = person(), now = today()) => adoptedChanges(adaptDay(day, who, now), now.changes);
const idsToday = (changes: DayChange[]) => applyDayChanges(plan.days[0], changes, EXERCISES).exercises.map((i) => i.exercise.id);
const swap = (changes: DayChange[], from: string, to: string): DayChange => ({
  type: 'swap_exercise', itemId: applyDayChanges(plan.days[0], changes, EXERCISES).exercises.find((i) => i.exercise.id === from)!.id,
  fromExerciseId: from, toExerciseId: to, targets: { targetSets: 3, targetRepsMin: 8, targetRepsMax: 12, targetWeightKg: 20 },
});
const sharedIds = (changes: DayChange[]) => shareDay(plan, plan.days[0], changes, EXERCISES)!.day.items.map((i) => i.exerciseId);
const arrange = (patch: Partial<DaySetup>, before: DayChange[], sets: LoggedSet[] = [], kg = {}) => arrangeDay(
  { plan, planned: plan.days[0], changes: before, sets, exercises: EXERCISES, kg, trained: [], experience: 'beginner', joints: [] }, { ...setupOf(before), ...patch });

describe('Code', () => {
  it('kommt an, wie er losgeschickt wurde', async () => {
    for (const place of ['gym', 'dumbbells', 'none'] as const) {
      await planFor(place, [], 5);
      for (const shared of [sharePlan(plan)!, shareDay(plan, plan.days[0], [], EXERCISES)!]) {
        const text = encodeShared(shared);
        expect(text).toMatch(/^[\x20-\x7e]+$/);
        expect(decodeShared(text, EXERCISES)).toEqual(shared);
        // 117 Kästchen je Seite liest eine Handykamera vom Bildschirm noch sicher.
        expect(Math.sqrt(toQR(text).length)).toBeLessThanOrEqual(117);
      }
    }
    expect(decodeShared(encodeShared({ kind: 'day', day: { ...gymDay('plank'), name: 'Rücken & „Bauch“' } }), EXERCISES)).toMatchObject({ day: { name: 'Rücken & „Bauch“' } });
  });

  it('enthält weder Gewichte noch Beschwerden', () => {
    const changes: DayChange[] = [swap([], plan.days[0].exercises[0].exercise.id, 'leg_extension')];
    const text = encodeShared(shareDay(plan, plan.days[0], changes, EXERCISES)!);
    const { e, d, ...rest } = JSON.parse(text.slice('FITAROO/1/'.length));
    expect(rest).toEqual({});
    expect(e.every((id: string) => EXERCISES.some((x) => x.id === id))).toBe(true);
    expect(d[0]).toHaveLength(3);
    for (const [i, x] of plan.days[0].exercises.entries()) expect(d[0][2][i].slice(1)).toEqual(i === 0 ? [3, 8, 12] : [x.targetSets, x.targetRepsMin, x.targetRepsMax]);
  });

  it('weist fremde und kaputte Codes ab', () => {
    const good = { e: ['plank'], d: [['A', 0, [[0, 3, 20, 40]]]] };
    const code = (payload: unknown) => decodeShared(`FITAROO/1/${JSON.stringify(payload)}`, EXERCISES);
    expect(code(good)).toMatchObject({ kind: 'day' });
    for (const text of ['', 'https://example.com', 'WIFI:S:x;;', 'FITAROO/1/', 'FITAROO/1/{', 'FITAROO/1/null', 'FITAROO/1/[]', 'fitaroo/1/{}']) expect(decodeShared(text, EXERCISES), text).toBe('foreign');
    for (const bad of [
      { ...good, d: [] }, { ...good, d: [null] }, { ...good, d: [['', 0, [[0, 3, 20, 40]]]] }, { ...good, d: [['A', 3, [[0, 3, 20, 40]]]] }, { ...good, d: [['A', 'length', [[0, 3, 20, 40]]]] },
      { ...good, d: [['A', 0, []]] }, { ...good, d: [['A', 0, [[1, 3, 20, 40]]]] }, { ...good, d: [['A', 0, [['length', 3, 20, 40]]]] }, { ...good, d: [['A', 0, [[0, 0, 20, 40]]]] },
      { ...good, d: [['A', 0, [[0, 99, 20, 40]]]] }, { ...good, d: [['A', 0, [[0, 3, 40, 20]]]] }, { ...good, d: [['A', 0, [[0, 2.5, 20, 40]]]] }, { ...good, d: [['A\n', 0, [[0, 3, 20, 40]]]] },
      { ...good, d: [['x'.repeat(61), 0, [[0, 3, 20, 40]]]] }, { ...good, d: [...good.d, ...good.d] }, { ...good, p: 7 }, { ...good, e: ['Plank!'] }, { ...good, e: [] },
    ]) expect(code(bad), JSON.stringify(bad)).toBe('foreign');
  });

  it('erkennt, dass der App ein Update fehlt', () => {
    expect(decodeShared('FITAROO/2/irgendwas', EXERCISES)).toBe('newer');
    expect(decodeShared('FITAROO/1/{"e":["band_row"],"d":[["A",0,[[0,3,8,12]]]]}', EXERCISES)).toBe('newer');
  });
});

describe('Heute zusammen', () => {
  it('nimmt eigene Gewichte, sonst leichte Startwerte', () => {
    const day = adaptDay(gymDay('leg_press', 'seated_row'), person({ known: { leg_press: { kg: 45, setOn: '2026-12-20' } } }), today());
    expect(day.items.map((i) => [i.exercise.id, i.targetWeightKg, i.weightSetOn])).toEqual([['leg_press', 45, '2026-12-20'], ['seated_row', 30, null]]);
  });

  it('behält den eigenen Wiederholungsbereich, wenn die Übung im eigenen Plan steht', () => {
    const own = plan.days[0].exercises[0];
    const day = adaptDay({ ...gymDay(), items: [item(own.exercise.id, 4, 4, 6), item('deadlift', 4, 4, 6)] }, person(), today());
    expect(day.items[0]).toMatchObject({ targetSets: 4, targetRepsMin: own.targetRepsMin, targetRepsMax: own.targetRepsMax });
    expect(day.items[1]).toMatchObject({ targetSets: 4, targetRepsMin: 4, targetRepsMax: 6 });
  });

  it('nimmt auf Leitern die eigene Stufe', () => {
    const day = (trained: string[], experience: Person['experience'] = 'beginner') => {
      const { items: [i] } = adaptDay(gymDay('push_up'), person({ trained, experience }), today());
      return [i.exercise.id, i.targetRepsMin, i.instead?.name];
    };
    expect(day(['table_push_up'])).toEqual(['table_push_up', 8, 'Liegestütze']);
    expect(day([])).toEqual(['wall_push_up', 8, 'Liegestütze']);
    expect(day([], 'returning')).toEqual(['push_up', 8, undefined]);
    // Sekunden statt Wiederholungen bleiben Sekunden.
    expect(adaptDay({ ...gymDay(), items: [item('plank', 2, 20, 40)] }, person({ trained: ['knee_plank'] }), today()).items[0])
      .toMatchObject({ exercise: { id: 'knee_plank' }, targetSets: 2, targetRepsMin: 20, targetRepsMax: 40 });
  });

  it('ersetzt, was eine geschonte Stelle belastet, und lässt es sonst weg', async () => {
    const day = adaptDay(gymDay('goblet_squat', 'lat_pulldown'), person({ joints: ['hip'] }), today());
    expect(day.items[0]).toMatchObject({ exercise: { id: 'leg_extension' }, instead: { name: 'Goblet Squat', joint: 'hip' } });
    expect(day.items[1].instead).toBeNull();
    expect(adaptDay(gymDay('calf_raise', 'seated_row'), person({ joints: ['ankle'] }), today())).toMatchObject({ items: [{}], dropped: [{ name: 'Wadenheben (Maschine)', joint: 'ankle' }] });
    for (const place of ['gym', 'dumbbells', 'none'] as const) {
      const shared = sharePlan(await planFor(place, [], 5)) as Extract<Shared, { kind: 'plan' }>;
      for (const joint of JOINTS) {
        for (const d of adaptPlan(shared, person({ joints: [joint] })).days) {
          expect(d.items.some((i) => i.exercise.jointStress.includes(joint)), `${place} ${joint}`).toBe(false);
          expect(d.items.every((i) => fitsPlace(i.exercise, place)), `${place} ${joint}`).toBe(true);
          expect(new Set(ids(d)).size).toBe(d.items.length);
        }
      }
    }
  });

  it('bringt keine Übung zweimal', () => {
    expect(ids(adaptDay(gymDay('bw_squat', 'sit_to_stand'), person({ trained: ['sit_to_stand'] }), today()))).toEqual(['sit_to_stand', 'sit_to_stand_arms']);
    expect(ids(adaptDay(gymDay('goblet_squat', 'leg_extension'), person({ joints: ['hip'] }), today()))).toEqual(['leg_extension']);
  });

  it('ersetzt den Tag samt Ort und lässt sich weiter anpassen', () => {
    const changes = scanned({ ...gymDay('goblet_squat', 'db_row', 'db_rdl'), name: 'Zu zweit', place: 'dumbbells' });
    const day = applyDayChanges(plan.days[0], changes, EXERCISES);
    expect(day).toMatchObject({ name: 'Zu zweit', place: 'dumbbells', cardio: null });
    expect(placeToday(plan, 0, changes)).toBe('dumbbells');
    const shorter = arrange({ shorter: true }, changes);
    expect(applyDayChanges(plan.days[0], shorter, EXERCISES).exercises.map((i) => i.targetSets)).toEqual([2, 2, 2]);
    expect(arrange({ shorter: false }, shorter)).toEqual(changes);
    // Begonnenes bleibt auch hier stehen, und Schmerz bringt nur Ersatz, den es am gemeinsamen Ort gibt.
    expect(idsToday(arrange({ place: 'none' }, changes, logged('db_row', 1)))).toContain('db_row');
    const spared = applyDayChanges(plan.days[0], arrange({ joints: ['elbow'] }, changes), EXERCISES).exercises;
    expect(spared.every((i) => !i.exercise.jointStress.includes('elbow') && fitsPlace(i.exercise, 'dumbbells'))).toBe(true);
    expect(idsToday(arrange({ mini: false }, arrange({ mini: true }, changes)))).toEqual(idsToday(changes));
  });

  it('lässt beim zweiten Scannen stehen, womit schon begonnen wurde', () => {
    const who = person({ trained: ['knee_plank'] });
    const first = scanned(gymDay('leg_press', 'lat_pulldown', 'plank'), who);
    // Der Latzug war besetzt, am Rudern ist ein Satz geschafft.
    const changes = [...first, swap(first, 'lat_pulldown', 'row_machine')];
    const again = (sets: LoggedSet[], over: Partial<Person> = {}) => ids(adaptDay(gymDay('leg_curl', 'lat_pulldown', 'plank'), person({ trained: ['knee_plank'], ...over }), today(changes, sets)));
    expect(again([])).toEqual(['leg_curl', 'lat_pulldown', 'knee_plank']);
    expect(again(logged('row_machine', 1))).toEqual(['leg_curl', 'row_machine', 'knee_plank']);
    // Mitten im Training aufgestiegen: Die neue Stufe bleibt.
    expect(again(logged('knee_plank', 1), { trained: ['plank'] })).toEqual(['leg_curl', 'lat_pulldown', 'knee_plank']);
  });

  it('zeigt vorher genau, was danach gilt, auch mit „Etwas zwickt“ und „Leichter“', () => {
    const own = adaptDay(gymDay('goblet_squat', 'calf_raise', 'seated_row'), person(), today());
    const changes = arrange({ joints: ['hip', 'ankle'], lighter: true }, adoptedChanges(own, []));
    const day = finalDay(own, plan.days[0], changes, person());
    expect(ids(day)).toEqual(idsToday(changes));
    expect(day.items[0].instead).toMatchObject({ name: 'Goblet Squat', joint: 'hip' });
    expect(day.dropped).toMatchObject([{ name: 'Wadenheben (Maschine)', joint: 'ankle', at: 1 }]);
    expect(day.items.every((i) => i.eased === 'lighter')).toBe(true);
    // Beides lässt sich danach einzeln ausschalten.
    expect(idsToday(arrange({ joints: [], lighter: false }, changes))).toEqual(['goblet_squat', 'calf_raise', 'seated_row']);
    expect(finalDay(own, plan.days[0], adoptedChanges(own, []), person())).toMatchObject({ items: own.items, dropped: [] });
  });

  it('bringt eine leichter begonnene Übung leichter zu Ende', () => {
    const before = arrange({ lighter: true }, scanned(gymDay('leg_press', 'leg_curl')), [], { leg_press: 60 });
    const [press, curl] = applyDayChanges(plan.days[0], scanned(gymDay('leg_press', 'leg_curl'), person(), today(before, logged('leg_press', 1))), EXERCISES).exercises;
    expect(press).toMatchObject({ exercise: { id: 'leg_press' }, eased: 'lighter', targetWeightKg: 52.5 });
    expect(curl.eased).toBeUndefined();
  });

  it('merkt sich, was heute zwickt, und vergisst sonst alles vor dem Scannen', () => {
    const before: DayChange[] = [{ type: 'spare', joints: ['hip'] }, swap([], plan.days[0].exercises[0].exercise.id, 'leg_extension')];
    const changes = scanned(gymDay('goblet_squat'), person(), today(before));
    expect(changes.map((c) => c.type)).toEqual(['spare', 'shared']);
    expect(idsToday(changes)).toEqual(['leg_extension']);
    expect(idsToday(scanned(gymDay('goblet_squat'), person(), today(changes)))).toEqual(['leg_extension']);
  });
});

describe('Weitergeben', () => {
  it('gibt die Übung aus dem Code zurück, nicht die eigene Stufe oder den eigenen Ersatz', () => {
    const day = gymDay('goblet_squat', 'lat_pulldown', 'plank');
    const changes = scanned(day, person({ joints: ['hip'], trained: ['knee_plank'] }));
    expect(idsToday(changes)).toEqual(['leg_extension', 'lat_pulldown', 'knee_plank']);
    expect(shareDay(plan, plan.days[0], changes, EXERCISES)).toEqual({ kind: 'day', day });
    // Ein Tausch geht mit, ein Stufenwechsel nicht.
    const swapped = [...changes, swap(changes, 'lat_pulldown', 'row_machine')];
    expect(sharedIds([...swapped, swap(swapped, 'knee_plank', 'plank')])).toEqual(['goblet_squat', 'row_machine', 'plank']);
  });

  it('verrät nicht, was heute geschont wird', () => {
    const day = gymDay('goblet_squat', 'calf_raise', 'seated_row');
    const plain = scanned(day);
    for (const joints of [['hip'], ['ankle'], ['hip', 'ankle']] as Joint[][]) {
      const changes = arrange({ joints }, plain);
      expect(idsToday(changes)).not.toEqual(idsToday(plain));
      expect(shareDay(plan, plan.days[0], changes, EXERCISES), joints.join()).toEqual(shareDay(plan, plan.days[0], plain, EXERCISES));
      expect(codeChanged(plan, plan.days[0], changes, EXERCISES)).toBe(false);
    }
    // Dasselbe ohne gescannten Code, ab dem eigenen Plan.
    for (const joint of JOINTS) expect(sharedIds(arrange({ joints: [joint] }, [])), joint).toEqual(plan.days[0].exercises.map((i) => i.exercise.id));
  });

  it('lässt beim anderen stehen, was hier wegfällt', () => {
    const day = gymDay('leg_curl', 'calf_raise', 'seated_row');
    const changes = scanned(day, person({ joints: ['ankle'] }));
    expect(idsToday(changes)).toEqual(['leg_curl', 'seated_row']);
    expect(shareDay(plan, plan.days[0], changes, EXERCISES)).toEqual({ kind: 'day', day });
    const swapped = [...changes, swap(changes, 'seated_row', 'row_machine')];
    expect(sharedIds(swapped)).toEqual(['leg_curl', 'calf_raise', 'row_machine']);
    expect(codeChanged(plan, plan.days[0], swapped, EXERCISES)).toBe(true);
    // Zu Hause gibt es keine Wadenmaschine.
    expect(sharedIds(arrange({ place: 'none' }, changes))).not.toContain('calf_raise');
  });

  it('gibt einen leichteren Tag nicht weiter, einen kürzeren schon', () => {
    const plain = scanned(gymDay('leg_press', 'push_up'), person({ trained: ['push_up'] }));
    expect(shareDay(plan, plan.days[0], arrange({ lighter: true }, plain), EXERCISES)).toEqual(shareDay(plan, plan.days[0], plain, EXERCISES));
    expect(shareDay(plan, plan.days[0], arrange({ shorter: true }, plain), EXERCISES)!.day.items.map((i) => i.targetSets)).toEqual([2, 2]);
  });

  it('nimmt Tausch, Kürzung und Ort mit', () => {
    const [first, second] = plan.days[0].exercises;
    const changes: DayChange[] = [
      { type: 'shorten_workout', sets: [{ itemId: second.id, exerciseIds: [second.exercise.id], targetSets: 1 }] },
      { type: 'setup', setup: { place: 'none', joints: [], shorter: false, lighter: false, mini: false }, changes: [swap([], first.exercise.id, 'bw_squat')] },
    ];
    const shared = shareDay(plan, plan.days[0], changes, EXERCISES) as Extract<Shared, { kind: 'day' }>;
    expect(shared.day.place).toBe('none');
    expect(shared.day.items[0].exerciseId).toBe('bw_squat');
    expect(shared.day.items[1]).toMatchObject({ exerciseId: second.exercise.id, targetSets: 1 });
    expect(swappedToday(plan.days[0], changes, EXERCISES)).toEqual(new Map([[first.id, first.exercise]]));
  });

  it('hat nichts weiterzugeben, wenn keine Übung geplant ist', () => {
    const cardio = { ...plan.days[0], exercises: [], cardio: { activity: 'running' as const, minutes: 30 } };
    expect(shareDay({ ...plan, days: [cardio] }, cardio, [], EXERCISES)).toBeNull();
    expect(sharePlan({ ...plan, days: [cardio] })).toBeNull();
    expect(sharePlan({ ...plan, days: [cardio, plan.days[1]] })).toMatchObject({ days: [{ name: plan.days[1].name }] });
  });
});

describe('Gemeinsamer Plan', () => {
  it('behält das eigene Wochenziel', async () => {
    const shared = sharePlan(await planFor('gym', [], 5)) as Extract<Shared, { kind: 'plan' }>;
    const mine = await planFor('gym');
    const { plan: next } = adaptPlan(shared, person({ known: { leg_press: { kg: 45, setOn: null } } }));
    await createPlan(db, 'gemeinsam', next, TODAY);
    const saved = (await getActivePlan(db))!;
    expect(saved.targetDaysPerWeek).toBe(mine.targetDaysPerWeek);
    expect(saved.days.map((d) => d.name)).toEqual(shared.days.map((d) => d.name));
    expect(saved.days.flatMap((d) => d.exercises).filter((i) => i.exercise.id === 'leg_press').every((i) => i.targetWeightKg === 45)).toBe(true);
  });

  it('zählt das gescannte Training am gleichnamigen Tag', () => {
    const b = { ...gymDay('plank'), name: plan.days[1].name };
    expect(dayFor(plan, b, 0, false)).toBe(1);
    expect(dayFor(plan, b, 0, true)).toBe(0);
    expect(dayFor(plan, { ...b, name: 'Beine' }, 1, false)).toBe(1);
    const cardio = { ...plan.days[0], exercises: [], cardio: { activity: 'running' as const, minutes: 30 } };
    expect(dayFor({ ...plan, days: [cardio, plan.days[1]] }, { ...b, name: 'Beine' }, 0, false)).toBe(1);
  });

  it('findet das gescannte Training nach einem Neustart wieder', async () => {
    expect(await getSharedDay(db, TODAY, plan.id)).toBeNull();
    const changes = scanned(gymDay('leg_press'));
    await addDayChanges(db, TODAY, plan.id, 1, changes);
    expect(await getSharedDay(db, TODAY, plan.id)).toBe(1);
    expect(await getSharedDay(db, '2026-12-31', plan.id)).toBeNull();
    expect(await getDayChanges(db, TODAY, plan.id, 1)).toEqual(changes);
  });
});
