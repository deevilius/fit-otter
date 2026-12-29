import { describe, expect, it } from 'vitest';
import { GUIDES } from '../src/content/exercises';
import { EXERCISES } from '../src/db/seed';
import type { Joint, Place } from '../src/db/types';
import { findTerms, meaningsFor, readNote, soundsPainful, wishesFrom, type Meaning } from '../src/lib/noteTerms';
import { exercisePool, fitsPlace, NO_WISHES, proposePlan, type Interview, type Minutes, type StrengthDays } from '../src/lib/planRules';
import { minutesFor } from '../src/lib/workout';

const interview = (over: Partial<Interview> = {}): Interview => ({
  goal: 'muscle', experience: 'returning', place: 'gym', days: 3, minutes: 45, joints: [], ...over,
});
const find = (id: string) => EXERCISES.find((e) => e.id === id)!;
const words = (note: string) => findTerms(note, EXERCISES).map((t) => t.word);
const read = (note: string, meaning: Meaning) => wishesFrom(findTerms(note, EXERCISES).map((term) => ({ term, meaning })), EXERCISES);

describe('Planregeln', () => {
  it('ergeben für jede Kombination einen gültigen Plan', () => {
    for (const place of ['gym', 'dumbbells', 'none'] as Place[]) {
      for (const days of [1, 2, 3, 4, 5] as StrengthDays[]) {
        for (const minutes of [10, 20, 30, 45] as Minutes[]) {
          for (const experience of ['beginner', 'returning', 'advanced'] as const) {
            const input = interview({ place, days, minutes, experience });
            const pool = exercisePool(EXERCISES, input, NO_WISHES).map((e) => e.id);
            const { plan } = proposePlan(EXERCISES, input, NO_WISHES, {});
            expect(plan.days).toHaveLength(days);
            for (const day of plan.days) {
              const ids = day.exercises.map((e) => e.exerciseId);
              expect(new Set(ids).size, day.name).toBe(ids.length);
              expect(ids.length, `${place} ${day.name}`).toBeGreaterThanOrEqual(2);
              expect(ids.every((id) => pool.includes(id))).toBe(true);
              expect(day.place).toBe(place);
              const total = day.exercises.reduce((sum, e) => sum + minutesFor(find(e.exerciseId), e.targetSets), 0);
              expect(total, `${place} ${day.name} ${minutes}`).toBeLessThanOrEqual(minutes + 3);
            }
          }
        }
      }
    }
  });

  it('geben Einsteigern nur erklärte Übungen, solange es welche gibt', () => {
    for (const place of ['gym', 'none'] as Place[]) {
      const { plan } = proposePlan(EXERCISES, interview({ place, experience: 'beginner', days: 2, minutes: 20 }), NO_WISHES, {});
      for (const e of plan.days.flatMap((d) => d.exercises)) {
        const group = EXERCISES.filter((x) => x.muscleGroup === find(e.exerciseId).muscleGroup && fitsPlace(x, place));
        expect(!!GUIDES[e.exerciseId] || !group.some((x) => GUIDES[x.id]), e.exerciseId).toBe(true);
      }
    }
  });

  it('muten Einsteigern keine Pike-Liegestütze zu', () => {
    const input = interview({ place: 'none', experience: 'beginner', days: 3, minutes: 45 });
    const planned = (wishes = NO_WISHES) => proposePlan(EXERCISES, input, wishes, {}).plan.days.flatMap((d) => d.exercises.map((e) => e.exerciseId));
    expect(planned()).not.toContain('pike_push_up');
    expect(planned({ ...NO_WISHES, exercises: ['pike_push_up'] })).toContain('pike_push_up');
  });

  it('schonen jedes angegebene Gelenk und nennen, was dadurch fehlt', () => {
    for (const joint of ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle'] as Joint[]) {
      const { plan } = proposePlan(EXERCISES, interview({ joints: [joint] }), NO_WISHES, {});
      for (const e of plan.days.flatMap((d) => d.exercises)) expect(find(e.exerciseId).jointStress).not.toContain(joint);
    }
    expect((proposePlan(EXERCISES, interview({ joints: ['knee'] }), NO_WISHES, {})).missing).toEqual(['quads']);
  });

  it('weichen auf Ganzkörpertage aus, bevor ein Tag fast leer bleibt', () => {
    const { plan } = proposePlan(EXERCISES, interview({ place: 'dumbbells', days: 5, joints: ['shoulder'] }), NO_WISHES, {});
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
    const { plan } = proposePlan(EXERCISES, interview({ goal: 'strength', experience: 'advanced' }), NO_WISHES, { squat: { kg: 95, setOn: '2026-12-01' } });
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
