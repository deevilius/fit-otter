import { describe, expect, it } from 'vitest';
import { GUIDES } from '../src/content/exercises';
import { EXERCISES } from '../src/db/seed';
import type { Plan, PlanExercise } from '../src/db/types';
import { applyDayChanges } from '../src/lib/dayRules';
import { afterIntro, introEdits, isHold, ladderOf, neighbour, oneStepEach, stepFrom, targetText, unitOf, usualReps } from '../src/lib/ladders';
import { exercisePool, NO_WISHES } from '../src/lib/planRules';
import { introFigure, setFigure } from '../src/lib/taro';
import { holdAt } from '../src/lib/workout';

const find = (id: string) => EXERCISES.find((e) => e.id === id)!;
const row = (id: string, kg = 0): PlanExercise => ({
  id: 1, dayIndex: 0, orderIndex: 0, weightSetOn: null, exercise: find(id), targetSets: 3, targetRepsMin: 8, targetRepsMax: 12, targetWeightKg: kg,
});

describe('Anleitungen', () => {
  it.each(Object.entries(GUIDES))('%s ist vollständig und steht im Katalog', (id, guide) => {
    expect(find(id)).toBeDefined();
    const { steps, cue, mistake, checks, source } = guide!;
    for (const text of [...steps, cue, mistake, ...checks.flatMap((c) => [c.question, c.tip])]) expect(text.length).toBeGreaterThan(10);
    for (const { question } of checks) expect(question).toMatch(/\?$/);
    expect(source.url).toMatch(/^https:\/\//);
  });

  it('gibt es für jede Stufe jeder Leiter und jede Halteübung', () => {
    for (const { id } of EXERCISES.filter((e) => ladderOf(e.id) || isHold(e.id))) expect(GUIDES[id], id).toBeDefined();
  });
});

it('Im Studio sind für Einsteiger die großen Muskelgruppen erklärt', () => {
  const pool = exercisePool(EXERCISES, { place: 'gym', joints: [], experience: 'beginner' }, NO_WISHES);
  for (const muscle of ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'core']) {
    expect(pool.some((e) => e.muscleGroup === muscle && GUIDES[e.id]), muscle).toBe(true);
  }
});

describe('Leitern', () => {
  it('belasten auf jeder Stufe dieselben Gelenke und dieselbe Muskelgruppe', () => {
    for (const e of EXERCISES) {
      for (const id of ladderOf(e.id)?.steps ?? []) {
        expect([...find(id).jointStress].sort(), `${e.id} und ${id}`).toEqual([...e.jointStress].sort());
        expect(find(id).muscleGroup).toBe(e.muscleGroup);
      }
    }
  });

  it('führen Stufe für Stufe und enden oben und unten', () => {
    expect(stepFrom('wall_push_up', 1)).toBe('table_push_up');
    expect(stepFrom('wall_push_up', -1)).toBeNull();
    expect(stepFrom('push_up', 1)).toBeNull();
    expect(stepFrom('bench_press', 1)).toBeNull();
  });

  it('bieten keine Stufe an, die heute schon dran ist oder wehtut', () => {
    expect(neighbour(EXERCISES, 'wall_push_up', 1, { exercises: [row('wall_push_up')] }, [])?.id).toBe('table_push_up');
    expect(neighbour(EXERCISES, 'wall_push_up', 1, { exercises: [row('table_push_up')] }, [])).toBeNull();
    expect(neighbour(EXERCISES, 'wall_push_up', 1, undefined, ['shoulder'])).toBeNull();
  });

  it('bringen nur eine Stufe in den Plan, zum Einstieg die leichteste', () => {
    const ids = (easy: boolean, wanted: string[] = []) => oneStepEach(EXERCISES, easy, wanted).map((e) => e.id).filter((id) => id.endsWith('push_up') && ladderOf(id));
    expect(ids(true)).toEqual(['wall_push_up']);
    expect(ids(false)).toEqual(['push_up']);
    expect(ids(false, ['knee_push_up'])).toEqual(['knee_push_up']);
    // „mehr Liegestütze“ meint alle Stufen.
    const all = ['wall_push_up', 'table_push_up', 'knee_push_up', 'push_up'];
    expect(ids(false, all)).toEqual(['push_up']);
    expect(ids(true, all)).toEqual(['wall_push_up']);
  });

  it('lassen Einsteiger ohne Geräte mit erklärten Übungen anfangen, wo es welche gibt', () => {
    const pool = exercisePool(EXERCISES, { place: 'none', joints: [], experience: 'beginner' }, NO_WISHES);
    for (const muscle of ['chest', 'quads', 'glutes', 'hamstrings', 'back', 'core']) {
      const group = pool.filter((e) => e.muscleGroup === muscle);
      expect(group.length, muscle).toBeGreaterThan(0);
      for (const e of group) expect(GUIDES[e.id], e.id).toBeDefined();
    }
  });
});

it('Wer Erfahrung hat, bekommt keine reinen Lernübungen, solange es andere gibt', () => {
  const ids = (joints: ('lower_back')[] = []) => exercisePool(EXERCISES, { place: 'none', joints, experience: 'advanced' }, NO_WISHES).map((e) => e.id);
  expect(ids()).not.toContain('hip_hinge');
  expect(ids()).not.toContain('prone_arm_raise');
});

describe('Nach dem Kennenlernen', () => {
  const day = { exercises: [row('wall_push_up')] };
  const weights = { more: 9, less: 7 };
  it('geht es bei „Zu leicht“ und „Zu schwer“ auf die Nachbarstufe', () => {
    expect(afterIntro('easy', row('wall_push_up'), day, EXERCISES, [], weights)).toMatchObject({ type: 'step', to: { id: 'table_push_up' } });
    expect(afterIntro('hard', row('push_up'), day, EXERCISES, [], weights)).toMatchObject({ type: 'step', to: { id: 'knee_push_up' } });
    expect(afterIntro('right', row('push_up'), day, EXERCISES, [], weights)).toBeNull();
  });
  it('hilft ohne Nachbarstufe das Gewicht, sonst weniger Wiederholungen', () => {
    expect(afterIntro('easy', row('db_row', 8), day, EXERCISES, [], weights)).toEqual({ type: 'weight', kg: 9 });
    expect(afterIntro('hard', row('db_row', 8), day, EXERCISES, [], weights)).toEqual({ type: 'weight', kg: 7 });
    expect(afterIntro('hard', row('wall_push_up'), day, EXERCISES, [], weights)).toEqual({ type: 'fewer' });
    expect(afterIntro('easy', row('push_up'), day, EXERCISES, [], weights)).toBeNull();
  });
});

describe('Speichern nach dem Kennenlernen', () => {
  const plan: Plan = { id: 'p', name: 'Test', targetDaysPerWeek: 1, createdOn: null, days: [{ dayIndex: 0, name: 'A', weekday: null, place: null, cardio: null, exercises: [row('goblet_squat', 12)] }] };
  const wallPlan: Plan = { ...plan, days: [{ ...plan.days[0], exercises: [row('wall_push_up')] }] };
  const table = { type: 'step' as const, to: find('table_push_up') };

  it('kürzt den Plan nicht, wenn nur heute weniger Sätze dran sind', () => {
    const edits = introEdits(plan, { ...row('goblet_squat', 12), targetSets: 2 }, { type: 'weight', kg: 10 });
    expect(edits).toEqual({ step: null, today: [], targets: { targetSets: 3, targetRepsMin: 8, targetRepsMax: 12, targetWeightKg: 10 } });
  });
  it('behält die heutige Kürzung auf der neuen Stufe', () => {
    const edits = introEdits(wallPlan, { ...row('wall_push_up'), targetSets: 2 }, table);
    expect(edits.step).toMatchObject({ toId: 'table_push_up', targets: { targetSets: 3 } });
    expect(applyDayChanges({ ...wallPlan.days[0], exercises: [row('table_push_up')] }, edits.today, EXERCISES).exercises[0].targetSets).toBe(2);
    expect(introEdits(wallPlan, row('wall_push_up'), table).today).toEqual([]);
  });
  it('ändert bei einem Tausch für heute nur heute', () => {
    const edits = introEdits(wallPlan, row('goblet_squat', 12), { type: 'weight', kg: 10 });
    expect(edits).toMatchObject({ step: null, targets: null });
    const day = applyDayChanges({ ...plan.days[0] }, edits.today, EXERCISES);
    expect(day.exercises[0]).toMatchObject({ targetWeightKg: 10, exercise: { id: 'goblet_squat' } });
  });
});

describe('Halteübungen', () => {
  it('zählen Sekunden, andere Übungen Wiederholungen', () => {
    expect(usualReps(find('plank'))).toEqual([20, 40]);
    expect(unitOf('plank')).toBe('Sekunden');
    expect(unitOf('bird_dog')).toBe('Mal je Seite');
    expect(targetText('plank', { targetSets: 2, targetRepsMin: 20, targetRepsMax: 40 })).toBe('2 × 20–40 Sek.');
    expect(targetText('push_up', { targetSets: 2, targetRepsMin: 8, targetRepsMax: 15 })).toBe('2 × 8–15');
  });
  it('lassen fünf Sekunden Zeit, in Position zu gehen', () => {
    expect(holdAt(1000, 1000)).toEqual({ ready: 5, seconds: 0 });
    expect(holdAt(1000, 5900)).toEqual({ ready: 1, seconds: 0 });
    expect(holdAt(1000, 6000)).toEqual({ ready: 0, seconds: 0 });
    expect(holdAt(1000, 26_500)).toEqual({ ready: 0, seconds: 20 });
    expect(holdAt(1000, 900)).toEqual({ ready: 5, seconds: 0 });
  });
});

it('Die Figur macht auf kleinen Handys den Zahlen Platz und bleibt beim Kennenlernen sichtbar', () => {
  expect(setFigure(640, true)).toBe(0);
  expect(setFigure(860, false)).toBeGreaterThan(setFigure(860, true));
  expect(introFigure(560)).toBe(140);
  expect(introFigure(915)).toBe(250);
});
