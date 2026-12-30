import { GUIDES } from '../content/exercises';
import type { DayChange, Eased, Exercise, Experience, Joint, KnownWeight, LoggedSet, NewPlan, Plan, PlanDay, PlanExercise, SharedDay, SharedItem, Targets } from '../db/types';
import { applyDayChanges, SHARED_ID } from './dayRules';
import { doneBefore, placeToday, setupOf, sharedOf } from './daySetup';
import { currentSteps, ladderOf, movementOf } from './ladders';
import { exercisePool, fitsPlace, NO_WISHES } from './planRules';
import { LOWER_BACK, placeOf, swapTargets } from './suggestions';
import { setsOf } from './workout';
import type { Shared } from './shareCode';

const sharedItem = (i: PlanExercise): SharedItem =>
  ({ exerciseId: i.exercise.id, targetSets: i.targetSets, targetRepsMin: i.targetRepsMin, targetRepsMax: i.targetRepsMax });

/** Der heutige Tag vor allen eigenen Änderungen: aus dem gescannten Code, sonst aus dem Plan. */
const baseOf = (planned: PlanDay, changes: DayChange[], exercises: Exercise[]) =>
  applyDayChanges(planned, changes.filter((c) => c.type === 'shared'), exercises).exercises;

/** Was heute gegenüber dem Plan oder dem gescannten Code getauscht ist: Zeile und die Übung, die dort stand. */
export function swappedToday(planned: PlanDay, changes: DayChange[], exercises: Exercise[]): Map<number, Exercise> {
  const base = baseOf(planned, changes, exercises);
  return new Map(applyDayChanges(planned, changes, exercises).exercises.flatMap((i) => {
    const before = base.find((b) => b.id === i.id)?.exercise;
    return before && before.id !== i.exercise.id ? [[i.id, before] as const] : [];
  }));
}

interface Row { id: number; exerciseId: string; origin: SharedItem }
/** Je Zeile die Übung für diese Person und die, die im Code oder im Plan steht. Auch Zeilen, die für die Person wegfallen. */
const rowsOf = (planned: PlanDay, changes: DayChange[]): Row[] =>
  sharedOf(changes)?.items.map((x, i) => ({ id: SHARED_ID - i, exerciseId: x.exerciseId, origin: x.from }))
  ?? planned.exercises.map((i) => ({ id: i.id, exerciseId: i.exercise.id, origin: sharedItem(i) }));

/** Stellen, die heute im Coach gemeldet wurden. Nach dem Übernehmen gelten sie weiter. */
const reported = (changes: DayChange[]) => [...new Set(changes.flatMap((c) => (c.type === 'spare' ? c.joints : [])))];

/**
 * Das heutige Training zum Weitergeben, samt Tausch, Kürzung und Ort. Was nur diese Person betrifft, bleibt hier: ihre Stufe,
 * ihr leichterer Tag und alles, was sie wegen Beschwerden tauscht oder weglässt. Dann steht im Code die ursprüngliche Übung.
 */
export function shareDay(plan: Plan, planned: PlanDay, changes: DayChange[], exercises: Exercise[]): Extract<Shared, { kind: 'day' }> | null {
  const day = applyDayChanges(planned, changes, exercises);
  if (day.cardio || day.exercises.length === 0) return null;
  if (day.exercises.every((i) => i.eased === 'mini')) return { kind: 'day', day: { name: day.name, place: 'none', items: day.exercises.map(sharedItem) } };
  const place = placeToday(plan, planned.dayIndex, changes);
  const spared = [...reported(changes), ...setupOf(changes).joints];
  const shorter = setupOf(changes).shorter;
  const items = rowsOf(planned, changes).flatMap(({ id, exerciseId, origin }): SharedItem[] => {
    const now = day.exercises.find((i) => i.id === id);
    const exercise = exercises.find((e) => e.id === origin.exerciseId);
    const dropped = sharedOf(changes)?.items.find((x) => x.from === origin)?.targets.targetSets === 0;
    const hurts = exercise?.jointStress.some((j) => spared.includes(j)) ?? false;
    const possible = exercise !== undefined && fitsPlace(exercise, place);
    if (!now) return (dropped || hurts) && possible ? [origin] : [];
    const choice = changes.flatMap((c) => (c.type === 'swap_exercise' && c.chosen && c.itemId === id && c.toExerciseId === now.exercise.id ? [c] : []))[0];
    const targetSets = now.eased === 'lighter' && !shorter ? (choice?.targets ?? origin).targetSets : now.targetSets;
    const ladder = ladderOf(now.exercise.id);
    const own = now.exercise.id === exerciseId || (ladder !== undefined && ladder === ladderOf(origin.exerciseId)) || hurts;
    return [own && possible ? { ...origin, targetSets } : { ...sharedItem(now), targetSets }];
  });
  // Ein Ersatz kann dieselbe Übung sein, die an anderer Stelle ursprünglich stand.
  return { kind: 'day', day: { name: day.name, place, items: items.filter((i, n) => items.findIndex((x) => x.exerciseId === i.exerciseId) === n) } };
}

/** Steht im Code jetzt etwas anderes als vorher? Dann braucht ihn das andere Handy noch einmal. */
export function codeChanged(plan: Plan, planned: PlanDay, changes: DayChange[], exercises: Exercise[]): boolean {
  const before = rowsOf(planned, changes).map((r) => r.origin.exerciseId);
  return shareDay(plan, planned, changes, exercises)?.day.items.some((i) => !before.includes(i.exerciseId)) ?? false;
}

/** Der ganze Plan zum Weitergeben. Ausdauertage aus älteren Plänen und leere Tage fehlen. */
export function sharePlan(plan: Plan): Shared | null {
  const days = plan.days.filter((d) => !d.cardio && d.exercises.length > 0)
    .map((d): SharedDay => ({ name: d.name, place: placeOf(plan, d.dayIndex), items: d.exercises.map(sharedItem) }));
  return days.length > 0 ? { kind: 'plan', name: plan.name, days } : null;
}

export interface Person {
  plan: Plan;
  exercises: Exercise[];
  known: Record<string, KnownWeight>;
  /** Trainierte oder selbst gewählte Übungen, die neuesten am Ende. */
  trained: string[];
  experience: Experience;
  /** Stellen, die geschont werden. */
  joints: Joint[];
}

/** Eine Übung aus dem Code, wie sie für diese Person aussieht. */
export interface OwnItem extends Targets {
  exercise: Exercise;
  weightSetOn: string | null;
  eased?: Eased;
  /** Stammt das Gewicht aus einem Training oder dem eigenen Plan? Sonst ist es ein leichter Startwert. */
  known: boolean;
  /** Wie sie im Code stand. */
  from: SharedItem;
  /** Warum es eine andere Übung ist. */
  instead: { id: string; name: string; joint: Joint | null } | null;
}
export interface OwnDay {
  name: string;
  place: SharedDay['place'];
  items: OwnItem[];
  /** Übungen, die eine geschonte Stelle belasten und für die es keinen Ersatz gibt. */
  dropped: { name: string; joint: Joint; from: SharedItem; at: number }[];
}

/** Dieselbe Übung für `person`: eigene Stufe, eigenes Gewicht, Ersatz bei Beschwerden. `begun` ist je Übung im Code die heute schon begonnene. */
function ownDay(day: SharedDay, person: Person, begun: Map<string, PlanExercise>): OwnDay {
  const { plan, exercises, known, trained, experience, joints } = person;
  const mine = plan.days.flatMap((d) => d.exercises);
  const steps = currentSteps([...mine.map((i) => i.exercise.id), ...trained]);
  const find = (id: string) => exercises.find((e) => e.id === id)!;
  const hurts = (e: Exercise) => e.jointStress.find((j) => joints.includes(j)) ?? null;
  const pool = exercisePool(exercises, { place: day.place, joints, experience }, NO_WISHES, experience === 'beginner', steps);
  const kg = Object.fromEntries(Object.entries(known).map(([id, k]) => [id, k.kg]));

  const taken = new Set<string>();
  const result: OwnDay = { name: day.name, place: day.place, items: [], dropped: [] };
  for (const [at, item] of day.items.entries()) {
    const old = find(item.exerciseId);
    const joint = hurts(old);
    const reserved = (e: Exercise) => taken.has(e.id) || day.items.some((i) => i.exerciseId === e.id && i !== item);
    /** Die eigene Stufe, sonst die aus dem Code. Wer neu anfängt und die Leiter nicht kennt, beginnt unten. */
    const ownStep = () => {
      const ladder = ladderOf(old.id);
      if (!ladder) return [old];
      const step = ladder.steps.find((id) => steps.includes(id)) ?? (experience === 'beginner' ? ladder.steps[0] : old.id);
      return [step, old.id, ...ladder.steps].map(find);
    };
    /** Derselbe Muskel, sonst dieselbe Bewegung. Übungen aus dem eigenen Plan und erklärte gehen vor. */
    const substitutes = () => {
      const rank = (e: Exercise) => (e.muscleGroup === old.muscleGroup ? 0 : 100) + (mine.some((i) => i.exercise.id === e.id) ? 0 : 20)
        + (experience === 'beginner' && !GUIDES[e.id] ? 40 : 0) + (old.alternatives.includes(e.id) ? old.alternatives.indexOf(e.id) : 10);
      return pool.filter((e) => movementOf(e) === movementOf(old) && LOWER_BACK.has(e.id) === LOWER_BACK.has(old.id) && !reserved(e))
        .sort((a, b) => rank(a) - rank(b));
    };
    const now = begun.get(old.id);
    const started = now?.exercise;
    const to = started && !hurts(started) && !reserved(started) ? started : (joint ? substitutes() : ownStep()).find((e) => !taken.has(e.id));
    if (!to) {
      if (joint) result.dropped.push({ name: old.name, joint, from: item, at });
      continue;
    }
    taken.add(to.id);
    // Wer die Übung schon im Plan hat, behält seinen Wiederholungsbereich. Dazu passt auch das letzte Gewicht.
    const own = mine.find((i) => i.exercise.id === to.id);
    const targets = swapTargets({ ...item, exercise: old }, to, kg);
    // Vor einem Tausch gemachte Sätze zählen mit.
    if (now && to === started) targets.targetSets = Math.max(1, targets.targetSets - doneBefore(now));
    // Leichter begonnen, leichter zu Ende: Sonst gälten die übrigen Sätze als normales Gewicht.
    const lighter = now?.eased && to === started
      ? { targetSets: now.targetSets, targetRepsMin: now.targetRepsMin, targetRepsMax: now.targetRepsMax, targetWeightKg: now.targetWeightKg, eased: now.eased } : null;
    result.items.push({
      ...targets, ...(own && { targetRepsMin: own.targetRepsMin, targetRepsMax: own.targetRepsMax }), ...lighter,
      exercise: to, weightSetOn: known[to.id]?.setOn ?? null, known: known[to.id] !== undefined, from: item,
      instead: to.id === old.id ? null : { id: old.id, name: old.name, joint },
    });
  }
  return result;
}

export interface Today {
  planned: PlanDay;
  changes: DayChange[];
  sets: LoggedSet[];
}

/** Das gescannte Training von heute für `person`. Womit heute schon begonnen wurde, bleibt. */
export function adaptDay(day: SharedDay, person: Person, { planned, changes, sets }: Today): OwnDay {
  const rows = rowsOf(planned, changes);
  // Das Mini ersetzt den Tag nur vorübergehend. Was davor begonnen wurde, steht noch dahinter.
  const beforeMini = changes.map((c): DayChange => (c.type === 'setup' ? { ...c, changes: c.changes.filter((x) => x.type !== 'mini') } : c));
  const begun = new Map(applyDayChanges(planned, beforeMini, person.exercises).exercises.flatMap((i) => {
    const row = rows.find((r) => r.id === i.id);
    return row && setsOf(sets, i.exercise.id).length > 0 ? [[row.origin.exerciseId, i] as const] : [];
  }));
  return ownDay(day, { ...person, joints: [...new Set([...person.joints, ...reported(changes)])] }, begun);
}

/** Alle Anpassungen für heute, wenn `day` übernommen wird. Es gilt, was zuletzt gescannt wurde. Einstellungen kommen danach dazu. */
export function adoptedChanges(day: OwnDay, changes: DayChange[]): DayChange[] {
  const joints = reported(changes);
  const items = day.items.map(({ exercise, from, weightSetOn, eased, targetSets, targetRepsMin, targetRepsMax, targetWeightKg }) =>
    ({ exerciseId: exercise.id, from, weightSetOn, ...(eased && { eased }), targets: { targetSets, targetRepsMin, targetRepsMax, targetWeightKg } }));
  // Was hier wegfällt, soll beim Zurückzeigen nicht auch auf dem anderen Handy fehlen.
  for (const { from, at } of day.dropped) {
    items.splice(at, 0, { exerciseId: from.exerciseId, from, weightSetOn: null, targets: { targetSets: 0, targetRepsMin: from.targetRepsMin, targetRepsMax: from.targetRepsMax, targetWeightKg: 0 } });
  }
  return [
    ...(joints.length > 0 ? [{ type: 'spare' as const, joints }] : []),
    { type: 'shared', name: day.name, place: day.place, items },
  ];
}

/** Wie `day` aussieht, wenn `changes` samt Einstellungen wie „Etwas zwickt“ und „Leichter“ gelten. */
export function finalDay(day: OwnDay, planned: PlanDay, changes: DayChange[], { exercises, known, joints }: Person): OwnDay {
  const now = applyDayChanges(planned, changes, exercises).exercises;
  const spared = [...joints, ...reported(changes), ...setupOf(changes).joints];
  const result: OwnDay = { ...day, items: [], dropped: [] };
  for (const [at, row] of rowsOf(planned, changes).entries()) {
    const from = exercises.find((e) => e.id === row.origin.exerciseId)!;
    const joint = from.jointStress.find((j) => spared.includes(j)) ?? null;
    const item = now.find((i) => i.id === row.id);
    if (item) {
      result.items.push({ ...item, known: known[item.exercise.id] !== undefined, from: row.origin, instead: item.exercise.id === from.id ? null : { id: from.id, name: from.name, joint } });
    } else if (joint) result.dropped.push({ name: from.name, joint, from: row.origin, at });
  }
  return result;
}

/** Der gescannte Plan für `person`. Das eigene Wochenziel bleibt. */
export function adaptPlan(shared: Extract<Shared, { kind: 'plan' }>, person: Person): { days: OwnDay[]; plan: NewPlan } {
  const days = shared.days.map((d) => ownDay(d, person, new Map())).filter((d) => d.items.length > 0);
  return {
    days,
    plan: {
      name: shared.name, weekGoal: person.plan.targetDaysPerWeek,
      days: days.map((d) => ({ name: d.name, place: d.place, exercises: d.items.map(({ exercise, weightSetOn, targetSets, targetRepsMin, targetRepsMax, targetWeightKg }) =>
        ({ exerciseId: exercise.id, weightSetOn, targetSets, targetRepsMin, targetRepsMax, targetWeightKg })) })),
    },
  };
}

/**
 * Der Trainingstag im eigenen Plan, an dem das gescannte Training zählt. Ein begonnenes Training läuft weiter, sonst zählt der
 * gleichnamige Tag. So kommt beim nächsten Mal auf beiden Handys derselbe dran.
 */
export function dayFor(plan: Plan, shared: SharedDay, current: number, begun: boolean): number {
  if (begun) return current;
  const strength = plan.days.filter((d) => !d.cardio);
  const day = strength.find((d) => d.name === shared.name && d.dayIndex === current) ?? strength.find((d) => d.name === shared.name)
    ?? strength.find((d) => d.dayIndex === current) ?? strength[0];
  return day?.dayIndex ?? current;
}
