import { useMemo } from 'react';
import { create } from 'zustand';
import { getDb } from '../db/client';
import * as dayChanges from '../db/repositories/dayChanges';
import { getExercises } from '../db/repositories/exercises';
import * as logs from '../db/repositories/logs';
import * as plans from '../db/repositories/plans';
import * as suggestions from '../db/repositories/suggestions';
import type { DayChange, Exercise, Joint, KnownWeight, LastWorkout, LoggedSet, NewPlan, Plan, Suggestion, Targets } from '../db/types';
import { applyDayChanges } from '../lib/dayRules';
import { localDate, weekOf } from '../lib/format';
import { planSuggestions } from '../lib/suggestions';
import { EFFORT, withLogged, type Effort } from '../lib/workout';

export interface SetInput {
  exerciseId: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  rir: number | null;
}

interface AppState {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  today: string;
  dayIndex: number;
  plan: Plan | null;
  exercises: Exercise[];
  sets: LoggedSet[];
  previous: Record<string, LoggedSet[]>;
  /** Tage dieser Woche mit mindestens einem Satz. */
  trainedDates: string[];
  lastWorkout: LastWorkout | null;
  /** Schmerzangabe je Übung, auch bevor der erste Satz gespeichert ist. */
  pain: Record<string, Joint | null>;

  /** Anpassungen, die nur heute für den gewählten Trainingstag gelten. */
  changes: DayChange[];
  /** Offene Vorschläge für den Plan. */
  suggestions: Suggestion[];

  init: () => Promise<void>;
  refreshDate: () => Promise<void>;
  selectDay: (dayIndex: number) => Promise<void>;
  saveSet: (input: SetInput) => Promise<void>;
  deleteSet: (id: number) => Promise<void>;
  setPain: (exerciseId: string, joint: Joint | null) => Promise<void>;
  /** Anstrengung für alle heutigen Sätze einer Übung. */
  setEffort: (exerciseId: string, effort: Effort) => Promise<void>;
  savePlanExercise: (id: number, exerciseId: string, targets: Targets) => Promise<void>;
  addPlanExercise: (dayIndex: number, exerciseId: string, targets: Targets) => Promise<void>;
  removePlanExercise: (id: number) => Promise<void>;
  /** Bekannte Gewichte für einen neuen Plan: im jetzigen Plan später gesetzt, sonst zuletzt trainiert. */
  knownWeights: () => Promise<Record<string, KnownWeight>>;
  adoptPlan: (plan: NewPlan) => Promise<void>;
  decideSuggestion: (id: number, accept: boolean) => Promise<void>;
  adjustDay: (changes: DayChange[]) => Promise<void>;
  resetDay: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => {
  async function loadTrainedDates(today: string) {
    const week = weekOf(today);
    return logs.getTrainedDates(await getDb(), week[0], week[6]);
  }

  async function loadDay(plan: Plan, today: string, dayIndex: number) {
    const db = await getDb();
    const sets = await logs.getSets(db, today, plan.id, dayIndex);
    const previous: Record<string, LoggedSet[]> = {};
    const changes = await dayChanges.getDayChanges(db, today, plan.id, dayIndex);
    const day = plan.days.find((d) => d.dayIndex === dayIndex);
    const items = day ? applyDayChanges(day, changes, await getExercises(db)).exercises : [];
    for (const id of new Set([...items.map((i) => i.exercise.id), ...sets.map((l) => l.exerciseId)])) {
      previous[id] = await logs.getPreviousSets(db, id, today, plan.id, dayIndex);
    }
    const pain: Record<string, Joint | null> = {};
    for (const s of sets) pain[s.exerciseId] = s.painFlag;
    const trainedDates = await loadTrainedDates(today);
    const lastWorkout = await logs.getLastWorkout(db, plan.id, today);
    return { plan, today, dayIndex, changes, sets, previous, pain, trainedDates, lastWorkout };
  }

  // Sätze und Vorschläge werden nacheinander geschrieben. Sonst entstünden Vorschläge doppelt, oder ein Satz geriete in
  // die Transaktion einer Entscheidung.
  let queue: Promise<unknown> = Promise.resolve();
  function enqueue(task: () => Promise<void>): Promise<void> {
    const result = queue.then(task);
    queue = result.catch(() => {});
    return result;
  }

  // Nach einer Entscheidung rückt die nächste Karte nach. Ein doppelter Tipp soll sie nicht treffen.
  let justDecided = false;

  /** Bewertet den Plan neu. */
  function evaluate() {
    return enqueue(async () => {
      const db = await getDb();
      const plan = await plans.getActivePlan(db);
      if (!plan) return;
      const last = await logs.getLastWeights(db);
      const lastKg = Object.fromEntries(Object.entries(last).map(([id, { kg }]) => [id, kg]));
      const open = planSuggestions(
        plan, await getExercises(db), await logs.getPlanLogs(db, plan.id), await suggestions.getDecided(db, plan.id), lastKg, get().today);
      set({ suggestions: await suggestions.replacePending(db, open, get().today) });
    }).catch((e) => console.warn('Vorschläge konnten nicht berechnet werden.', e));
  }

  async function reloadSets() {
    const { plan, today, dayIndex } = get();
    if (!plan) return;
    const sets = await logs.getSets(await getDb(), today, plan.id, dayIndex);
    const trainedDates = await loadTrainedDates(today);
    // Wurde inzwischen ein anderer Tag geladen, gehören diese Sätze nicht mehr dazu.
    if (get().today === today && get().dayIndex === dayIndex) set({ sets, trainedDates });
    void evaluate();
  }

  async function reloadDay() {
    const plan = await plans.getActivePlan(await getDb());
    if (!plan) return;
    const loaded = await loadDay(plan, get().today, get().dayIndex);
    set({ ...loaded, pain: { ...get().pain, ...loaded.pain } });
  }

  async function reloadPlan() {
    await reloadDay();
    await evaluate();
  }

  return {
    status: 'loading',
    error: null,
    today: localDate(new Date()),
    dayIndex: 0,
    plan: null,
    exercises: [],
    sets: [],
    previous: {},
    trainedDates: [],
    lastWorkout: null,
    pain: {},
    changes: [],
    suggestions: [],

    init: async () => {
      set({ status: 'loading', error: null });
      try {
        const db = await getDb();
        const plan = await plans.getActivePlan(db);
        if (!plan) throw new Error('Kein Trainingsplan gefunden.');
        const today = localDate(new Date());
        const day = await loadDay(plan, today, await logs.getSuggestedDay(db, plan, today));
        set({ ...day, exercises: await getExercises(db), status: 'ready' });
        void evaluate();
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    },

    refreshDate: async () => {
      const { plan, today } = get();
      const now = localDate(new Date());
      if (!plan || now === today) return;
      set(await loadDay(plan, now, await logs.getSuggestedDay(await getDb(), plan, now)));
      void evaluate();
    },

    selectDay: async (dayIndex) => {
      const { plan, today } = get();
      if (plan) set(await loadDay(plan, today, dayIndex));
    },

    saveSet: async (input) => {
      const { plan, today, dayIndex, pain } = get();
      if (!plan) return;
      await enqueue(async () => logs.saveSet(await getDb(), {
        ...input, date: today, planId: plan.id, dayIndex, painFlag: pain[input.exerciseId] ?? null,
      }));
      await reloadSets();
    },

    deleteSet: async (id) => {
      await enqueue(async () => logs.deleteSet(await getDb(), id));
      await reloadSets();
    },

    setPain: async (exerciseId, joint) => {
      const { plan, today, dayIndex, pain } = get();
      if (!plan) return;
      set({ pain: { ...pain, [exerciseId]: joint } });
      await enqueue(async () => logs.setPainFlag(await getDb(), today, plan.id, dayIndex, exerciseId, joint));
      await reloadSets();
    },

    setEffort: async (exerciseId, effort) => {
      const { plan, today, dayIndex } = get();
      if (!plan) return;
      await enqueue(async () => logs.setEffort(await getDb(), today, plan.id, dayIndex, exerciseId, EFFORT[effort]));
      await reloadSets();
    },

    savePlanExercise: async (id, exerciseId, targets) => {
      await plans.savePlanExercise(await getDb(), id, exerciseId, targets, localDate(new Date()));
      await reloadPlan();
    },

    addPlanExercise: async (dayIndex, exerciseId, targets) => {
      const { plan } = get();
      if (!plan) return;
      await plans.addPlanExercise(await getDb(), plan.id, dayIndex, exerciseId, targets, localDate(new Date()));
      await reloadPlan();
    },

    removePlanExercise: async (id) => {
      await plans.removePlanExercise(await getDb(), id);
      await reloadPlan();
    },

    knownWeights: async () => {
      const known: Record<string, KnownWeight> = {};
      const last = await logs.getLastWeights(await getDb());
      for (const [id, { kg }] of Object.entries(last)) known[id] = { kg, setOn: null };
      for (const e of (get().plan?.days ?? []).flatMap((d) => d.exercises)) {
        const { weightSetOn, targetWeightKg: kg, exercise: { id } } = e;
        if (weightSetOn && kg > 0 && weightSetOn >= (last[id]?.date ?? '')) known[id] = { kg, setOn: weightSetOn };
      }
      return known;
    },

    adoptPlan: async (newPlan) => {
      const db = await getDb();
      await plans.createPlan(db, `plan_${Date.now()}`, newPlan);
      const plan = await plans.getActivePlan(db);
      if (plan) set(await loadDay(plan, get().today, plan.days[0].dayIndex));
      await evaluate();
    },

    decideSuggestion: async (id, accept) => {
      if (justDecided) return;
      justDecided = true;
      setTimeout(() => { justDecided = false; }, 600);
      set({ suggestions: get().suggestions.filter((s) => s.id !== id) });
      await enqueue(async () => suggestions.decide(await getDb(), id, accept, get().today));
      await reloadPlan();
    },

    adjustDay: async (changes) => {
      const { plan, today, dayIndex } = get();
      if (!plan) return;
      await enqueue(async () => dayChanges.addDayChanges(await getDb(), today, plan.id, dayIndex, changes));
      await reloadDay();
    },

    resetDay: async () => {
      const { plan, today, dayIndex } = get();
      if (!plan) return;
      await enqueue(async () => dayChanges.clearDayChanges(await getDb(), today, plan.id, dayIndex));
      await reloadDay();
    },
  };
});

/** Der gewählte Trainingstag, wie er heute gilt: mit Anpassungen und allen schon gemachten Sätzen. */
export function useToday() {
  const { plan, dayIndex, changes, sets, exercises } = useAppStore();
  return useMemo(() => {
    const planned = plan?.days.find((d) => d.dayIndex === dayIndex);
    if (!planned) return null;
    const day = applyDayChanges(planned, changes, exercises);
    return { ...day, exercises: withLogged(day.exercises, sets, exercises) };
  }, [plan, dayIndex, changes, sets, exercises]);
}
