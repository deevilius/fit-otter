import { describe, expect, it } from 'vitest';
import { getActivePlan, createPlan } from '../src/db/repositories/plans';
import { EMPTY_PROFILE, getProfile, updateProfile } from '../src/db/repositories/profile';
import { getOnboarded, setOnboarded } from '../src/db/repositories/settings';
import { migrate } from '../src/db/schema';
import { EXERCISES, seed } from '../src/db/seed';
import type { Joint, Plan, Venue, Why } from '../src/db/types';
import { answered, enduranceTip, focusFor, goalFor, interviewFrom, placeFor, profileFrom, pullTip, startAnswers, type Answers } from '../src/lib/onboarding';
import { proposePlan } from '../src/lib/planRules';
import { memoryDb } from './memoryDb';

const answers: Answers = { why: 'start', venue: 'home', dumbbells: false, joints: [], days: 2, minutes: 20 };
const nobody = { goal: null, experience: null };

describe('Antworten im Onboarding', () => {
  it('beginnen mit zwei Trainings zu 20 Minuten', () => {
    expect(startAnswers(EMPTY_PROFILE, null, false)).toEqual({ why: null, venue: null, dumbbells: null, joints: [], days: 2, minutes: 20 });
  });

  it('übernehmen, was schon bekannt ist, das Wochenziel erst nach dem ersten Onboarding', () => {
    const profile = { ...EMPTY_PROFILE, why: 'back' as const, joints: ['knee' as Joint], minutes: 45 };
    const plan = { targetDaysPerWeek: 4 } as Plan;
    expect(startAnswers(profile, plan, true)).toMatchObject({ why: 'back', joints: ['knee'], days: 4, minutes: 45 });
    expect(startAnswers(profile, plan, false).days).toBe(2);
    expect(startAnswers(profile, { targetDaysPerWeek: 7 } as Plan, true).days).toBe(2);
  });

  it('reichen erst mit allen nötigen Angaben für den nächsten Schritt', () => {
    expect(answered('why', { ...answers, why: null })).toBe(false);
    expect(answered('place', { ...answers, venue: null })).toBe(false);
    expect(answered('place', { ...answers, venue: 'both', dumbbells: null })).toBe(false);
    expect(answered('place', { ...answers, venue: 'gym', dumbbells: null })).toBe(true);
    expect(answered('joints', answers)).toBe(true);
    expect(interviewFrom({ ...answers, why: null }, nobody)).toBeNull();
  });

  it('bestimmen Ziel, Ort und Erfahrung', () => {
    expect((['stairs', 'back', 'stronger', 'lose', 'start'] as Why[]).map((w) => goalFor(w, null))).toEqual(['fitness', 'fitness', 'muscle', 'fitness', 'fitness']);
    expect(goalFor('stronger', 'strength')).toBe('strength');
    expect([placeFor('home', true), placeFor('home', false), placeFor('gym', null), placeFor('both', true)]).toEqual(['dumbbells', 'none', 'gym', 'gym']);
    expect(interviewFrom(answers, nobody)).toMatchObject({ experience: 'beginner', place: 'none' });
    expect(interviewFrom(answers, { goal: null, experience: 'advanced' })).toMatchObject({ experience: 'advanced' });
  });

  it('ergeben für jede Kombination einen Plan mit dem gewählten Wochenziel', () => {
    for (const why of ['stairs', 'back', 'stronger', 'lose', 'start'] as Why[]) {
      for (const venue of ['home', 'gym', 'both'] as Venue[]) {
        for (const joints of [[], ['knee'], ['shoulder', 'wrist'], ['lower_back']] as Joint[][]) {
          const { plan } = proposePlan(EXERCISES, interviewFrom({ ...answers, why, venue, joints }, nobody)!, { focus: focusFor(why), exercises: [] }, {});
          expect(plan.days, `${why} ${venue} ${joints}`).toHaveLength(2);
          for (const day of plan.days) expect(day.exercises.length, `${why} ${venue} ${joints}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('raten nur zu Ausdauer, wenn sie zum Wunsch passt', () => {
    expect((['stairs', 'back', 'stronger', 'lose', 'start'] as Why[]).filter((w) => enduranceTip(w))).toEqual(['stairs', 'lose']);
    expect(enduranceTip(null)).toBeNull();
  });

  it('nennen Kurzhanteln nur als Lösung, wenn damit gerudert werden kann', () => {
    expect(pullTip('dumbbells', [])).toBeNull();
    expect(pullTip('none', ['knee'])).toContain('Kurzhanteln');
    expect(pullTip('none', ['elbow'])).not.toContain('Kurzhanteln');
  });

  it('trainiert auch für die Treppen den Oberkörper mit, an jedem Tag', () => {
    const { plan } = proposePlan(EXERCISES, interviewFrom({ ...answers, why: 'stairs', venue: 'gym', days: 2, minutes: 20 }, nobody)!, { focus: focusFor('stairs'), exercises: [] }, {});
    const groups = plan.days.map((d) => d.exercises.map((e) => EXERCISES.find((x) => x.id === e.exerciseId)!.muscleGroup));
    expect(groups).toHaveLength(2);
    for (const g of groups) {
      expect(g).toContain('quads');
      expect(g).toContain('back');
    }
  });

  it('rücken den Rücken nach vorn, wenn er stärker werden soll', () => {
    const { plan } = proposePlan(EXERCISES, interviewFrom({ ...answers, why: 'back' }, nobody)!, { focus: focusFor('back'), exercises: [] }, {});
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
    expect(await getProfile(db)).toMatchObject({ why: 'start', goal: 'fitness', venue: 'home', dumbbells: false, minutes: 20, joints: [], experience: null });
  });
});
