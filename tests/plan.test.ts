import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/db/seed';
import type { Joint, Place, Plan, Why } from '../src/db/types';
import { findTerms } from '../src/lib/noteTerms';
import { exercisePool, fitsPlace, NO_WISHES, proposePlan, type Interview, type Minutes, type StrengthDays, suitsBeginners } from '../src/lib/planRules';
import { focusFor } from '../src/lib/onboarding';
import { currentSteps, reached } from '../src/lib/ladders';
import { minutesFor } from '../src/lib/workout';

type PlanItems = ReturnType<typeof proposePlan>['plan']['days'][number]['exercises'];
const interview = (over: Partial<Interview> = {}): Interview => ({
  goal: 'muscle', experience: 'returning', place: 'gym', days: 3, minutes: 45, joints: [], ...over,
});
const find = (id: string) => EXERCISES.find((e) => e.id === id)!;
const label = ({ goal, experience, place, days, minutes }: Interview) => [goal, experience, place, `${days}x${minutes}`].join(' ');
const FOCUS = ([['start'], ['stairs'], ['back'], ['stairs', 'back']] as Why[][]).map(focusFor);
/** Alle Pläne ohne Beschwerden, auch mit den Schwerpunkten aus dem Onboarding. */
function each(check: (input: Interview, days: PlanItems[]) => void) {
  for (const focus of FOCUS)
  for (const place of ['gym', 'dumbbells', 'none'] as const) for (const goal of ['muscle', 'strength', 'fitness'] as const)
    for (const experience of ['beginner', 'returning', 'advanced'] as const) for (const days of [1, 2, 3, 4, 5] as const) for (const minutes of [10, 20, 30, 45] as const) {
      const input = interview({ place, goal, experience, days, minutes });
      check(input, proposePlan(EXERCISES, input, { ...NO_WISHES, focus }, {}).plan.days.map((d) => d.exercises));
    }
}
const words = (note: string) => findTerms(note, EXERCISES).map((t) => t.word);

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

  it('decken jede Woche Beine, Hüfte, Drücken, Ziehen und Rumpf ab', () => {
    const PARTS = { Beine: ['quads'], Hüfte: ['hamstrings', 'glutes'], Drücken: ['chest', 'shoulders'], Ziehen: ['back'], Rumpf: ['core'] };
    const gaps: string[] = [];
    each((input, days) => {
      if (input.days < 2 || input.minutes < 20) return;
      const groups = days.flat().map((e) => find(e.exerciseId).muscleGroup);
      for (const [part, muscles] of Object.entries(PARTS)) if (!groups.some((g) => muscles.includes(g))) gaps.push(`${label(input)}: ${part}`);
      // Ohne Geräte geht Rudern nicht, sonst muss es dabei sein.
      if (input.place !== 'none' && days.flat().some((e) => ['superman', 'prone_arm_raise', 'bird_dog', 'back_extension'].includes(e.exerciseId))) gaps.push(`${label(input)}: Rudern`);
    });
    expect(gaps).toEqual([]);
  });

  it('nutzen bis 30 Minuten die gewünschte Zeit und behalten bei 45 mindestens fünf Übungen', () => {
    const short: string[] = [];
    each((input, days) => {
      if (input.minutes > 30) return;
      const longest = Math.max(...days.map((d) => d.reduce((sum, e) => sum + minutesFor(find(e.exerciseId), e.targetSets), 0)));
      if (longest < input.minutes * 0.75) short.push(`${label(input)}: ${longest}`);
    });
    expect(short).toEqual([]);
    for (const day of proposePlan(EXERCISES, interview(), NO_WISHES, {}).plan.days) expect(day.exercises.length).toBeGreaterThanOrEqual(5);
  });

  it('sagen, wenn es ohne Geräte deutlich kürzer wird', () => {
    expect(proposePlan(EXERCISES, interview({ place: 'none', experience: 'beginner', days: 2, minutes: 45, joints: ['knee'] }), NO_WISHES, {}).onlyMinutes).toBeGreaterThan(25);
  });

  it('sperren keine Übung für den nächsten Tag, die am ersten aus Zeitgründen fehlt', () => {
    const { plan } = proposePlan(EXERCISES, interview({ place: 'dumbbells', days: 2, minutes: 20 }), NO_WISHES, {});
    const [a, b] = plan.days.map((d) => d.exercises.map((e) => e.exerciseId));
    expect(a).not.toContain('db_rdl');
    expect(b).toContain('db_rdl');
  });

  it('ersetzen fehlende Muskelgruppen durch dieselbe Bewegung', () => {
    // Ohne Geräte gibt es für Einsteiger keine Schulterübung. Gedrückt wird trotzdem an beiden Tagen.
    const { plan } = proposePlan(EXERCISES, interview({ place: 'none', experience: 'beginner', days: 2, minutes: 10 }), NO_WISHES, {});
    expect(plan.days.every((d) => d.exercises.some((e) => find(e.exerciseId).muscleGroup === 'chest'))).toBe(true);
  });

  it('legen Kniebeuge und Kreuzheben nicht auf einen Tag und Kurzhanteln nicht auf sehr schwere Sätze', () => {
    each((_, days) => {
      for (const day of days) {
        const ids = day.map((e) => e.exerciseId);
        expect(ids.includes('squat') && ids.includes('deadlift')).toBe(false);
        expect(ids.includes('db_bent_row') && ids.includes('db_rdl')).toBe(false);
        for (const e of day.filter((x) => x.targetRepsMax <= 8 && find(x.exerciseId).equipment !== 'bodyweight')) expect(find(e.exerciseId).equipment).not.toBe('dumbbell');
      }
    });
  });

  it('geben Einsteigern nur Übungen ohne Vorerfahrung, solange es welche gibt', () => {
    for (const place of ['gym', 'none'] as Place[]) {
      const { plan } = proposePlan(EXERCISES, interview({ place, experience: 'beginner', days: 2, minutes: 20 }), NO_WISHES, {});
      for (const e of plan.days.flatMap((d) => d.exercises)) {
        const group = EXERCISES.filter((x) => x.muscleGroup === find(e.exerciseId).muscleGroup && fitsPlace(x, place));
        expect(suitsBeginners(e.exerciseId) || !group.some((x) => suitsBeginners(x.id)), e.exerciseId).toBe(true);
      }
    }
  });

  it('nehmen Crunches und Frontheben nur, wenn die Muskelgruppe sonst nichts hat', () => {
    const pool = (joints: Joint[]) => exercisePool(EXERCISES, interview({ place: 'dumbbells', experience: 'beginner', joints }), NO_WISHES).map((e) => e.id);
    expect(pool([])).not.toContain('crunch');
    expect(pool([])).not.toContain('front_raise');
    expect(pool(['elbow'])).toContain('front_raise');
  });

  it('geben beim Einstieg nichts, was über der Stufe liegt', () => {
    const HARD = ['wall_sit', 'step_up', 'split_squat', 'bear_plank'];
    each((input, days) => {
      if (input.experience === 'beginner') for (const e of days.flat()) expect([...HARD, 'db_bent_row'], label(input)).not.toContain(e.exerciseId);
    });
    const pool = (steps: string[]) => exercisePool(EXERCISES, interview({ place: 'none', experience: 'beginner' }), NO_WISHES, true, steps).map((e) => e.id).filter((id) => HARD.includes(id));
    expect(pool(['sit_to_stand'])).toEqual(['wall_sit']);
    expect(pool(['bw_squat', 'plank'])).toEqual(HARD);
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
    // Für Bizeps, Trizeps und Waden fehlt nur die Erfahrung, das liegt nicht am Knie.
    expect((proposePlan(EXERCISES, interview({ joints: ['knee'], experience: 'beginner' }), NO_WISHES, {})).missing).toEqual(['quads']);
  });

  it('nennen Drücken als fehlend, wenn es wegen der Beschwerden ganz ausfällt', () => {
    const pressesHurt = EXERCISES.map((e) => (e.muscleGroup === 'chest' ? { ...e, jointStress: ['elbow' as const] } : e));
    const { missing } = proposePlan(pressesHurt, interview({ joints: ['elbow', 'shoulder'], experience: 'beginner' }), NO_WISHES, {});
    expect(missing).toEqual(expect.arrayContaining(['chest', 'shoulders']));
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

  it('rücken Schwerpunkte nach vorn und nehmen gewünschte Übungen', () => {
    const wishes = { focus: ['chest' as const], exercises: ['bench_press'] };
    const { plan } = proposePlan(EXERCISES, interview({ minutes: 30 }), wishes, {});
    expect(plan.days[0].exercises[0]).toMatchObject({ exerciseId: 'bench_press', targetSets: 4 });
    expect(plan.days.every((d) => find(d.exercises[0].exerciseId).muscleGroup === 'chest')).toBe(true);
  });

  it('melden, wenn keine Übung übrig bleibt', () => {
    expect(() => proposePlan([], interview(), NO_WISHES, {})).toThrow('keine Übung');
  });
});

describe('Schon Erreichtes', () => {
  it('enthält für Einsteiger nur Übungen ohne Vorerfahrung, an jedem Ort und mit jeder Beschwerde', () => {
    const joints: Joint[] = ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle'];
    for (const place of ['gym', 'dumbbells', 'none'] as const) for (const days of [1, 2, 3, 4, 5] as const) for (const minutes of [10, 20, 30, 45] as const) {
      for (const j of [[], joints, ...joints.map((x) => [x])]) {
        const { plan } = proposePlan(EXERCISES, interview({ place, days, minutes, joints: j, experience: 'beginner' }), NO_WISHES, {});
        expect(plan.days.flatMap((d) => d.exercises).filter((e) => !suitsBeginners(e.exerciseId)).map((e) => e.exerciseId)).toEqual([]);
      }
    }
    const few = proposePlan(EXERCISES, interview({ place: 'none', days: 5, minutes: 45, joints, experience: 'beginner' }), NO_WISHES, {});
    expect(few.onlyMinutes).toBeLessThan(27);
    expect(proposePlan(EXERCISES, interview({ days: 2, minutes: 20, experience: 'beginner' }), NO_WISHES, {}).onlyMinutes).toBeNull();
  });

  it('zählt auch ohne Satz, wenn die Stufe im Plan selbst gewählt wurde', () => {
    const item = { id: 1, dayIndex: 0, orderIndex: 0, targetSets: 2, targetRepsMin: 8, targetRepsMax: 15, targetWeightKg: 0, exercise: find('table_push_up') };
    const planOf = (weightSetOn: string | null) => ({ days: [{ exercises: [{ ...item, weightSetOn }] }] }) as Plan;
    expect(currentSteps(reached(['wall_push_up'], planOf('2026-12-29')))).toEqual(['table_push_up']);
    expect(currentSteps(reached(['wall_push_up'], planOf(null)))).toEqual(['wall_push_up']);
    expect(reached([], null)).toEqual([]);
  });

  it('bleibt im neuen Plan: die Stufe jeder Leiter, auch bei Einsteigern', () => {
    const input = interview({ place: 'none', experience: 'beginner' });
    const ids = (trained: string[]) => proposePlan(EXERCISES, input, NO_WISHES, {}, trained).plan.days.flatMap((d) => d.exercises.map((e) => e.exerciseId));
    expect(ids([])).toContain('wall_push_up');
    expect(ids(['wall_push_up', 'table_push_up', 'knee_push_up'])).toContain('knee_push_up');
    expect(ids(['wall_push_up', 'table_push_up', 'knee_push_up'])).not.toContain('wall_push_up');
    // Im Studio verdrängen sie keine Geräte.
    expect(proposePlan(EXERCISES, interview(), NO_WISHES, {}, ['knee_push_up']).plan.days.flatMap((d) => d.exercises.map((e) => e.exerciseId))).not.toContain('knee_push_up');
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
    }
    for (const note of ['Trizepsdrücken', 'Überkopfdrücken', 'Beindrücken']) {
      expect(findTerms(note, EXERCISES).flatMap((t) => t.muscles), note).toEqual([]);
    }
    expect(findTerms('oberer Rücken', EXERCISES)[0].muscles).toEqual(['back']);
  });
});
