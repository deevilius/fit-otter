import type { Exercise, LoggedSet, PlanExercise } from '../db/types';
import { isHold } from './ladders';
import { fitKg, repsBeforeMore } from './progression';

export interface SetRef {
  exerciseId: string;
  setNumber: number;
}

/** Was im laufenden Training gerade zu sehen ist. Bleibt erhalten, wenn man den Bildschirm verlässt. */
export interface WorkoutView {
  /** Plan, Datum, Trainingstag und Anpassungen, zu denen der Rest gehört. */
  key: string;
  /** Von Hand gewählter Satz. `start` sind die Werte eines rückgängig gemachten Satzes. */
  chosen: (SetRef & { start?: { weightKg: number; reps: number } }) | null;
  current?: string;
  /** Zusätzliche Sätze je Übung. */
  extra: Record<string, number>;
  /** Übung, zu der „Wie war’s?“ offen ist. */
  asking: string | null;
  /** Laufende Pause nach dem Satz `after`. */
  rest: { endsAt: number; after: SetRef } | null;
  /** Eingetippte, noch nicht gespeicherte Werte zum Satz `set`. */
  draft: { set: string; weight: string; reps: string } | null;
  /** Offenes Formular nach dem Ausdauertraining. */
  cardioForm: { minutes: string; km: string } | null;
}
/** Der Stand zu `key`, sonst ein frischer. */
export const viewFor = (view: WorkoutView | null, key: string): WorkoutView =>
  (view?.key === key ? view : { key, chosen: null, extra: {}, asking: null, rest: null, draft: null, cardioForm: null });

/** Länger dauert keine Pause. Danach stimmt eher die Uhr des Handys nicht. */
const MAX_REST_MS = 60 * 60_000;

/** Was sich lohnt, über einen Neustart der App zu retten. Halb Getipptes gehört nicht dazu, sonst würde jeder Tipp gespeichert. */
export const keptView = (view: WorkoutView): string => JSON.stringify({ ...view, draft: null, cardioForm: null });

/** Der Stand vor dem Neustart. Eine Pause, die inzwischen vorbei ist, fällt weg, ebenso ein gewählter Satz, der schon gespeichert ist. */
export function restoredView(kept: string | null, sets: LoggedSet[], now: number): WorkoutView | null {
  if (kept === null) return null;
  try {
    const view = JSON.parse(kept) as WorkoutView;
    const left = view.rest ? view.rest.endsAt - now : 0;
    const { chosen } = view;
    const logged = !!chosen && setsOf(sets, chosen.exerciseId).some((l) => l.setNumber === chosen.setNumber);
    return { ...viewFor(null, view.key), ...view, chosen: logged ? null : chosen, rest: left > 0 && left <= MAX_REST_MS ? view.rest : null };
  } catch {
    return null;
  }
}

export const setsOf = (sets: LoggedSet[], exerciseId: string) => sets.filter((l) => l.exerciseId === exerciseId);

/** Übungen des Tages, davor solche mit Sätzen von heute, die nach einem Tausch nicht mehr dazugehören. */
export function withLogged(day: PlanExercise[], sets: LoggedSet[], exercises: Exercise[]): PlanExercise[] {
  const gone = [...new Set(sets.map((l) => l.exerciseId))].filter((id) => !day.some((e) => e.exercise.id === id));
  return [...gone.flatMap((id, i) => {
    const exercise = exercises.find((e) => e.id === id);
    const logged = setsOf(sets, id);
    return exercise ? [{
      id: -1 - i, dayIndex: logged[0].dayIndex, orderIndex: -1, targetSets: logged.length, targetRepsMin: logged[0].reps, targetRepsMax: logged[0].reps,
      targetWeightKg: 0, weightSetOn: null, replaced: true as const, exercise,
    }] : [];
  }), ...day];
}

/** Anzahl angezeigter Sätze: Ziel plus zusätzliche, mindestens bis zum höchsten protokollierten Satz. */
export const setCount = (item: PlanExercise, sets: LoggedSet[], extra: number) =>
  Math.max(item.targetSets + extra, ...setsOf(sets, item.exercise.id).map((l) => l.setNumber));

/** Geschätzte Dauer in Minuten. Im Katalog steht die Dauer für drei Sätze. */
export const minutesFor = (exercise: Pick<Exercise, 'avgDurationMin'>, targetSets: number) => (exercise.avgDurationMin * targetSets) / 3;
/** Geschätzte Dauer eines Trainings in ganzen Minuten. */
export const dayMinutes = (items: Pick<PlanExercise, 'exercise' | 'targetSets' | 'replaced'>[]) => Math.round(items.reduce((sum, i) => sum + (i.replaced ? 0 : minutesFor(i.exercise, i.targetSets)), 0));

/** Erledigte und geplante Sätze eines Tages. Zusätzliche Sätze zählen nicht mit. */
export function dayProgress(day: PlanExercise[], sets: LoggedSet[]) {
  return {
    done: day.reduce((sum, e) => sum + Math.min(e.targetSets, setsOf(sets, e.exercise.id).length), 0),
    total: day.reduce((sum, e) => sum + e.targetSets, 0),
    minutes: dayMinutes(day),
  };
}

/** Die wievielte der geplanten Übungen ist das? 0, wenn sie heute nicht mehr geplant ist. */
export function exercisePosition(day: PlanExercise[], exerciseId: string) {
  const planned = day.filter((e) => !e.replaced);
  return { position: planned.findIndex((e) => e.exercise.id === exerciseId) + 1, total: planned.length };
}

export const exerciseDone = (item: PlanExercise, sets: LoggedSet[]) => setsOf(sets, item.exercise.id).length >= item.targetSets;

/** Ist mit Satz `setNumber` gerade der letzte Satz dazugekommen, `extra` zusätzliche mitgezählt? `before` sind die Sätze vor dem Speichern. */
export function finishesExercise(item: PlanExercise, before: LoggedSet[], setNumber: number, extra = 0): boolean {
  const logged = setsOf(before, item.exercise.id);
  return !item.replaced && !logged.some((l) => l.setNumber === setNumber) && logged.length + 1 === item.targetSets + extra;
}

/** So lange dauert die Pause nach einem Satz ohne eigene Einstellung, in Sekunden. */
export const REST_SECONDS = 90;
export const REST_CHOICES = [60, 90, 120, 180];

/** Restliche Pause in ganzen Sekunden. Beide Zeiten sind Millisekunden. */
export const restLeft = (endsAt: number, now: number) => Math.max(0, Math.ceil((endsAt - now) / 1000));

/** So lange hat man Zeit, in Position zu gehen, in Sekunden. */
export const READY_SECONDS = 5;
/** Stand der Uhr einer Halteübung: erst zählt `ready` herunter, dann `seconds` hoch. Beide Zeiten sind Millisekunden. */
export function holdAt(startedAt: number, now: number) {
  const passed = Math.max(0, (now - startedAt) / 1000);
  return { ready: Math.max(0, Math.ceil(READY_SECONDS - passed)), seconds: Math.max(0, Math.floor(passed - READY_SECONDS)) };
}

/** Antwort auf „Wie war’s?“, gespeichert als Wiederholungen in Reserve (RIR). Ab 4 gilt das Gewicht als zu leicht. */
export const EFFORT = { easy: 4, right: 2, hard: 0 } as const;
export type Effort = keyof typeof EFFORT;

/** Eine Wiederholung mehr als letztes Mal, nach „Leicht“ zwei, bis das Ziel erreicht ist. War es schwer oder tat es weh, bleibt es gleich. */
function nextReps({ exercise, targetRepsMin, targetRepsMax }: PlanExercise, last: LoggedSet): number {
  const goal = repsBeforeMore(exercise, last.weightKg, targetRepsMin, targetRepsMax);
  if (last.painFlag || last.rir === EFFORT.hard || last.reps >= goal) return last.reps;
  const more = (isHold(exercise.id) ? 5 : 1) * (last.rir !== null && last.rir >= EFFORT.easy ? 2 : 1);
  return Math.min(goal, last.reps + more);
}

/** Vorbelegung eines offenen Satzes. `logged` und `previous` gehören zur selben Übung. */
export function suggestSet(item: PlanExercise, setNumber: number, logged: LoggedSet[], previous: LoggedSet[]) {
  const before = logged.filter((l) => l.setNumber < setNumber).sort((a, b) => b.setNumber - a.setNumber)[0];
  const newTarget = (last: LoggedSet) => item.targetWeightKg > 0 && item.weightSetOn !== null && item.weightSetOn >= last.date;
  if (before) {
    // Spätere Sätze fielen letztes Mal oft schwächer aus. Dann soll jeder nur sich selbst übertreffen, außer heute geht mehr als gedacht.
    const [same, then] = [setNumber, before.setNumber].map((n) => previous.find((p) => p.setNumber === n && p.weightKg === before.weightKg));
    const asPlanned = !item.eased && same && then && !newTarget(same) && before.reps <= nextReps(item, then);
    return { weightKg: before.weightKg, reps: asPlanned ? Math.min(before.reps, nextReps(item, same)) : before.reps };
  }

  if (item.eased) return { weightKg: item.targetWeightKg, reps: item.targetRepsMin };

  const last = previous.find((p) => p.setNumber === setNumber) ?? previous.at(-1);
  if (!last) return { weightKg: item.targetWeightKg, reps: item.targetRepsMin };

  if (newTarget(last)) return { weightKg: item.targetWeightKg, reps: item.targetRepsMin };
  // Im Studio war es vielleicht eine Hantel, die es zu Hause nicht gibt.
  const weightKg = fitKg(item.exercise, last.weightKg);
  return { weightKg, reps: weightKg > last.weightKg ? item.targetRepsMin : nextReps(item, last) };
}

/** Nächster offener Satz, bevorzugt in der gerade trainierten Übung. */
export function nextOpenSet(
  day: PlanExercise[], sets: LoggedSet[], extra: Record<string, number>, currentExerciseId?: string,
): SetRef | null {
  const current = day.filter((e) => e.exercise.id === currentExerciseId);
  for (const item of [...current, ...day]) {
    // Es zählt die Anzahl: Nach „Nach 1 Satz beenden“ fehlt nichts mehr, auch wenn nur Satz 3 abgehakt ist.
    if (item.replaced || setsOf(sets, item.exercise.id).length >= item.targetSets + (extra[item.exercise.id] ?? 0)) continue;
    const done = new Set(setsOf(sets, item.exercise.id).map((l) => l.setNumber));
    const count = setCount(item, sets, extra[item.exercise.id] ?? 0);
    for (let n = 1; n <= count; n++) if (!done.has(n)) return { exerciseId: item.exercise.id, setNumber: n };
  }
  return null;
}
