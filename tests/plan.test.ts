import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/db/seed';
import type { Joint, Place } from '../src/db/types';
import { findTerms, meaningsFor, readNote, soundsPainful, wishesFrom, type Meaning } from '../src/lib/noteTerms';
import { exercisePool, NO_WISHES, proposePlan, type DayChoice, type Interview, type Minutes, type Week } from '../src/lib/planRules';

const strength = (place: Place): DayChoice => ({ kind: 'strength', place });
/** `count` Krafttage ab Montag, der Rest ist frei. */
const weekOf = (count: number, place: Place = 'gym'): Week => Array.from({ length: 7 }, (_, i) => (i < count ? strength(place) : null));
const interview = (over: Partial<Interview> = {}): Interview => ({
  goal: 'muscle', experience: 'returning', week: weekOf(3), minutes: 45, cardioMinutes: 30, joints: [], ...over,
});
const find = (id: string) => EXERCISES.find((e) => e.id === id)!;
const words = (note: string) => findTerms(note, EXERCISES).map((t) => t.word);
const read = (note: string, meaning: Meaning) => wishesFrom(findTerms(note, EXERCISES).map((term) => ({ term, meaning })), EXERCISES);

describe('Planregeln', () => {
  it('ergeben für jede Kombination einen gültigen Plan', () => {
    for (const place of ['gym', 'dumbbells', 'none'] as Place[]) {
      for (const daysPerWeek of [1, 2, 3, 4, 5, 6]) {
        for (const minutes of [30, 45, 60, 75] as Minutes[]) {
          for (const experience of ['beginner', 'returning', 'advanced'] as const) {
            const input = interview({ week: weekOf(daysPerWeek, place), minutes, experience });
            const pool = exercisePool(EXERCISES, { ...input, place }, NO_WISHES).map((e) => e.id);
            const { plan } = proposePlan(EXERCISES, input, NO_WISHES, {});
            expect(plan.days).toHaveLength(daysPerWeek);
            for (const day of plan.days) {
              const ids = day.exercises.map((e) => e.exerciseId);
              expect(new Set(ids).size, day.name).toBe(ids.length);
              expect(ids.length, `${place} ${day.name}`).toBeGreaterThanOrEqual(2);
              expect(ids.every((id) => pool.includes(id))).toBe(true);
              if (ids.length > 3) expect(ids.reduce((sum, id) => sum + find(id).avgDurationMin, 0)).toBeLessThanOrEqual(minutes + 3);
            }
          }
        }
      }
    }
  });

  it('machen aus der gewählten Woche Kraft- und Ausdauertage mit festen Wochentagen', () => {
    const gym = strength('gym');
    const run: DayChoice = { kind: 'cardio', place: 'outside', activity: 'running' };
    const { plan, missing } = proposePlan(EXERCISES, interview({
      week: [gym, run, gym, { kind: 'cardio', place: 'home', activity: 'rower' }, run, gym, null],
    }), NO_WISHES, {});
    expect(plan.name).toBe('3× Kraft, 3× Ausdauer');
    expect(plan.days.map((d) => [d.weekday, d.name, d.place, d.cardio?.minutes])).toEqual([
      [0, 'Ganzkörper A', 'gym', undefined], [1, 'Joggen', 'outside', 30], [2, 'Ganzkörper B', 'gym', undefined],
      [3, 'Rudergerät', 'home', 30], [4, 'Joggen', 'outside', 30], [5, 'Ganzkörper C', 'gym', undefined],
    ]);
    expect(missing).toEqual([]);
  });

  it('nehmen an jedem Tag nur Übungen, die am Ort möglich sind', () => {
    const { plan } = proposePlan(EXERCISES, interview({ week: [strength('gym'), strength('none'), strength('dumbbells'), null, null, null, null] }), NO_WISHES, {});
    const equipment = plan.days.map((d) => new Set(d.exercises.map((e) => find(e.exerciseId).equipment)));
    expect(equipment[0].has('machine') || equipment[0].has('barbell')).toBe(true);
    expect([...equipment[1]]).toEqual(['bodyweight']);
    expect([...equipment[2]].every((e) => e === 'dumbbell' || e === 'bodyweight')).toBe(true);
  });

  it('lassen keinen Krafttag ausfallen, wenn ihm am Ort die Übungen fehlen', () => {
    const week = [strength('gym'), strength('gym'), strength('gym'), strength('none'), strength('gym'), null, null];
    const wishes = { ...NO_WISHES, avoid: EXERCISES.filter((e) => e.muscleGroup === 'core').map((e) => e.id) };
    const { plan } = proposePlan(EXERCISES, interview({ week, joints: ['lower_back'] }), wishes, {});
    expect(plan.days.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4]);
    expect(plan.days[3].exercises.length).toBeGreaterThanOrEqual(3);
  });

  it('kommen ganz ohne Krafttage aus', () => {
    const week: Week = [{ kind: 'cardio', place: 'outside', activity: 'walking' }, null, null, null, null, null, null];
    const { plan } = proposePlan(EXERCISES, interview({ week }), NO_WISHES, {});
    expect(plan.days).toHaveLength(1);
    expect(plan.name).toBe('1× Ausdauer pro Woche');
  });

  it('schonen jedes angegebene Gelenk und nennen, was dadurch fehlt', () => {
    for (const joint of ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle'] as Joint[]) {
      const { plan } = proposePlan(EXERCISES, interview({ joints: [joint] }), NO_WISHES, {});
      for (const e of plan.days.flatMap((d) => d.exercises)) expect(find(e.exerciseId).jointStress).not.toContain(joint);
    }
    expect((proposePlan(EXERCISES, interview({ joints: ['knee'] }), NO_WISHES, {})).missing).toEqual(['quads']);
  });

  it('weichen auf Ganzkörpertage aus, bevor ein Tag fast leer bleibt', () => {
    const { plan } = proposePlan(EXERCISES, interview({ week: weekOf(5, 'dumbbells'), joints: ['shoulder'] }), NO_WISHES, {});
    expect(plan.days.map((d) => d.name)).toEqual(['A', 'B', 'C', 'D', 'E'].map((x) => `Ganzkörper ${x}`));
    for (const day of plan.days) expect(day.exercises.length).toBeGreaterThanOrEqual(3);
  });

  it('geben Einsteigern keine schweren Langhantelübungen, außer sie wünschen sie sich', () => {
    const beginner = interview({ experience: 'beginner' });
    const ids = (wishes = NO_WISHES) => exercisePool(EXERCISES, { ...beginner, place: 'gym' }, wishes).map((e) => e.id);
    expect(ids()).not.toContain('deadlift');
    expect(ids({ ...NO_WISHES, exercises: ['deadlift'] })).toContain('deadlift');
  });

  it('nehmen bekannte Gewichte und trainieren nur die ersten Übungen schwer', () => {
    const { plan } = proposePlan(EXERCISES, interview({ goal: 'strength', experience: 'advanced', minutes: 60 }), NO_WISHES, { squat: { kg: 95, setOn: '2026-12-01' } });
    const all = plan.days.flatMap((d) => d.exercises);
    expect(all.find((e) => e.exerciseId === 'squat')).toMatchObject({ targetWeightKg: 95, weightSetOn: '2026-12-01' });
    for (const day of plan.days) expect(day.exercises.slice(2).every((e) => e.targetRepsMax > 6)).toBe(true);
  });

  it('rücken Schwerpunkte nach vorn und bevorzugen gewünschte Geräte', () => {
    const wishes = read('Brust mit der Langhantel', 'more');
    const { plan } = proposePlan(EXERCISES, interview({ minutes: 30 }), wishes, {});
    expect(plan.days[0].exercises[0]).toMatchObject({ exerciseId: 'bench_press', targetSets: 4 });
    expect(plan.days.every((d) => find(d.exercises[0].exerciseId).muscleGroup === 'chest')).toBe(true);
  });

  it('melden, wenn keine Übung übrig bleibt', () => {
    const wishes = { ...NO_WISHES, avoid: EXERCISES.map((e) => e.id) };
    expect(() => proposePlan(EXERCISES, interview(), wishes, {})).toThrow('keine Übung');
  });
});

describe('Freitext', () => {
  it('findet Muskeln, Gelenke, Geräte und Übungen', () => {
    expect(words('Mehr Po und Beine, Bankdrücken mag ich nicht')).toEqual(['Po', 'Beine', 'Bankdrücken']);
    expect(words('Rückenschmerzen, lieber Maschinen')).toEqual(['Rückenschmerzen', 'Maschinen']);
    expect(words('Schulterdrücken')).toEqual(['Schulterdrücken']);
    expect(words('Sport habe ich lange nicht gemacht, bin aber positiv')).toEqual([]);
    expect(words('Ich brauche warme Kniestrümpfe')).toEqual([]);
  });

  it('übersieht keine Kniebeschwerden und hält Drücken nicht für Rücken', () => {
    for (const note of ['Knieprobleme', 'alte Knieverletzung']) {
      const [term] = findTerms(note, EXERCISES);
      expect(term.joints, note).toEqual(['knee']);
      expect(soundsPainful(note, term), note).toBe(true);
    }
    for (const note of ['Trizepsdrücken', 'Überkopfdrücken', 'Beindrücken']) {
      expect(findTerms(note, EXERCISES).flatMap((t) => t.muscles), note).toEqual([]);
    }
    expect(findTerms('oberer Rücken', EXERCISES)[0].muscles).toEqual(['back']);
  });

  it('erkennt Schmerzwörter nur im selben Satzteil', () => {
    const painful = (note: string) => findTerms(note, EXERCISES).filter((t) => soundsPainful(note, t)).map((t) => t.word);
    expect(painful('Mein Knie ist empfindlich, Fokus Bauch')).toEqual(['Knie']);
    expect(painful('ich hab öfter Rückenschmerzen')).toEqual(['Rückenschmerzen']);
    expect(painful('Mehr Rücken')).toEqual([]);
  });

  it('deutet Eindeutiges und lässt den Rest offen', () => {
    const readings = readNote('Mehr Waden, das Knie zwickt', EXERCISES);
    expect(readings.map((r) => [r.term.word, r.meaning])).toEqual([['Waden', 'more'], ['Knie', 'pain']]);
    const [knee] = readNote('Knie', EXERCISES);
    expect(knee.meaning).toBe('other');
    expect(meaningsFor(knee.term)).toEqual(['pain', 'other']);
    expect(readNote('abends', EXERCISES)).toEqual([]);
  });

  it('macht aus bestätigten Deutungen Wünsche', () => {
    expect(read('Rücken', 'more').focus).toEqual(['back']);
    expect(read('Rücken', 'pain')).toMatchObject({ focus: [], joints: ['lower_back'], avoid: [] });
    expect(read('Kreuzheben', 'avoid').avoid).toEqual(['deadlift', 'romanian_deadlift', 'db_rdl']);
    expect(read('Bizeps', 'pain').avoid).toEqual(['biceps_curl', 'cable_curl']);
    expect(read('Rücken', 'other')).toEqual(NO_WISHES);
  });
});
