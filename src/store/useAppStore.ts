import { useMemo } from 'react';
import { create } from 'zustand';
import { getDb } from '../db/client';
import * as cardioLogs from '../db/repositories/cardio';
import * as dayChanges from '../db/repositories/dayChanges';
import { getExercises } from '../db/repositories/exercises';
import * as learned from '../db/repositories/learned';
import * as logs from '../db/repositories/logs';
import * as plans from '../db/repositories/plans';
import * as profiles from '../db/repositories/profile';
import { getWorkouts } from '../db/repositories/progress';
import * as settings from '../db/repositories/settings';
import * as suggestions from '../db/repositories/suggestions';
import type { BodyWeight, Cardio, CardioLog, DayChange, Db, Exercise, Joint, KnownWeight, LastWorkout, LoggedSet, NewPlan, PastWorkout, Plan, PlanDay, PlanExercise, Profile, Suggestion, Targets } from '../db/types';
import { applyDayChanges } from '../lib/dayRules';
import { localDate, weekOf } from '../lib/format';
import { introEdits, type AfterIntro } from '../lib/ladders';
import type { TodayState } from '../lib/modules';
import { dailyNeeds } from '../lib/nutrition';
import { planSuggestions } from '../lib/suggestions';
import { BadAnswer, newerUpdate, parseUpdate, shouldCheck, type AppUpdate } from '../lib/update';
import { suggestDay } from '../lib/week';
import { EFFORT, nextOpenSet, REST_SECONDS, viewFor, withLogged, type Effort, type SetRef, type WorkoutView } from '../lib/workout';
import { cleanUp, fetchLatest, installedCode } from '../update/updater';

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
  /** Heute ist Ruhetag und nichts anderes gewählt. `dayIndex` ist dann das nächste Training. */
  resting: boolean;
  plan: Plan | null;
  exercises: Exercise[];
  sets: LoggedSet[];
  previous: Record<string, LoggedSet[]>;
  /** Tage dieser Woche mit Training. */
  trainedDates: string[];
  /** Trainingstage des Plans, die diese Woche schon gemacht wurden. */
  doneDays: number[];
  /** Heutiges Ausdauertraining des gewählten Tages. */
  cardio: CardioLog | null;
  lastWorkout: LastWorkout | null;
  /** Tag des letzten Trainings aus allen Plänen, auch heute. */
  lastTrained: string | null;
  /** Schmerzangabe je Übung, auch bevor der erste Satz gespeichert ist. */
  pain: Record<string, Joint | null>;

  /** Anpassungen, die nur heute für den gewählten Trainingstag gelten. */
  changes: DayChange[];
  /** Ansicht des laufenden Trainings, nur im Speicher. */
  workoutView: WorkoutView | null;
  /** Übungen, die schon kennengelernt sind. */
  learned: string[];
  /** Offene Vorschläge für den Plan. */
  suggestions: Suggestion[];

  profile: Profile;
  /** Alle Gewichte, älteste zuerst. */
  bodyWeights: BodyWeight[];
  restSeconds: number;

  /** Neuere Version der App, falls eine gefunden wurde. */
  update: AppUpdate | null;
  /** Einmal am Tag von selbst nach Updates suchen. */
  updateCheck: boolean;
  /** Mit „Später“ ausgeblendeter versionCode. */
  updateDismissed: number | null;

  /** Alle Trainings und Sätze für den Fortschritt. */
  loadProgress: () => Promise<{ workouts: PastWorkout[]; logs: LoggedSet[] }>;
  saveProfile: (patch: Partial<Profile>) => Promise<void>;
  toggleJoint: (joint: Joint) => Promise<void>;
  deleteBodyWeight: (date: string) => Promise<void>;
  /** Trägt das Gewicht für heute ein. */
  saveBodyWeight: (kg: number) => Promise<void>;
  setRestSeconds: (seconds: number) => Promise<void>;
  setUpdateCheck: (check: boolean) => Promise<void>;
  /** Sucht nach einer neuen Version. Null, wenn die App aktuell ist. */
  checkForUpdate: () => Promise<AppUpdate | null>;
  dismissUpdate: () => Promise<void>;
  changeWorkoutView: (key: string, patch: Partial<Omit<WorkoutView, 'key'>>) => void;
  /** Startet die Pause nach dem Satz `after`. */
  startRest: (key: string, after: SetRef) => void;
  init: () => Promise<void>;
  refreshDate: () => Promise<void>;
  selectDay: (dayIndex: number) => Promise<void>;
  /** Zurück zu dem, was heute dran ist. */
  selectToday: () => Promise<void>;
  saveSet: (input: SetInput) => Promise<void>;
  deleteSet: (id: number) => Promise<void>;
  setPain: (exerciseId: string, joint: Joint | null) => Promise<void>;
  /** Anstrengung für alle heutigen Sätze einer Übung. */
  setEffort: (exerciseId: string, effort: Effort) => Promise<void>;
  savePlanExercise: (id: number, exerciseId: string, targets: Targets) => Promise<void>;
  /** Schließt das Kennenlernen ab und stellt Stufe oder Gewicht gleich passend ein. */
  finishIntro: (item: PlanExercise, after: AfterIntro) => Promise<void>;
  addPlanExercise: (dayIndex: number, exerciseId: string, targets: Targets) => Promise<void>;
  removePlanExercise: (id: number) => Promise<void>;
  /** Bekannte Gewichte für einen neuen Plan: im jetzigen Plan später gesetzt, sonst zuletzt trainiert. */
  knownWeights: () => Promise<Record<string, KnownWeight>>;
  /** Übernimmt den Plan. `answers` sind Antworten aus dem Interview fürs Profil. */
  adoptPlan: (plan: NewPlan, answers?: Partial<Profile>) => Promise<void>;
  startCardio: () => Promise<void>;
  pauseCardio: () => Promise<void>;
  finishCardio: (seconds: number, distanceKm: number | null) => Promise<void>;
  discardCardio: () => Promise<void>;
  moveDay: (dayIndex: number, weekday: number) => Promise<void>;
  setCardioMinutes: (dayIndex: number, minutes: number) => Promise<void>;
  decideSuggestion: (id: number, accept: boolean) => Promise<void>;
  adjustDay: (changes: DayChange[]) => Promise<void>;
  resetDay: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => {
  async function loadWeek(plan: Plan, today: string) {
    const db = await getDb();
    const week = weekOf(today);
    return { trainedDates: await logs.getTrainedDates(db, week[0], week[6]), doneDays: await logs.getDoneDays(db, plan.id, week[0], week[6]), lastTrained: await logs.getLastTrained(db) };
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
    const cardio = await cardioLogs.getCardio(db, today, plan.id, dayIndex);
    const lastWorkout = await logs.getLastWorkout(db, plan.id, today);
    return { plan, today, dayIndex, changes, sets, previous, pain, cardio, ...await loadWeek(plan, today), lastWorkout };
  }

  /** Lädt das Training, das heute dran ist. */
  async function loadToday(plan: Plan, today: string) {
    const { dayIndex, resting } = suggestDay(plan, today, await logs.getLastStarted(await getDb(), plan.id, today));
    return { ...await loadDay(plan, today, dayIndex), resting };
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

  /** Lädt die Einstellungen zu Updates. Nach der Installation ist das gefundene Update nicht mehr neuer und fällt weg. */
  async function loadUpdate(db: Db) {
    const { check, found, dismissed } = await settings.getUpdateSettings(db);
    const update = found !== null && installedCode !== null ? newerUpdate(parseUpdate(found), installedCode) : null;
    return { update, updateCheck: check, updateDismissed: dismissed };
  }

  let searching = false;

  /** Sucht höchstens einmal am Tag von selbst. Ohne Netz bleibt es still, der nächste Start versucht es wieder. */
  async function autoCheck() {
    if (installedCode === null || searching) return;
    searching = true;
    try {
      const { check, checkedOn } = await settings.getUpdateSettings(await getDb());
      if (shouldCheck(check, checkedOn, localDate(new Date()))) await get().checkForUpdate();
    } catch (e) {
      // Beim Trainieren soll eine misslungene Suche nicht stören.
      if (e instanceof BadAnswer) {
        await enqueue(async () => settings.markUpdateSearch(await getDb(), localDate(new Date()))).catch(() => {});
      }
    } finally {
      searching = false;
    }
  }

  async function reloadSets() {
    const { plan, today, dayIndex } = get();
    if (!plan) return;
    const sets = await logs.getSets(await getDb(), today, plan.id, dayIndex);
    const week = await loadWeek(plan, today);
    // Wurde inzwischen ein anderer Tag geladen, gehören diese Sätze nicht mehr dazu.
    if (get().today === today && get().dayIndex === dayIndex) set({ sets, ...week });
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

  /** Schreibt am Ausdauertraining und lädt es neu. Es gehört zu dem Tag, an dem die Uhr gestartet wurde. */
  async function changeCardio(write: (db: Db, date: string, planId: string, day: PlanDay & { cardio: Cardio }) => Promise<void>) {
    const { plan, today, dayIndex, cardio: log } = get();
    const day = plan?.days.find((d) => d.dayIndex === dayIndex);
    if (!plan || !day?.cardio) return;
    const { cardio } = day;
    const date = log?.date ?? today;
    await enqueue(async () => write(await getDb(), date, plan.id, { ...day, cardio }));
    await reloadDay();
    // Ist das Training von gestern erledigt, geht es mit dem von heute weiter.
    if (date !== today && !get().cardio) set(await loadToday(plan, today));
  }

  return {
    status: 'loading',
    error: null,
    today: localDate(new Date()),
    dayIndex: 0,
    resting: false,
    plan: null,
    exercises: [],
    sets: [],
    previous: {},
    trainedDates: [],
    doneDays: [],
    cardio: null,
    lastWorkout: null,
    lastTrained: null,
    pain: {},
    changes: [],
    workoutView: null,
    profile: profiles.EMPTY_PROFILE,
    bodyWeights: [],
    restSeconds: REST_SECONDS,
    update: null,
    updateCheck: true,
    updateDismissed: null,
    suggestions: [],
    learned: [],

    loadProgress: async () => {
      const db = await getDb();
      return { workouts: await getWorkouts(db), logs: await logs.getAllLogs(db) };
    },

    saveProfile: (patch) => enqueue(async () => {
      const db = await getDb();
      await profiles.updateProfile(db, patch);
      set({ profile: await profiles.getProfile(db) });
    }),

    // Rechnet mit dem gespeicherten Stand, sonst verliert schnelles Tippen eine Angabe.
    toggleJoint: (joint) => enqueue(async () => {
      const db = await getDb();
      const joints = (await profiles.getProfile(db)).joints ?? [];
      await profiles.updateProfile(db, { joints: joints.includes(joint) ? joints.filter((j) => j !== joint) : [...joints, joint] });
      set({ profile: await profiles.getProfile(db) });
    }),

    deleteBodyWeight: (date) => enqueue(async () => {
      const db = await getDb();
      await profiles.deleteBodyWeight(db, date);
      set({ bodyWeights: await profiles.getBodyWeights(db) });
    }),

    saveBodyWeight: (kg) => enqueue(async () => {
      const db = await getDb();
      await profiles.saveBodyWeight(db, localDate(new Date()), kg);
      set({ bodyWeights: await profiles.getBodyWeights(db) });
    }),

    setRestSeconds: (seconds) => enqueue(async () => {
      await settings.setRestSeconds(await getDb(), seconds);
      set({ restSeconds: seconds });
    }),

    setUpdateCheck: (check) => enqueue(async () => {
      await settings.setUpdateCheck(await getDb(), check);
      set({ updateCheck: check });
    }),

    checkForUpdate: async () => {
      if (installedCode === null) return null;
      const update = newerUpdate(await fetchLatest(), installedCode);
      await enqueue(async () => {
        await settings.saveUpdateSearch(await getDb(), localDate(new Date()), update && JSON.stringify(update));
        set({ update });
      });
      return update;
    },

    dismissUpdate: () => enqueue(async () => {
      const { update } = get();
      if (!update) return;
      await settings.dismissUpdate(await getDb(), update.versionCode);
      set({ updateDismissed: update.versionCode });
    }),

    changeWorkoutView: (key, patch) => set({ workoutView: { ...viewFor(get().workoutView, key), ...patch } }),

    startRest: (key, after) => get().changeWorkoutView(key, { rest: { endsAt: Date.now() + get().restSeconds * 1000, after } }),

    init: async () => {
      set({ status: 'loading', error: null });
      try {
        const db = await getDb();
        const plan = await plans.getActivePlan(db);
        if (!plan) throw new Error('Kein Trainingsplan gefunden.');
        const today = localDate(new Date());
        const day = await loadToday(plan, today);
        const person = { profile: await profiles.getProfile(db), bodyWeights: await profiles.getBodyWeights(db), restSeconds: await settings.getRestSeconds(db) };
        const update = await loadUpdate(db);
        set({ ...day, ...person, ...update, exercises: await getExercises(db), learned: await learned.getLearned(db), status: 'ready' });
        void evaluate();
        cleanUp(update.update);
        void autoCheck();
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    },

    refreshDate: async () => {
      if (get().status === 'ready') void autoCheck();
      const { plan, today } = get();
      const now = localDate(new Date());
      if (!plan || now === today) return;
      set(await loadToday(plan, now));
      void evaluate();
    },

    selectDay: async (dayIndex) => {
      const { plan, today } = get();
      if (plan) set({ ...await loadDay(plan, today, dayIndex), resting: false });
    },

    selectToday: async () => {
      const { plan, today } = get();
      if (plan) set(await loadToday(plan, today));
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

    finishIntro: async (item, after) => {
      const { plan, today, dayIndex } = get();
      if (!plan) return;
      const from = item.exercise.id;
      const edits = introEdits(plan, item, after);
      await enqueue(async () => {
        const db = await getDb();
        if (edits.step) await plans.swapInPlan(db, plan.id, from, edits.step.toId, edits.step.targets, today);
        if (edits.targets) await plans.savePlanExercise(db, item.id, from, edits.targets, today);
        if (edits.today.length > 0) await dayChanges.addDayChanges(db, today, plan.id, dayIndex, edits.today);
        await learned.markLearned(db, from, today);
      });
      // Erst den neuen Plan laden: Sonst blitzt der erste Satz der alten Stufe auf.
      if (after?.type === 'step' || after?.type === 'weight') await reloadDay();
      set({ learned: [...get().learned, from] });
      void evaluate();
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

    adoptPlan: async (newPlan, answers = {}) => {
      const db = await getDb();
      await plans.createPlan(db, `plan_${Date.now()}`, newPlan, get().today);
      const plan = await plans.getActivePlan(db);
      if (plan) set(await loadToday(plan, get().today));
      // Der Plan steht schon. Ein Fehler hier soll ihn nicht als gescheitert melden.
      await get().saveProfile(answers).catch((e) => console.warn('Das Profil konnte nicht gespeichert werden.', e));
      await evaluate();
    },

    startCardio: () => changeCardio((db, date, planId, day) => cardioLogs.startCardio(db, date, planId, day.dayIndex, day.cardio.activity, Date.now())),
    pauseCardio: () => changeCardio((db, date, planId, day) => cardioLogs.pauseCardio(db, date, planId, day.dayIndex, Date.now())),
    finishCardio: (seconds, distanceKm) => changeCardio((db, date, planId, day) =>
      cardioLogs.finishCardio(db, date, planId, day.dayIndex, day.cardio.activity, seconds, distanceKm)),
    discardCardio: () => changeCardio((db, date, planId, day) => cardioLogs.deleteCardio(db, date, planId, day.dayIndex)),

    moveDay: async (dayIndex, weekday) => {
      const { plan } = get();
      if (!plan) return;
      await enqueue(async () => plans.moveDay(await getDb(), plan.id, dayIndex, weekday));
      const moved = await plans.getActivePlan(await getDb());
      if (!moved) return;
      const loaded = await loadToday(moved, get().today);
      set({ ...loaded, pain: { ...get().pain, ...loaded.pain } });
    },

    setCardioMinutes: async (dayIndex, minutes) => {
      const { plan } = get();
      if (!plan) return;
      await enqueue(async () => plans.setCardioMinutes(await getDb(), plan.id, dayIndex, minutes));
      await reloadDay();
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

/** Wie weit das heutige Training ist. */
export function useTodayState(): TodayState | null {
  const { plan, dayIndex, sets, cardio, resting } = useAppStore();
  const day = useToday();
  const planned = plan?.days.find((d) => d.dayIndex === dayIndex);
  if (!day || !planned) return null;
  return {
    day, resting, begun: sets.length > 0 || cardio !== null,
    finished: planned.cardio ? !!cardio?.finished : day.exercises.length > 0 && !nextOpenSet(day.exercises, sets, {}),
  };
}

/** Richtwerte für die Ernährung aus Profil und aktivem Plan. */
export function useNeeds() {
  const { profile, bodyWeights, plan, today } = useAppStore();
  return useMemo(() => plan && dailyNeeds(profile, bodyWeights.at(-1)?.kg ?? null, plan, today), [profile, bodyWeights, plan, today]);
}
