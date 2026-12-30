import { describe, expect, it } from 'vitest';
import { getActivePlan, createPlan } from '../src/db/repositories/plans';
import { EMPTY_PROFILE, getProfile, updateProfile } from '../src/db/repositories/profile';
import { getOnboarded, setOnboarded } from '../src/db/repositories/settings';
import { migrate } from '../src/db/schema';
import { EXERCISES, seed } from '../src/db/seed';
import type { Joint, Plan, Venue, Why } from '../src/db/types';
import { answered, changeWhy, enduranceTip, focusFor, goalFor, interviewFrom, placeFor, profileFrom, pullTip, startAnswers, toggled, type Answers } from '../src/lib/onboarding';
import { proposePlan } from '../src/lib/planRules';
import { memoryDb } from './memoryDb';

const answers: Answers = { whys: ['start'], venue: 'home', dumbbells: false, dumbbellKg: [], joints: [], days: 2, minutes: 20 };
/** Alle Auswahlen aus den fünf Wünschen, mindestens einer. */
const COMBINATIONS = Array.from({ length: 31 }, (_, i) => (['stairs', 'back', 'stronger', 'lose', 'start'] as Why[]).filter((_w, bit) => (i + 1) & (1 << bit)));
const nobody = { goal: null, experience: null };

describe('Antworten im Onboarding', () => {
  it('beginnen mit zwei Trainings zu 20 Minuten', () => {
    expect(startAnswers(EMPTY_PROFILE, null, false)).toEqual({ whys: [], venue: null, dumbbells: null, dumbbellKg: [], joints: [], days: 2, minutes: 20 });
  });

  it('übernehmen, was schon bekannt ist, das Wochenziel erst nach dem ersten Onboarding', () => {
    const profile = { ...EMPTY_PROFILE, whys: ['back', 'lose'] as Why[], joints: ['knee' as Joint], minutes: 45 };
    const plan = { targetDaysPerWeek: 4 } as Plan;
    expect(startAnswers(profile, plan, true)).toMatchObject({ whys: ['back', 'lose'], joints: ['knee'], days: 4, minutes: 45 });
    expect(startAnswers(profile, plan, false).days).toBe(2);
    expect(startAnswers(profile, { targetDaysPerWeek: 7 } as Plan, true).days).toBe(2);
  });

  it('reichen erst mit allen nötigen Angaben für den nächsten Schritt', () => {
    expect(answered('why', { ...answers, whys: [] })).toBe(false);
    expect(answered('place', { ...answers, venue: null })).toBe(false);
    expect(answered('place', { ...answers, venue: 'both', dumbbells: null })).toBe(false);
    expect(answered('place', { ...answers, venue: 'gym', dumbbells: null })).toBe(true);
    expect(answered('joints', answers)).toBe(true);
    expect(interviewFrom({ ...answers, whys: [] }, nobody)).toBeNull();
  });

  it('bestimmen Ziel, Ort und Erfahrung', () => {
    expect((['stairs', 'back', 'stronger', 'lose', 'start'] as Why[]).map((w) => goalFor([w], null))).toEqual(['fitness', 'fitness', 'muscle', 'fitness', 'fitness']);
    expect(goalFor(['stronger'], 'strength')).toBe('strength');
    expect(goalFor(['lose', 'stronger'], null)).toBe('muscle');
    expect(goalFor(['lose', 'stairs'], 'strength')).toBe('fitness');
    expect([placeFor('home', true), placeFor('home', false), placeFor('gym', null), placeFor('both', true)]).toEqual(['dumbbells', 'none', 'gym', 'gym']);
    expect(interviewFrom(answers, nobody)).toMatchObject({ experience: 'beginner', place: 'none' });
    expect(interviewFrom(answers, { goal: null, experience: 'advanced' })).toMatchObject({ experience: 'advanced' });
  });

  it('ergeben für jede Kombination einen Plan mit dem gewählten Wochenziel', () => {
    for (const whys of COMBINATIONS) {
      for (const venue of ['home', 'gym', 'both'] as Venue[]) {
        for (const joints of [[], ['knee'], ['shoulder', 'wrist'], ['lower_back']] as Joint[][]) {
          const { plan } = proposePlan(EXERCISES, interviewFrom({ ...answers, whys, venue, joints }, nobody)!, { focus: focusFor(whys), exercises: [] }, {});
          expect(plan.days, `${whys} ${venue} ${joints}`).toHaveLength(2);
          for (const day of plan.days) expect(day.exercises.length, `${whys} ${venue} ${joints}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('raten nur zu Ausdauer, wenn sie zum Wunsch passt', () => {
    expect((['stairs', 'back', 'stronger', 'lose', 'start'] as Why[]).filter((w) => enduranceTip([w]))).toEqual(['stairs', 'lose']);
    expect(enduranceTip([])).toBeNull();
    expect(enduranceTip(['lose', 'back', 'stairs'])).toBe('Für mehr Puste und beim Abnehmen hilft an den übrigen Tagen zügiges Gehen.');
  });

  it('lassen sich an- und abwählen und rücken zusammen nach vorn, egal in welcher Reihenfolge', () => {
    expect(toggled(toggled([], 'back'), 'stairs')).toEqual(['back', 'stairs']);
    expect(toggled(['back', 'stairs'], 'back')).toEqual(['stairs']);
    expect(changeWhy({ whys: null, goal: null }, 'stronger')).toEqual({ whys: ['stronger'], goal: 'muscle' });
    // Ohne Wunsch bleibt das Ziel, damit „Kräftiger werden“ danach wieder zu „strength“ führt.
    expect(changeWhy({ whys: ['stronger'], goal: 'strength' }, 'stronger')).toEqual({ whys: [] });
    expect(focusFor(['back', 'stairs'])).toEqual(['quads', 'back', 'core']);
    expect(focusFor(['stairs', 'back'])).toEqual(focusFor(['back', 'stairs']));
  });

  it('nennen Kurzhanteln nur als Lösung, wenn damit gerudert werden kann', () => {
    expect(pullTip('dumbbells', [])).toBeNull();
    expect(pullTip('none', ['knee'])).toContain('Kurzhanteln');
    expect(pullTip('none', ['elbow'])).not.toContain('Kurzhanteln');
  });

  it('trainiert auch für die Treppen den Oberkörper mit, an jedem Tag', () => {
    const { plan } = proposePlan(EXERCISES, interviewFrom({ ...answers, whys: ['stairs'], venue: 'gym', days: 2, minutes: 20 }, nobody)!, { focus: focusFor(['stairs']), exercises: [] }, {});
    const groups = plan.days.map((d) => d.exercises.map((e) => EXERCISES.find((x) => x.id === e.exerciseId)!.muscleGroup));
    expect(groups).toHaveLength(2);
    for (const g of groups) {
      expect(g).toContain('quads');
      expect(g).toContain('back');
    }
  });

  it('rücken den Rücken nach vorn, wenn er stärker werden soll', () => {
    const { plan } = proposePlan(EXERCISES, interviewFrom({ ...answers, whys: ['back'] }, nobody)!, { focus: focusFor(['back']), exercises: [] }, {});
    expect(plan.days.every((d) => EXERCISES.find((e) => e.id === d.exercises[0].exerciseId)!.muscleGroup === 'back')).toBe(true);
  });
});

describe('Neuinstallation', () => {
  it('beginnt ohne Plan und merkt sich das Onboarding und die Antworten', async () => {
    const db = memoryDb();
    await migrate(db);
    await seed(db);
    expect(await getActivePlan(db)).toBeNull();
    expect(await getOnboarded(db)).toBe(false);
    await createPlan(db, 'neu', proposePlan(EXERCISES, interviewFrom(answers, nobody)!, { focus: [], exercises: [] }, {}).plan, '2026-12-29');
    await updateProfile(db, profileFrom(answers, nobody));
    await setOnboarded(db);
    await migrate(db);
    await seed(db);
    expect((await getActivePlan(db))!.targetDaysPerWeek).toBe(2);
    expect(await getOnboarded(db)).toBe(true);
    expect(await getProfile(db)).toMatchObject({ whys: ['start'], goal: 'fitness', venue: 'home', dumbbells: false, minutes: 20, joints: [], experience: null });
  });
});
