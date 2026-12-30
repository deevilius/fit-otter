import { useMemo } from 'react';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { getDb } from '../db/client';
import * as cardioLogs from '../db/repositories/cardio';
import * as dayChanges from '../db/repositories/dayChanges';
import { getExercises } from '../db/repositories/exercises';
import * as learned from '../db/repositories/learned';
import * as logs from '../db/repositories/logs';
import * as movements from '../db/repositories/movement';
import * as plans from '../db/repositories/plans';
import * as profiles from '../db/repositories/profile';
import { getWorkouts } from '../db/repositories/progress';
import * as settings from '../db/repositories/settings';
import * as suggestions from '../db/repositories/suggestions';
import type { Activity, BodyWeight, Cardio, CardioLog, DayChange, DaySetup, Db, Eased, Exercise, Joint, KnownWeight, LastWorkout, LoggedSet, Movement, MuscleGroup, NewPlan, PastWorkout, Plan, PlanDay, PlanExercise, Profile, Suggestion, Targets, Why } from '../db/types';
import { applyDayChanges } from '../lib/dayRules';
import { arrangeDay, chooseExercise, placeToday, setupOf, sharedOf, type DayInput } from '../lib/daySetup';
import { daysBefore, localDate, weekOf } from '../lib/format';
import { introEdits, reached, type AfterIntro } from '../lib/ladders';
import type { TodayState } from '../lib/modules';
import { changeWhy } from '../lib/onboarding';
import { dailyNeeds, MOVEMENT_WEEKS } from '../lib/nutrition';
import { equipDay, equipItems, ownDumbbells, toggledKg, withDumbbells } from '../lib/dumbbells';
import { NO_WISHES, proposePlan, type Interview, type Proposal } from '../lib/planRules';
import { planReminders } from '../lib/reminders';
import type { Shared } from '../lib/shareCode';
import { planSuggestions } from '../lib/suggestions';
import { adaptDay, adaptPlan, adoptedChanges, dayFor, finalDay, type OwnDay } from '../lib/together';
import { BadAnswer, newerUpdate, parseUpdate, shouldCheck, type AppUpdate } from '../lib/update';
import { restSuggested, suggestDay } from '../lib/week';
import { EFFORT, keptView, nextOpenSet, REST_SECONDS, restoredView, viewFor, withLogged, type Effort, type SetRef, type WorkoutView } from '../lib/workout';
import { askPermission, canRemind, isAllowed, replaceReminders } from '../reminders/notifier';
import { cleanUp, fetchLatest, installedCode } from '../update/updater';

export interface SetInput {
  exerciseId: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  rir: number | null;
  /** Die Übung war heute bewusst leichter. */
  eased?: Eased;
}

/** Ein gescannter Code, wie er für diese Person aussieht. */
export type Scanned = { kind: 'day'; dayIndex: number; day: OwnDay; changes: DayChange[] } | { kind: 'plan'; days: OwnDay[]; plan: NewPlan };

interface AppState {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  onboarded: boolean;
  /** Onboarding für diesmal geschlossen. Das geht nur mit einem Plan. */
  postponed: boolean;
  today: string;
  dayIndex: number;
  /** Trainingstag, der heute dran ist. `dayIndex` kann ein anderer sein, wenn die Person ihn gewählt hat. */
  suggestedDay: number;
  /** Trainingstag, der morgen dran wäre. */
  nextDay: number;
  plan: Plan | null;
  exercises: Exercise[];
  sets: LoggedSet[];
  previous: Record<string, LoggedSet[]>;
  /** Sätze vom letzten Mal, egal an welchem Trainingstag. Für den Rückblick. */
  latest: Record<string, LoggedSet[]>;
  /** Tage dieser Woche mit Training oder Bewegung. */
  trainedDates: string[];
  /** Tag des letzten Krafttrainings vor heute. */
  lastStrength: string | null;
  /** Eingetragene Bewegung der letzten vier Wochen, älteste zuerst. */
  movement: Movement[];
  /** Tage mit Krafttraining in den letzten vier Wochen. */
  strengthDays: number;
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
  /** Ans Wochenziel erinnern. Null, solange niemand gefragt wurde. */
  remind: boolean | null;
  /** Das Handy erlaubt Benachrichtigungen. Null, solange das nicht bekannt ist. */
  remindAllowed: boolean | null;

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
  toggleWhy: (why: Why) => Promise<void>;
  /** Kreuzt ein Hantelgewicht für zu Hause an oder ab. */
  toggleDumbbell: (kg: number) => Promise<void>;
  deleteBodyWeight: (date: string) => Promise<void>;
  /** Trägt das Gewicht für heute ein. */
  saveBodyWeight: (kg: number) => Promise<void>;
  setRestSeconds: (seconds: number) => Promise<void>;
  /** Schaltet Erinnerungen ein oder aus und fragt dafür um Erlaubnis. */
  setRemind: (on: boolean) => Promise<void>;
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
  /** Plan aus den Antworten im Onboarding, mit bekannten Gewichten und erreichten Stufen. */
  proposePlan: (interview: Interview, focus: MuscleGroup[], dumbbellKg: number[]) => Promise<Proposal>;
  /** Übernimmt den Plan und schließt das Onboarding ab. `answers` sind Antworten fürs Profil. */
  adoptPlan: (plan: NewPlan, answers: Partial<Profile>) => Promise<void>;
  /** Fragt erst beim nächsten Start wieder. */
  postponeOnboarding: () => void;
  startCardio: () => Promise<void>;
  pauseCardio: () => Promise<void>;
  finishCardio: (seconds: number, distanceKm: number | null) => Promise<void>;
  discardCardio: () => Promise<void>;
  setWeekGoal: (days: number) => Promise<void>;
  /** Trägt für heute Bewegung neben dem Plan ein. */
  addActivity: (activity: Activity, minutes: number) => Promise<void>;
  deleteActivity: (id: number) => Promise<void>;
  setCardioMinutes: (dayIndex: number, minutes: number) => Promise<void>;
  decideSuggestion: (id: number, accept: boolean) => Promise<void>;
  adjustDay: (changes: DayChange[]) => Promise<void>;
  /** Ändert die Einstellung für heute (Ort, kürzer, leichter, Beschwerden, Mini) und rechnet das Training neu aus. */
  arrangeToday: (change: (setup: DaySetup) => Partial<DaySetup>) => Promise<void>;
  /** Tauscht eine Übung nur heute gegen eine selbst ausgesuchte. */
  chooseToday: (itemId: number, toExerciseId: string) => Promise<void>;
  resetDay: () => Promise<void>;
  /** An diesem Tag wurde zuletzt ein Code gezeigt oder übernommen. */
  togetherOn: string | null;
  markTogether: () => void;
  /** Passt einen gescannten Code an: eigene Gewichte, eigene Stufen, Ersatz bei Beschwerden. Gespeichert wird noch nichts. */
  readScan: (shared: Shared) => Promise<Scanned>;
  /** Übernimmt ein gescanntes Training für heute. */
  adoptDay: (dayIndex: number, changes: DayChange[]) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => {
  async function loadWeek(plan: Plan | null, today: string) {
    const db = await getDb();
    const week = weekOf(today);
    const from = daysBefore(today, MOVEMENT_WEEKS * 7 - 1);
    const tomorrow = daysBefore(today, -1);
    return {
      nextDay: plan ? suggestDay(plan, tomorrow, await logs.getLastStarted(db, plan.id, tomorrow)) : 0,
      trainedDates: await logs.getTrainedDates(db, week[0], week[6]), lastTrained: await logs.getLastTrained(db), lastStrength: await logs.getLastStrength(db, today),
      movement: await movements.getMovement(db, from, today), strengthDays: await logs.countStrengthDays(db, from, today),
    };
  }

  async function loadDay(plan: Plan, today: string, dayIndex: number) {
    const db = await getDb();
    const sets = await logs.getSets(db, today, plan.id, dayIndex);
    const previous: Record<string, LoggedSet[]> = {};
    const latest: Record<string, LoggedSet[]> = {};
    const changes = await dayChanges.getDayChanges(db, today, plan.id, dayIndex);
    const day = plan.days.find((d) => d.dayIndex === dayIndex);
    const items = day ? applyDayChanges(day, changes, await getExercises(db)).exercises : [];
    for (const id of new Set([...items.map((i) => i.exercise.id), ...sets.map((l) => l.exerciseId)])) {
      previous[id] = await logs.getPreviousSets(db, id, today, plan.id, dayIndex);
      latest[id] = await logs.getLatestSets(db, id, today);
    }
    const pain: Record<string, Joint | null> = {};
    for (const s of sets) pain[s.exerciseId] = s.painFlag;
    const cardio = await cardioLogs.getCardio(db, today, plan.id, dayIndex);
    const lastWorkout = await logs.getLastWorkout(db, plan.id, today);
    return { plan, today, dayIndex, changes, sets, previous, latest, pain, cardio, ...await loadWeek(plan, today), lastWorkout };
  }

  /** Lädt das Training, das heute dran ist. */
  async function loadToday(plan: Plan, today: string) {
    const db = await getDb();
    const last = await logs.getLastStarted(db, plan.id, today);
    // Ein übernommenes Training wartet auch nach einem Neustart, außer eine Uhr läuft oder heute ist ein anderes Krafttraining begonnen.
    const lifted = last?.date === today && !plan.days.find((d) => d.dayIndex === last.dayIndex)?.cardio;
    const shared = last?.open || lifted ? null : await dayChanges.getSharedDay(db, today, plan.id);
    const suggestedDay = shared ?? suggestDay(plan, today, last);
    return { ...await loadDay(plan, today, suggestedDay), suggestedDay };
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
      const profile = await profiles.getProfile(db);
      const open = planSuggestions(
        plan, await getExercises(db), await logs.getPlanLogs(db, plan.id), await suggestions.getDecided(db, plan.id), lastKg, get().today,
        profile.joints ?? [], ownDumbbells(profile));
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

  /** Die Erlaubnis kann sich in den Einstellungen des Handys geändert haben. */
  async function checkReminders() {
    if (!canRemind || !get().remind) return;
    await isAllowed().then((remindAllowed) => set({ remindAllowed })).catch((e) => console.warn('Die Erlaubnis für Erinnerungen ist unbekannt.', e));
  }

  /** Zählt die Tipps auf Erinnerungen. Die Frage nach Erlaubnis dauert, danach gilt nur der letzte. */
  let remindTaps = 0;

  async function reloadSets() {
    const { plan, today, dayIndex } = get();
    if (!plan) return;
    const sets = await logs.getSets(await getDb(), today, plan.id, dayIndex);
    const week = await loadWeek(plan, today);
    // Wurde inzwischen ein anderer Tag geladen, gehören diese Sätze nicht mehr dazu.
    if (get().today === today && get().dayIndex === dayIndex) set({ sets, ...week });
    void evaluate();
  }

  /** Zuletzt benutzte Gewichte, im Plan später gesetzte gehen vor. */
  function weightsFrom(plan: Plan | null, last: Record<string, { kg: number; date: string }>) {
    const known: Record<string, KnownWeight> = {};
    for (const [id, { kg }] of Object.entries(last)) known[id] = { kg, setOn: null };
    for (const e of (plan?.days ?? []).flatMap((d) => d.exercises)) {
      const { weightSetOn, targetWeightKg: kg, exercise: { id } } = e;
      if (weightSetOn && kg > 0 && weightSetOn >= (last[id]?.date ?? '')) known[id] = { kg, setOn: weightSetOn };
    }
    return known;
  }

  async function reloadDay() {
    const plan = await plans.getActivePlan(await getDb());
    if (!plan) return;
    const { today, dayIndex } = get();
    const loaded = await loadDay(plan, today, dayIndex);
    // Wurde inzwischen ein anderer Tag geladen, gilt der.
    if (get().today === today && get().dayIndex === dayIndex) set({ ...loaded, pain: { ...get().pain, ...loaded.pain } });
  }

  /** Alles, woraus sich das Training eines Tages berechnet. */
  async function dayInput(db: Db, plan: Plan, dayIndex: number, changes: DayChange[]): Promise<DayInput | null> {
    const { today, exercises, profile, pain } = get();
    const planned = plan.days.find((d) => d.dayIndex === dayIndex);
    if (!planned) return null;
    return {
      plan, planned, changes, exercises, dumbbells: ownDumbbells(profile), sets: await logs.getSets(db, today, plan.id, dayIndex),
      kg: Object.fromEntries(Object.entries(weightsFrom(plan, await logs.getLastWeights(db))).map(([id, { kg }]) => [id, kg])), trained: reached(await logs.getTrained(db), plan),
      experience: profile.experience ?? 'beginner', joints: [...profile.joints ?? [], ...Object.values(pain).flatMap((j) => j ?? [])],
    };
  }

  /** Rechnet die Anpassungen eines Tages neu aus, nachdem sich die Einstellung um `patch` geändert hat. */
  async function arranged(db: Db, plan: Plan, dayIndex: number, changes: DayChange[], patch: Partial<DaySetup>): Promise<DayChange[]> {
    const input = await dayInput(db, plan, dayIndex, changes);
    return input ? arrangeDay(input, { ...setupOf(changes), ...patch }) : changes;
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
    onboarded: false,
    postponed: false,
    today: localDate(new Date()),
    dayIndex: 0,
    suggestedDay: 0,
    nextDay: 0,
    plan: null,
    exercises: [],
    sets: [],
    previous: {},
    latest: {},
    trainedDates: [],
    lastStrength: null,
    movement: [],
    strengthDays: 0,
    cardio: null,
    lastWorkout: null,
    lastTrained: null,
    pain: {},
    changes: [],
    togetherOn: null,
    workoutView: null,
    profile: profiles.EMPTY_PROFILE,
    bodyWeights: [],
    restSeconds: REST_SECONDS,
    remind: null,
    remindAllowed: null,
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
    }).then(() => { void evaluate(); }),

    toggleWhy: (why) => enqueue(async () => {
      const db = await getDb();
      await profiles.updateProfile(db, changeWhy(await profiles.getProfile(db), why));
      set({ profile: await profiles.getProfile(db) });
    }),

    toggleDumbbell: (kg) => enqueue(async () => {
      const db = await getDb();
      await profiles.updateProfile(db, { dumbbellKg: toggledKg((await profiles.getProfile(db)).dumbbellKg ?? [], kg) });
      set({ profile: await profiles.getProfile(db) });
    }).then(() => { void evaluate(); }),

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

    setRemind: async (on) => {
      const tap = ++remindTaps;
      const remindAllowed = on ? await askPermission() : null;
      if (tap !== remindTaps) return;
      await enqueue(async () => settings.setRemind(await getDb(), on));
      set({ remind: on, remindAllowed });
    },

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

    changeWorkoutView: (key, patch) => {
      const before = get().workoutView;
      const view = { ...viewFor(before, key), ...patch };
      set({ workoutView: view });
      // Beendet Android die App in der Pause, geht es danach hier weiter.
      const kept = keptView(view);
      if (before && keptView(before) === kept) return;
      void enqueue(async () => settings.saveWorkoutView(await getDb(), kept)).catch((e) => console.warn('Der Stand des Trainings konnte nicht gespeichert werden.', e));
    },

    startRest: (key, after) => get().changeWorkoutView(key, { rest: { endsAt: Date.now() + get().restSeconds * 1000, after } }),

    init: async () => {
      set({ status: 'loading', error: null });
      try {
        const db = await getDb();
        const plan = await plans.getActivePlan(db);
        const today = localDate(new Date());
        const day = plan ? await loadToday(plan, today) : { today };
        const person = { profile: await profiles.getProfile(db), bodyWeights: await profiles.getBodyWeights(db), restSeconds: await settings.getRestSeconds(db) };
        const update = await loadUpdate(db);
        const remind = await settings.getRemind(db);
        const workoutView = get().workoutView ?? restoredView(await settings.getWorkoutView(db), 'sets' in day ? day.sets : [], Date.now());
        const onboarded = plan !== null && await settings.getOnboarded(db);
        set({ ...day, onboarded, ...person, ...update, remind, workoutView, exercises: await getExercises(db), learned: await learned.getLearned(db), status: 'ready' });
        void evaluate();
        void checkReminders();
        cleanUp(update.update);
        void autoCheck();
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    },

    refreshDate: async () => {
      if (get().status === 'ready') {
        void autoCheck();
        void checkReminders();
      }
      const { plan, today } = get();
      const now = localDate(new Date());
      if (now === today) return;
      if (!plan) return set({ today: now });
      set(await loadToday(plan, now));
      void evaluate();
    },

    selectDay: async (dayIndex) => {
      const { plan, today } = get();
      if (plan) set(await loadDay(plan, today, dayIndex));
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
      return weightsFrom(get().plan, await logs.getLastWeights(await getDb()));
    },

    proposePlan: async (interview, focus, dumbbellKg) => {
      const last = await logs.getLastWeights(await getDb());
      const exercises = withDumbbells(get().exercises, interview.place, dumbbellKg);
      return proposePlan(exercises, interview, { ...NO_WISHES, focus }, weightsFrom(get().plan, last), reached(await logs.getTrained(await getDb()), get().plan));
    },

    adoptPlan: async (newPlan, answers) => {
      const db = await getDb();
      await enqueue(async () => {
        await plans.createPlan(db, `plan_${Date.now()}`, newPlan, get().today);
        await cardioLogs.finishOpenCardio(db, get().today, Date.now());
      });
      const plan = await plans.getActivePlan(db);
      if (plan) set({ ...await loadToday(plan, get().today), workoutView: null });
      // Der Plan steht schon. Ein Fehler hier soll ihn nicht als gescheitert melden.
      await get().saveProfile(answers).catch((e) => console.warn('Das Profil konnte nicht gespeichert werden.', e));
      await enqueue(() => settings.setOnboarded(db)).catch((e) => console.warn('Das Onboarding konnte nicht abgeschlossen werden.', e));
      set({ onboarded: true });
      void evaluate();
    },

    postponeOnboarding: () => { if (get().plan) set({ postponed: true }); },

    startCardio: () => changeCardio((db, date, planId, day) => cardioLogs.startCardio(db, date, planId, day.dayIndex, day.cardio.activity, Date.now())),
    pauseCardio: () => changeCardio((db, date, planId, day) => cardioLogs.pauseCardio(db, date, planId, day.dayIndex, Date.now())),
    finishCardio: (seconds, distanceKm) => changeCardio((db, date, planId, day) =>
      cardioLogs.finishCardio(db, date, planId, day.dayIndex, day.cardio.activity, seconds, distanceKm)),
    discardCardio: () => changeCardio((db, date, planId, day) => cardioLogs.deleteCardio(db, date, planId, day.dayIndex)),

    setWeekGoal: async (days) => {
      const { plan } = get();
      if (!plan) return;
      await enqueue(async () => plans.setWeekGoal(await getDb(), plan.id, days));
      await reloadDay();
    },

    addActivity: async (activity, minutes) => {
      await enqueue(async () => movements.addActivity(await getDb(), get().today, activity, minutes));
      set(await loadWeek(get().plan, get().today));
    },

    deleteActivity: async (id) => {
      await enqueue(async () => movements.deleteActivity(await getDb(), id));
      set(await loadWeek(get().plan, get().today));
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

    arrangeToday: async (change) => {
      const { plan, today, dayIndex } = get();
      if (!plan) return;
      await enqueue(async () => {
        const db = await getDb();
        // Frisch gelesen, damit zwei schnelle Tipps nacheinander gelten.
        const changes = await dayChanges.getDayChanges(db, today, plan.id, dayIndex);
        await dayChanges.replaceDayChanges(db, today, plan.id, dayIndex, await arranged(db, plan, dayIndex, changes, change(setupOf(changes))));
      });
      await reloadDay();
    },

    chooseToday: async (itemId, toExerciseId) => {
      const { plan, today, dayIndex } = get();
      if (!plan) return;
      await enqueue(async () => {
        const db = await getDb();
        const input = await dayInput(db, plan, dayIndex, await dayChanges.getDayChanges(db, today, plan.id, dayIndex));
        if (input) await dayChanges.replaceDayChanges(db, today, plan.id, dayIndex, chooseExercise(input, itemId, toExerciseId));
      });
      await reloadDay();
    },

    resetDay: async () => {
      const { plan, today, dayIndex, sets, changes } = get();
      if (!plan) return;
      await enqueue(async () => dayChanges.clearDayChanges(await getDb(), today, plan.id, dayIndex));
      // Das gescannte Training kann einen anderen Tag gewählt haben. Ohne begonnenen Satz ist wieder der eigene dran.
      if (sharedOf(changes) && sets.length === 0) set(await loadToday(plan, today));
      else await reloadDay();
    },

    markTogether: () => set({ togetherOn: get().today }),

    readScan: async (shared) => {
      const { plan, today, dayIndex, sets, changes: current, exercises, profile, pain } = get();
      if (!plan) throw new Error('Ohne Plan lässt sich kein Code übernehmen.');
      const db = await getDb();
      const joints = profile.joints ?? [];
      const person = {
        plan, exercises, joints, known: weightsFrom(plan, await logs.getLastWeights(db)), trained: reached(await logs.getTrained(db), plan),
        experience: profile.experience ?? 'beginner' as const,
      };
      // Die Vorschau nennt die Gewichte, die danach im Training stehen.
      const equipped = (d: OwnDay): OwnDay => ({ ...d, items: equipItems(d.items, d.place, ownDumbbells(profile)) });
      if (shared.kind === 'plan') {
        const own = adaptPlan(shared, person);
        return { kind: 'plan', ...own, days: own.days.map(equipped) };
      }
      const target = dayFor(plan, shared.day, dayIndex, sets.length > 0);
      const planned = plan.days.find((d) => d.dayIndex === target)!;
      const me = { ...person, joints: [...joints, ...Object.values(pain).flatMap((j) => j ?? [])] };
      // Zählt das Training an einem anderen Tag, gehen die Angaben von der Trainingsseite mit.
      const before = [...await dayChanges.getDayChanges(db, today, plan.id, target), ...(target === dayIndex ? [] : current.filter((c) => c.type === 'spare'))];
      const day = adaptDay(shared.day, me, { planned, changes: before, sets: await logs.getSets(db, today, plan.id, target) });
      const adopted = adoptedChanges(day, before);
      // Wer etwas schont oder es heute ruhiger angehen will, tut das auch gemeinsam. Ort und Dauer kommen aus dem Code.
      const { lighter, joints: spared } = setupOf(current);
      const changes = lighter || spared.length > 0 ? await arranged(db, plan, target, adopted, { lighter, joints: spared }) : adopted;
      return { kind: 'day', dayIndex: target, day: equipped(finalDay(day, planned, changes, me)), changes };
    },

    adoptDay: async (dayIndex, changes) => {
      const { plan, today, dayIndex: before, sets } = get();
      if (!plan) return;
      await enqueue(async () => {
        const db = await getDb();
        await dayChanges.replaceDayChanges(db, today, plan.id, dayIndex, changes);
        // Was am bisherigen Tag eingestellt war, ist mitgegangen. Nach „Zurücksetzen“ soll es nicht wieder auftauchen.
        if (before !== dayIndex && sets.length === 0) await dayChanges.clearDayChanges(db, today, plan.id, before);
      });
      set({ togetherOn: today });
      if (dayIndex === get().dayIndex) await reloadDay();
      else set(await loadDay(plan, today, dayIndex));
      set({ suggestedDay: dayIndex });
    },
  };
});

// Erinnerungen hängen von Ziel, Training und Datum ab. Ändert sich etwas davon, plant die App sie neu. Von selbst wacht sie
// dafür nicht auf, deshalb stehen sie für die nächsten zwei Wochen im Voraus fest.
let planned: string | null = null;
let planning: Promise<unknown> = Promise.resolve();
useAppStore.subscribe(({ status, remind, remindAllowed, plan, today, trainedDates, lastTrained }) => {
  if (!canRemind || status !== 'ready') return;
  // Was schon geplant ist, bleibt stehen, bis die Erlaubnis bekannt ist.
  if (remind && remindAllowed === null) return;
  const on = remind && remindAllowed && plan !== null;
  const basis = on ? { today, goal: plan.targetDaysPerWeek, trainedDates, lastTrained, planCreatedOn: plan.createdOn } : null;
  const key = JSON.stringify(basis);
  if (key === planned) return;
  planned = key;
  // Nacheinander, sonst löscht ein Lauf, was der andere gerade geplant hat.
  planning = planning.then(() => replaceReminders(basis ? planReminders({ ...basis, hour: new Date().getHours() }) : []))
    .catch((e) => {
      console.warn('Die Erinnerungen konnten nicht geplant werden.', e);
      planned = null; // Bei der nächsten Änderung noch einmal versuchen.
    });
});

/**
 * Liest nur die genannten Felder. `useAppStore()` ohne Auswahl zeichnet bei jeder Änderung neu, auch die Bildschirme,
 * die gerade verdeckt sind. Beim Einstellen von Gewicht und Wiederholungen wäre das bei jedem Tipp.
 */
export const useStorePart = <K extends keyof AppState>(...keys: K[]) =>
  useAppStore(useShallow((st) => Object.fromEntries(keys.map((key) => [key, st[key]])) as Pick<AppState, K>));

/** Der gewählte Trainingstag, wie er heute gilt: mit Anpassungen und allen schon gemachten Sätzen. */
export function useToday() {
  const { plan, dayIndex, changes, sets, exercises } = useStorePart('plan', 'dayIndex', 'changes', 'sets', 'exercises');
  const dumbbells = useAppStore((st) => ownDumbbells(st.profile));
  return useMemo(() => {
    const planned = plan?.days.find((d) => d.dayIndex === dayIndex);
    if (!plan || !planned) return null;
    const day = applyDayChanges(planned, changes, exercises);
    return equipDay({ ...day, exercises: withLogged(day.exercises, sets, exercises) }, placeToday(plan, dayIndex, changes), dumbbells);
  }, [plan, dayIndex, changes, sets, exercises, dumbbells]);
}

/** Wie weit das heutige Training ist. */
export function useTodayState(): (TodayState & { empty: boolean }) | null {
  const { sets, cardio, today, lastStrength, trainedDates } = useStorePart('sets', 'cardio', 'today', 'lastStrength', 'trainedDates');
  const day = useToday();
  if (!day) return null;
  const begun = sets.length > 0 || cardio !== null;
  return {
    day, begun, empty: !day.cardio && day.exercises.length === 0, resting: !begun && restSuggested(today, lastStrength, trainedDates),
    finished: day.cardio ? !!cardio?.finished : day.exercises.length > 0 && !nextOpenSet(day.exercises, sets, {}),
  };
}

/** Richtwerte für die Ernährung aus Profil, aktivem Plan und eingetragener Bewegung. */
export function useNeeds() {
  const { profile, bodyWeights, plan, movement, strengthDays, today } = useStorePart('profile', 'bodyWeights', 'plan', 'movement', 'strengthDays', 'today');
  return useMemo(() => plan && dailyNeeds(profile, bodyWeights.at(-1)?.kg ?? null, plan, { movement, strengthDays }, today), [profile, bodyWeights, plan, movement, strengthDays, today]);
}
