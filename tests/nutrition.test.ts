import { describe, expect, it } from 'vitest';
import { EMPTY_PROFILE } from '../src/db/repositories/profile';
import { EXERCISES } from '../src/db/seed';
import type { Movement, Plan, PlanDay, Profile } from '../src/db/types';
import { dailyNeeds, type Needs } from '../src/lib/nutrition';

const TODAY = '2026-12-29';
const NOTHING = { movement: [], strengthDays: 0 };
const day = (over: Partial<PlanDay>): PlanDay => ({ dayIndex: 0, name: 'A', place: 'gym', cardio: null, exercises: [], ...over });
const planOf = (...days: PlanDay[]): Plan => ({ id: 'p', name: 'P', targetDaysPerWeek: days.length, createdOn: null, days });
const none = planOf(day({}));
const run = planOf(day({ cardio: { activity: 'running', minutes: 60 } }));
const person: Profile = {
  ...EMPTY_PROFILE, goal: 'muscle', heightCm: 180, birthYear: 1996, sex: 'male', everyday: 'sitting',
};
const ok = (needs: Needs) => {
  if (needs.status !== 'ok') throw new Error(needs.status);
  return needs;
};

describe('Richtwerte', () => {
  it('folgen Mifflin-St Jeor mal Alltag', () => {
    // 10 · 80 + 6,25 · 180 - 5 · 30 + 5 = 1780, mal 1,4 = 2492
    expect(ok(dailyNeeds(person, 80, none, NOTHING, TODAY))).toMatchObject({ kcal: 2500, proteinG: 130, deficitKcal: 0 });
    // Frau: 1614 · 1,6 = 2582
    expect(ok(dailyNeeds({ ...person, sex: 'female', everyday: 'mixed' }, 80, none, NOTHING, TODAY)).kcal).toBe(2600);
  });

  it('liegen ohne Angabe zum Geschlecht zwischen beiden Formeln', () => {
    const kcal = (sex: Profile['sex']) => ok(dailyNeeds({ ...person, sex }, 80, none, NOTHING, TODAY)).kcal;
    expect(kcal('unspecified')).toBeGreaterThan(kcal('female'));
    expect(kcal('unspecified')).toBeLessThan(kcal('male'));
  });

  it('zählen das Training im Wochenschnitt dazu', () => {
    // Ausdauer zählt nur, wenn sie eingetragen ist: viermal eine Stunde Joggen in vier Wochen, 6,5 · 80 kg · 1 h / 7 Tage = 74
    expect(ok(dailyNeeds(person, 80, run, NOTHING, TODAY)).trainingKcal).toBe(0);
    const runs = ['05', '12', '19', '26'].map((d, id): Movement => ({ id, date: `2026-12-${d}`, activity: 'running', minutes: 60 }));
    expect(ok(dailyNeeds(person, 80, run, { movement: runs, strengthDays: 0 }, TODAY)).trainingKcal).toBe(70);
    const strength = planOf(day({ exercises: EXERCISES.slice(0, 5).map((exercise, i) => ({
      id: i, dayIndex: 0, orderIndex: i, weightSetOn: null, targetSets: 3, targetRepsMin: 8, targetRepsMax: 12, targetWeightKg: 0, exercise })) }));
    expect(ok(dailyNeeds(person, 80, strength, NOTHING, TODAY)).trainingKcal).toBeGreaterThan(0);
    // Läuft jemand statt des Krafttrainings, zählt es nicht zusätzlich.
    expect(ok(dailyNeeds(person, 80, strength, { movement: runs, strengthDays: 0 }, TODAY)).trainingKcal).toBe(70);
  });

  it('sinken nie durch mehr Bewegung und zählen Kraft neben täglichen Spaziergängen', () => {
    const strength = { ...planOf(day({ exercises: EXERCISES.slice(0, 5).map((exercise, i) => ({
      id: i, dayIndex: 0, orderIndex: i, weightSetOn: null, targetSets: 3, targetRepsMin: 8, targetRepsMax: 12, targetWeightKg: 0, exercise })) })), targetDaysPerWeek: 3 };
    const walks = (count: number) => Array.from({ length: count }, (_, id): Movement => ({ id, date: `2026-12-${String(id + 1).padStart(2, '0')}`, activity: 'walking', minutes: 30 }));
    const kcal = (count: number, strengthDays: number) => ok(dailyNeeds(person, 80, strength, { movement: walks(count), strengthDays }, TODAY)).trainingKcal;
    expect(kcal(12, 0)).toBeGreaterThanOrEqual(kcal(0, 0));
    expect(kcal(28, 12)).toBeGreaterThan(kcal(0, 12));
  });

  it('ziehen beim Abnehmen mäßig ab, bleiben über dem Grundumsatz und verschonen Schlanke', () => {
    const fitness: Profile = { ...person, goal: 'fitness' };
    expect(ok(dailyNeeds(fitness, 80, none, NOTHING, TODAY))).toMatchObject({ kcal: 2100, deficitKcal: 350 });
    // Wer sein Warum genannt hat, bekommt den Abzug nur beim Abnehmen.
    expect(ok(dailyNeeds({ ...fitness, whys: ['lose'] }, 80, none, NOTHING, TODAY)).deficitKcal).toBe(350);
    expect(ok(dailyNeeds({ ...fitness, goal: 'muscle', whys: ['stronger', 'lose'] }, 80, none, NOTHING, TODAY)).deficitKcal).toBe(350);
    expect(ok(dailyNeeds({ ...fitness, whys: ['stairs'] }, 80, none, NOTHING, TODAY)).deficitKcal).toBe(0);
    expect(ok(dailyNeeds(fitness, 64, none, NOTHING, TODAY)).deficitKcal).toBe(0); // BMI 19,8
    for (const kg of [65, 90, 150, 250]) {
      const needs = ok(dailyNeeds(fitness, kg, none, NOTHING, TODAY));
      expect(needs.deficitKcal).toBeLessThanOrEqual(500);
      expect(needs.kcal).toBeGreaterThan(10 * kg + 6.25 * 180 - 5 * 30 + 5);
    }
  });

  it('ziehen bei wenig Bedarf und ab 65 Jahren nichts oder nur bis 1500 kcal ab und erkennen Untergewicht', () => {
    const small: Profile = { ...person, goal: 'fitness', sex: 'female', heightCm: 150, birthYear: 1966 };
    expect(ok(dailyNeeds(small, 47, none, NOTHING, TODAY)).deficitKcal).toBe(0);
    expect(ok(dailyNeeds({ ...small, birthYear: 1990 }, 60, none, NOTHING, TODAY)).kcal).toBe(1500);
    expect(ok(dailyNeeds({ ...person, goal: 'fitness', birthYear: 1960 }, 90, none, NOTHING, TODAY)).deficitKcal).toBe(0);
    expect(ok(dailyNeeds(person, 50, none, NOTHING, TODAY)).underweight).toBe(true);
    expect(ok(dailyNeeds(person, 80, none, NOTHING, TODAY)).underweight).toBe(false);
  });

  it('deckeln das Eiweiß bei hohem Gewicht und empfehlen ohne Krafttraining weniger', () => {
    expect(ok(dailyNeeds(person, 150, none, NOTHING, TODAY)).proteinG).toBe(155); // 97,2 kg · 1,6
    expect(ok(dailyNeeds(person, 80, run, NOTHING, TODAY)).proteinG).toBe(65);
    expect(ok(dailyNeeds({ ...person, birthYear: 1950 }, 80, run, NOTHING, TODAY)).proteinG).toBe(80);
  });

  it('gibt es nicht für Minderjährige, auch nicht für alle, die dieses Jahr 18 werden', () => {
    expect(dailyNeeds({ ...person, birthYear: 2008 }, 80, none, NOTHING, TODAY)).toEqual({ status: 'minor' });
    expect(dailyNeeds({ ...person, birthYear: 2012, heightCm: null }, null, none, NOTHING, TODAY)).toEqual({ status: 'minor' });
    expect(dailyNeeds({ ...person, birthYear: 2007 }, 80, none, NOTHING, TODAY).status).toBe('ok');
  });

  it('nennen, welche Angaben fehlen', () => {
    expect(dailyNeeds({ ...person, sex: null, goal: null }, null, none, NOTHING, TODAY)).toEqual({ status: 'missing', fields: ['weight', 'sex'] });
  });
});
