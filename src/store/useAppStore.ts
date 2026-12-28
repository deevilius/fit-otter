import { create } from 'zustand';
import { getDb } from '../db/client';
import { getExercises } from '../db/repositories/exercises';
import * as logs from '../db/repositories/logs';
import * as plans from '../db/repositories/plans';
import type { Exercise, Joint, KnownWeight, LastWorkout, LoggedSet, NewPlan, Plan, Targets } from '../db/types';
import { localDate, weekOf } from '../lib/format';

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

  init: () => Promise<void>;
  refreshDate: () => Promise<void>;
  selectDay: (dayIndex: number) => Promise<void>;
  saveSet: (input: SetInput) => Promise<void>;
  deleteSet: (id: number) => Promise<void>;
  setPain: (exerciseId: string, joint: Joint | null) => Promise<void>;
  savePlanExercise: (id: number, exerciseId: string, targets: Targets) => Promise<void>;
  addPlanExercise: (dayIndex: number, exerciseId: string, targets: Targets) => Promise<void>;
  removePlanExercise: (id: number) => Promise<void>;
  /** Bekannte Gewichte für einen neuen Plan: im jetzigen Plan später gesetzt, sonst zuletzt trainiert. */
  knownWeights: () => Promise<Record<string, KnownWeight>>;
  adoptPlan: (plan: NewPlan) => Promise<void>;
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
    for (const { exercise } of plan.days.find((d) => d.dayIndex === dayIndex)?.exercises ?? []) {
      previous[exercise.id] = await logs.getPreviousSets(db, exercise.id, today);
    }
    const pain: Record<string, Joint | null> = {};
    for (const s of sets) pain[s.exerciseId] = s.painFlag;
    const trainedDates = await loadTrainedDates(today);
    const lastWorkout = await logs.getLastWorkout(db, plan.id, today);
    return { plan, today, dayIndex, sets, previous, pain, trainedDates, lastWorkout };
  }

  async function reloadSets() {
    const { plan, today, dayIndex } = get();
    if (!plan) return;
    const sets = await logs.getSets(await getDb(), today, plan.id, dayIndex);
    const trainedDates = await loadTrainedDates(today);
    // Wurde inzwischen ein anderer Tag geladen, gehören diese Sätze nicht mehr dazu.
    if (get().today === today && get().dayIndex === dayIndex) set({ sets, trainedDates });
  }

  async function reloadPlan() {
    const plan = await plans.getActivePlan(await getDb());
    if (!plan) return;
    const loaded = await loadDay(plan, get().today, get().dayIndex);
    set({ ...loaded, pain: { ...get().pain, ...loaded.pain } });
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

    init: async () => {
      set({ status: 'loading', error: null });
      try {
        const db = await getDb();
        const plan = await plans.getActivePlan(db);
        if (!plan) throw new Error('Kein Trainingsplan gefunden.');
        const today = localDate(new Date());
        const day = await loadDay(plan, today, await logs.getSuggestedDay(db, plan, today));
        set({ ...day, exercises: await getExercises(db), status: 'ready' });
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    },

    refreshDate: async () => {
      const { plan, today } = get();
      const now = localDate(new Date());
      if (!plan || now === today) return;
      set(await loadDay(plan, now, await logs.getSuggestedDay(await getDb(), plan, now)));
    },

    selectDay: async (dayIndex) => {
      const { plan, today } = get();
      if (plan) set(await loadDay(plan, today, dayIndex));
    },

    saveSet: async (input) => {
      const { plan, today, dayIndex, pain } = get();
      if (!plan) return;
      await logs.saveSet(await getDb(), {
        ...input, date: today, planId: plan.id, dayIndex, painFlag: pain[input.exerciseId] ?? null,
      });
      await reloadSets();
    },

    deleteSet: async (id) => {
      await logs.deleteSet(await getDb(), id);
      await reloadSets();
    },

    setPain: async (exerciseId, joint) => {
      const { plan, today, dayIndex, pain } = get();
      if (!plan) return;
      set({ pain: { ...pain, [exerciseId]: joint } });
      await logs.setPainFlag(await getDb(), today, plan.id, dayIndex, exerciseId, joint);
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
    },
  };
});
