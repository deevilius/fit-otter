import { beforeEach, describe, expect, it } from 'vitest';
import { readUnclear } from '../src/ai/dayCoach';
import { getActivePlan } from '../src/db/repositories/plans';
import { migrate } from '../src/db/schema';
import { EXERCISES, seed } from '../src/db/seed';
import type { LoggedSet, Plan, PlanDay } from '../src/db/types';
import {
  applyDayChanges, describeRequest, findMinutes, proposeDay, readClearly, soundsIll, soundsSerious, soundsTired, unknownPain, type DayReading, type DayRequest,
} from '../src/lib/dayRules';
import { nextOpenSet } from '../src/lib/workout';
import { memoryDb } from './memoryDb';

let plan: Plan;
beforeEach(async () => {
  const db = memoryDb();
  await migrate(db);
  await seed(db);
  plan = (await getActivePlan(db))!;
});

const read = (note: string) => readClearly(note, EXERCISES).map((r) => [r.term.word, r.meaning]);
const request = (note: string): DayRequest => ({
  readings: readClearly(note, EXERCISES).map((r) => ({ ...r, meaning: r.meaning ?? 'other' })) as DayReading[],
  minutes: findMinutes(note), tired: soundsTired(note),
});
const logged = (exerciseId: string, count: number): LoggedSet[] => Array.from({ length: count }, (_, i) => ({
  id: i + 1, date: '2026-12-28', planId: plan.id, dayIndex: 0, exerciseId, setNumber: i + 1, weightKg: 20, reps: 8, rir: null, painFlag: null,
}));
const propose = (note: string, sets: LoggedSet[] = [], day: PlanDay = plan.days[0], settled: string[] = []) =>
  proposeDay(plan, day, sets, EXERCISES, request(note), {}, settled);
const after = (note: string, sets: LoggedSet[] = [], day: PlanDay = plan.days[0]) =>
  applyDayChanges(day, propose(note, sets, day).map((p) => p.change), EXERCISES).exercises;
const ids = (items: { exercise: { id: string } }[]) => items.map((i) => i.exercise.id);

describe('Zeitangaben', () => {
  it.each([
    ['habe nur 35 Min Zeit', 35], ['35min', 35], ["nur 40'", 40], ['halbe Stunde', 30], ['nur eine halbe Stunde', 30], ['dreiviertel Stunde', 45],
    ['eine Viertelstunde', 15], ['1,5 h', 90], ['2 Stunden', 120], ['nur eine Stunde', 60], ['zwanzig Minuten', 20], ['wenig Zeit heute', 30],
    ['1 Stunde 30 Minuten', 90], ['1 h 15 min', 75], ['1h30', 90], ['seit 20 Minuten Knieschmerzen', null], ['seit 2 Tagen Schmerzen, nur 30 min', 30],
    ['Schulter zwickt', null], ['3 minimale Beschwerden', null], ['ich habe viel Zeit', null],
  ])('%s', (note, minutes) => expect(findMinutes(note)).toBe(minutes));
});

describe('Eindeutige Deutung', () => {
  it.each([
    ['Schulter zwickt heute, habe nur 35 Min Zeit', [['Schulter', 'pain']]],
    ['Knie tut nicht mehr weh', [['Knie', 'other']]],
    ['Schulter tut nicht weh', [['Schulter', 'other']]],
    ['Schulter und Knie tun weh', [['Schulter', 'pain'], ['Knie', 'pain']]],
    ['Knie, Schulter und Ellenbogen zwicken', [['Knie', 'pain'], ['Schulter', 'pain'], ['Ellenbogen', 'pain']]],
    ['Beinpresse und Latzug sind besetzt', [['Beinpresse', 'avoid'], ['Latzug', 'avoid']]],
    ['Bankdrücken geht nicht mehr', [['Bankdrücken', 'avoid']]],
    ['Kniebeugen gehen nicht mehr, Knie schmerzt', [['Kniebeugen', 'avoid'], ['Knie', 'pain']]],
    ['heute keine Schulter', [['Schulter', 'avoid']]],
    ['Kein Muskelkater in der Brust', [['Brust', 'other']]],
    // Verneinung und Schmerz zusammen oder ein vages „geht nicht“: lieber nachfragen.
    ['kann das Knie vor Schmerzen nicht mehr beugen', [['Knie', null]]],
    ['Schulter zwickt nicht mehr so stark, aber noch da', [['Schulter', null]]],
    ['Knie zwickt nicht nur beim Beugen', [['Knie', null]]],
    ['Knie heute nicht schmerzfrei', [['Knie', null]]],
    ['Rücken macht heute nicht mit', [['Rücken', null]]],
    ['Schulter geht heute nicht', [['Schulter', null]]],
    ['Beinpresse ist besetzt', [['Beinpresse', 'avoid']]],
    ['Beinpresse ist kaputt', [['Beinpresse', 'avoid']]],
    ['kein Kabelzug frei', [['Kabelzug', 'avoid']]],
    ['nur Kurzhanteln da', [['Kurzhanteln', 'only']]],
    ['freue mich auf Bankdrücken', [['Bankdrücken', null]]],
    ['Muskelkater in Brust und Schulter', [['Brust', 'pain'], ['Schulter', 'pain']]],
    ['Muskelkater in der Brust, Latzug ist besetzt', [['Brust', 'pain'], ['Latzug', 'avoid']]],
  ])('%s', (note, expected) => expect(read(note)).toEqual(expected));

  it('trennt Muskelkater und Schmerz im selben Text', () => {
    expect(readClearly('Muskelkater in den Beinen und die Schulter zwickt', EXERCISES).map((r) => r.sore)).toEqual([true, false]);
  });
});

describe('Unklares deutet die KI', () => {
  it('fragt nur zu unklaren Begriffen und nimmt nur gültige Antworten', async () => {
    const asked: string[] = [];
    const answer = (bedeutung: string) => async (messages: { content: string }[]) => {
      asked.push(messages[1].content);
      return JSON.stringify({ bedeutung });
    };
    const note = 'Schulter zwickt, vor dem Latzug steht eine Schlange';
    expect((await readUnclear(answer('geht nicht'), note, EXERCISES)).map((r) => r.meaning)).toEqual(['pain', 'avoid']);
    expect(asked).toHaveLength(1);
    expect((await readUnclear(answer('Quatsch'), note, EXERCISES)).map((r) => r.meaning)).toEqual(['pain', 'other']);
    const pain = await readUnclear(answer('nur erwähnt'), 'kann das Knie vor Schmerzen nicht mehr beugen', EXERCISES);
    expect(pain.map((r) => r.meaning)).toEqual(['pain']);
    expect((await readUnclear(null, 'Rücken macht heute nicht mit', EXERCISES)).map((r) => r.meaning)).toEqual(['pain']);
    expect((await readUnclear(null, 'mein Knie heute', EXERCISES)).map((r) => r.meaning)).toEqual(['pain']);
  });
});

describe('Warnzeichen und Unbekanntes', () => {
  it('meldet schmerzende Stellen, die es nicht zuordnen kann', () => {
    const unknown = (note: string) => unknownPain(note, request(note).readings);
    expect(unknown('Nacken schmerzt stark, nur 30 Minuten')).toEqual(['Nacken']);
    expect(unknown('es zwickt')).toEqual(['']);
    expect(unknown('Knie zwickt')).toEqual([]);
    expect(unknown('Beinpresse kaputt')).toEqual([]);
  });

  it('erkennt Krankheit, Müdigkeit und ernste Zeichen, aber nicht in der Verneinung', () => {
    expect([soundsIll('habe Fieber'), soundsIll('nicht mehr krank')]).toEqual([true, false]);
    expect([soundsTired('schlecht geschlafen'), soundsTired('bin nicht fit'), soundsTired('bin nicht müde')]).toEqual([true, true, false]);
    expect(['Brustschmerzen', 'Schmerzen in der Brust', 'Brust tut weh', 'mir ist schwindlig'].map(soundsSerious)).toEqual([true, true, true, true]);
    expect(['Muskelkater, Brust tut weh', 'keine Brustschmerzen', 'Brust auslassen'].map(soundsSerious)).toEqual([false, false, false]);
  });
});

describe('Vorschläge für heute', () => {
  it('tauscht, was die Schulter belastet, und passt den Rest in die Zeit ein', () => {
    const items = after('Schulter zwickt, habe nur 35 Minuten');
    expect(ids(items)).toEqual(['leg_press', 'chest_press_machine', 'seated_row', 'face_pull', 'crunch_machine'].slice(0, items.length));
    expect(items.some((i) => i.exercise.jointStress.includes('shoulder'))).toBe(false);
    expect(items.reduce((sum, i) => sum + i.exercise.avgDurationMin, 0)).toBeLessThanOrEqual(38);
    // Grundübungen verlieren erst Sätze, wenn die Zusatzübungen nichts mehr hergeben.
    expect(items.filter((i) => ['leg_press', 'chest_press_machine', 'seated_row'].includes(i.exercise.id)).every((i) => i.targetSets === 3)).toBe(true);
  });

  it('lässt den Plan selbst unverändert', () => {
    const before = JSON.stringify(plan);
    after('Schulter zwickt, nur 20 Minuten, wenig geschlafen');
    expect(JSON.stringify(plan)).toBe(before);
  });

  it('schlägt nichts vor, wenn alles passt', () => {
    expect(propose('habe 90 Minuten')).toEqual([]);
    expect(propose('Sprunggelenk zwickt')).toEqual([]);
  });

  it('schont bei Muskelkater den Muskel, nicht das Gelenk, und sucht keinen Ersatz für ihn', () => {
    expect(ids(after('Muskelkater in der Schulter'))).toEqual(['leg_press', 'bench_press', 'seated_row', 'crunch_machine']);
  });

  it('ersetzt Rudern nicht durch Rückenstrecker', () => {
    expect(ids(after('Ellenbogen zwickt'))).not.toContain('superman');
    expect(propose('Ellenbogen zwickt').find((p) => p.title === 'Rudern am Kabelzug')!.lines).toEqual(['Heute auslassen']);
  });

  it('schont einen verletzten Muskel auch dort, wo er nur mithilft', () => {
    expect(ids(after('Bizeps gerissen'))).not.toContain('seated_row');
    expect(after('Trizeps schmerzt').some((i) => i.exercise.secondaryMuscles.includes('triceps'))).toBe(false);
    expect(ids(after('Muskelkater im Bizeps'))).toContain('seated_row');
  });

  it('verlangt nach dem Beenden keine weiteren Sätze, auch wenn frühere Nummern fehlen', () => {
    const third = logged('leg_press', 3).slice(2);
    expect(nextOpenSet(after('Knie zwickt', third), third, {})?.exerciseId).toBe('bench_press');
  });

  it('lässt eine im Plan neu eingesetzte Übung nicht mit der alten aus', () => {
    const [skip] = propose('Knie zwickt');
    expect(skip.lines).toEqual(['Heute auslassen']);
    const changed = { ...plan.days[0], exercises: plan.days[0].exercises.map((i, n) => (n === 0 ? { ...i, exercise: EXERCISES.find((e) => e.id === 'hip_thrust')! } : i)) };
    expect(ids(applyDayChanges(changed, [skip.change], EXERCISES).exercises)).toContain('hip_thrust');
  });

  it('weicht bei einem besetzten Gerät auf ein anderes aus', () => {
    expect(ids(after('Beinpresse ist besetzt'))[0]).toBe('goblet_squat');
    expect(after('nur Kurzhanteln').every((i) => ['dumbbell', 'bodyweight'].includes(i.exercise.equipment))).toBe(true);
  });

  it('behält gemachte Sätze und beendet eine begonnene Übung, statt sie zu tauschen', () => {
    const sets = logged('bench_press', 2);
    const bench = after('Schulter zwickt', sets).find((i) => i.exercise.id === 'bench_press')!;
    expect(bench.targetSets).toBe(2);
    expect(after('nur 5 Minuten', sets).find((i) => i.exercise.id === 'bench_press')!.targetSets).toBeGreaterThanOrEqual(2);
    expect(propose('Schulter zwickt', logged('bench_press', 3)).map((p) => p.title)).toEqual(['Seitheben']);
  });

  it('lässt auch bei sehr wenig Zeit eine Übung übrig', () => {
    expect(ids(after('nur 5 Minuten'))).toEqual(['leg_press']);
  });

  it('rechnet nach jeder Entscheidung mit dem neuen Stand weiter', () => {
    const note = 'Schulter zwickt, wenig geschlafen, nur 30 Minuten';
    let day = plan.days[0];
    const settled: string[] = [];
    // Von hinten angenommen: Erst kürzen, dann tauschen. Der Tausch darf gekürzte Sätze nicht wieder auffüllen.
    for (let open = propose(note, [], day, settled); open.length > 0; open = propose(note, [], day, settled)) {
      const p = open.at(-1)!;
      settled.push(p.key);
      day = applyDayChanges(day, [p.change], EXERCISES);
    }
    expect(day.exercises.every((i) => i.targetSets <= 2)).toBe(true);
    expect(day.exercises.some((i) => i.exercise.jointStress.includes('shoulder'))).toBe(false);
  });

  it('fragt nach einer Ablehnung nicht noch einmal und plant ohne sie', () => {
    const [first] = propose('Schulter zwickt');
    expect(propose('Schulter zwickt', [], plan.days[0], [first.key]).map((p) => p.key)).not.toContain(first.key);
  });

  it('ignoriert einen Tausch, wenn die Übung im Plan inzwischen eine andere ist', () => {
    const [swap] = propose('Beinpresse ist besetzt');
    const changed = { ...plan.days[0], exercises: plan.days[0].exercises.map((i, n) => (n === 0 ? { ...i, exercise: EXERCISES.find((e) => e.id === 'squat')! } : i)) };
    expect(applyDayChanges(changed, [swap.change], EXERCISES)).toEqual(changed);
  });

  it('nennt zum Gegenlesen, was verstanden wurde', () => {
    expect(describeRequest(request('Schulter zwickt, habe nur 35 Minuten'))).toBe('Schulter (tut weh), 35 Minuten');
    expect(describeRequest(request('hallo'))).toBe('');
  });
});
