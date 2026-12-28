import type { Exercise, Joint, LoggedSet, NewSuggestion, Plan, PlanExercise, Suggestion, SuggestionChange, Targets } from '../db/types';
import { formatKg } from './format';
import { JOINT } from './labels';
import { exercisePool, NO_WISHES, START_KG, strengthPlace } from './planRules';

/** So viele Einheiten ohne Fortschritt nach einem Ausgangswert gelten als Plateau. */
const PLATEAU_SESSIONS = 3;
const MAX_SETS = 4;
const MAX_REPS = 20;
/** Rückenstrecker trainieren den unteren Rücken. Sie ersetzen kein Rudern oder Ziehen und umgekehrt. */
const LOWER_BACK = new Set(['superman']);
/** So viele Wiederholungen in Reserve heißt: das Gewicht ist zu leicht. */
const EASY_RIR = 4;

interface Session {
  date: string;
  dayIndex: number;
  sets: LoggedSet[];
}

/** Einheiten einer Übung, älteste zuerst. `logs` ist nach Datum und Satznummer sortiert. */
function sessionsOf(logs: LoggedSet[], exerciseId: string): Session[] {
  const sessions: Session[] = [];
  for (const set of logs.filter((l) => l.exerciseId === exerciseId)) {
    const session = sessions.find((s) => s.date === set.date && s.dayIndex === set.dayIndex);
    if (session) session.sets.push(set);
    else sessions.push({ date: set.date, dayIndex: set.dayIndex, sets: [set] });
  }
  return sessions;
}

const heaviest = (s: Session) => Math.max(...s.sets.map((l) => l.weightKg));

/** Kleinster sinnvoller Sprung in kg. */
export function weightStep(e: Exercise, kg: number): number {
  if (e.equipment === 'dumbbell') return kg < 10 ? 1 : 2;
  const legs = ['quads', 'hamstrings', 'glutes', 'calves'].includes(e.muscleGroup);
  return legs && kg >= 40 ? 5 : 2.5;
}

/** Zehn Prozent weniger, abgerundet auf eine einstellbare Stufe. */
function lighter(e: Exercise, kg: number): number {
  const step = e.equipment === 'dumbbell' ? 1 : 2.5;
  return Math.max(0, Math.floor((kg * 0.9) / step + 1e-9) * step);
}

/** Leistung einer Einheit: geschätztes Maximalgewicht im Schnitt der Sätze, ohne Gewicht die Wiederholungen. */
function performance(s: Session): number {
  const weighted = heaviest(s) > 0;
  return s.sets.reduce((sum, l) => sum + (weighted ? l.weightKg * (1 + l.reps / 30) : l.reps), 0) / s.sets.length;
}

function onPlateau(sessions: Session[]): boolean {
  if (sessions.length < PLATEAU_SESSIONS + 1) return false;
  const [start, ...recent] = sessions.slice(-PLATEAU_SESSIONS - 1);
  // Nach einem Gewichtswechsel sinken die Wiederholungen. Vergleichbar sind nur Einheiten mit gleichem Gewicht.
  return recent.every((s) => heaviest(s) === heaviest(start) && performance(s) <= performance(start) + 1e-9);
}

/**
 * Ersatz für die gleiche Muskelgruppe, der `painful` nicht belastet und am Ort des Trainingstags möglich ist. Kennt der Plan
 * den Ort nicht, zählen die Geräte im Plan.
 * Belastet der Plan ein Gelenk gar nicht, bleibt es dabei: Es kann im Interview ausgeschlossen worden sein.
 */
export function substitute(plan: Plan, exercises: Exercise[], old: Exercise, painful: Joint[], dayIndex: number): Exercise | null {
  const planned = plan.days.flatMap((d) => d.exercises.map((e) => e.exercise));
  const place = strengthPlace(plan.days.find((d) => d.dayIndex === dayIndex)) ?? (planned.some((e) => ['barbell', 'machine', 'cable'].includes(e.equipment)) ? 'gym'
    : planned.some((e) => e.equipment === 'dumbbell') ? 'dumbbells' : 'none');
  const loaded = new Set(planned.flatMap((e) => e.jointStress));
  const sameDay = new Set(plan.days.filter((d) => d.exercises.some((e) => e.exercise.id === old.id))
    .flatMap((d) => d.exercises.map((e) => e.exercise.id)));
  const free = exercisePool(exercises, { place, joints: painful, experience: 'beginner' }, NO_WISHES)
    .filter((e) => e.muscleGroup === old.muscleGroup && LOWER_BACK.has(e.id) === LOWER_BACK.has(old.id)
      && !sameDay.has(e.id) && e.jointStress.every((j) => loaded.has(j)));
  const rank = (e: Exercise) =>
    (planned.some((p) => p.id === e.id) ? 100 : 0) + (old.alternatives.includes(e.id) ? old.alternatives.indexOf(e.id) : 50);
  return free.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** Zielwerte für eine Ersatzübung mit dem zuletzt benutzten Gewicht oder einem leichten Startwert. */
export function swapTargets(item: PlanExercise, to: Exercise, lastKg: Record<string, number>): Targets {
  const wasBodyweight = item.exercise.equipment === 'bodyweight';
  const isBodyweight = to.equipment === 'bodyweight';
  const [min, max] = wasBodyweight === isBodyweight ? [item.targetRepsMin, item.targetRepsMax] : isBodyweight ? [8, 15] : [8, 12];
  return { targetSets: item.targetSets, targetRepsMin: min, targetRepsMax: max, targetWeightKg: lastKg[to.id] ?? START_KG[to.id] ?? 0 };
}

const swapTo = (item: PlanExercise, to: Exercise, lastKg: Record<string, number>): SuggestionChange =>
  ({ type: 'swap_exercise', toExerciseId: to.id, targets: swapTargets(item, to, lastKg) });

interface Input {
  plan: Plan;
  exercises: Exercise[];
  item: PlanExercise;
  /** Vollständige Einheiten dieses Trainingstags, nur die geplanten Sätze. */
  sessions: Session[];
  /** Letzte Einheit der Übung an irgendeinem Tag, auch unvollständig. */
  latest: Session;
  decided: Suggestion[];
  /** Alle Stellen, für die in diesem Plan Schmerz gemeldet wurde. */
  painful: Joint[];
  lastKg: Record<string, number>;
  today: string;
}

function suggestFor({ plan, exercises, item, sessions, latest, decided, painful, lastKg, today }: Input): NewSuggestion | null {
  const { exercise, dayIndex, targetSets, targetRepsMin, targetRepsMax } = item;
  const already = decided.filter((d) => d.exerciseId === exercise.id && d.dayIndex === dayIndex);
  const suggestion = (rule: NewSuggestion['rule'], basis: string, change: SuggestionChange, reason: string): NewSuggestion =>
    ({ planId: plan.id, dayIndex, exerciseId: exercise.id, rule, basis, change, reason });
  // Das Gewicht wurde seit dieser Einheit im Plan geändert. Erst damit trainieren, dann neu bewerten.
  const changedSince = (s: Session) => item.weightSetOn !== null && item.weightSetOn >= s.date && item.targetWeightKg !== heaviest(s);

  // Schmerz geht vor. Solange er gemeldet ist, wird nichts schwerer.
  const joint = latest.sets.find((l) => l.painFlag)?.painFlag;
  if (joint) {
    if (already.some((d) => d.rule === 'pain' && d.basis === latest.date)) return null;
    const to = substitute(plan, exercises, exercise, painful, dayIndex);
    if (to) {
      return suggestion('pain', latest.date, swapTo(item, to, lastKg),
        `Du hast Schmerzen gemeldet (${JOINT[joint]}). ${to.name} trainiert dieselbe Muskelgruppe und belastet diese Stelle weniger.`);
    }
    const kg = heaviest(latest);
    const less = lighter(exercise, kg);
    if (less <= 0 || less >= kg || changedSince(latest)) return null;
    return suggestion('pain', latest.date, { type: 'adjust_weight', fromKg: kg, toKg: less },
      `Du hast Schmerzen gemeldet (${JOINT[joint]}). Einen passenden Ersatz gibt es nicht, deshalb weniger Gewicht.`);
  }

  const last = sessions.at(-1);
  if (!last || already.some((d) => d.basis === last.date) || changedSince(last)) return null;
  const kg = heaviest(last);

  const allAtTop = last.sets.every((l) => l.reps >= targetRepsMax);
  const allEasy = last.sets.every((l) => l.reps >= targetRepsMin && l.rir !== null && l.rir >= EASY_RIR);
  if (allAtTop || allEasy) {
    const why = allAtTop
      ? `Du hast in allen ${targetSets} Sätzen mindestens ${targetRepsMax} Wiederholungen geschafft.`
      : 'Alle Sätze waren leicht.';
    if (exercise.equipment === 'bodyweight' && kg === 0) {
      // Ein Satz mehr würde das heute fertige Training wieder öffnen.
      if (last.date === today) return null;
      if (targetSets < MAX_SETS) {
        return suggestion('progress', last.date, { type: 'adjust_volume', targetSets: targetSets + 1, targetRepsMin, targetRepsMax }, `${why} Zeit für einen Satz mehr.`);
      }
      if (targetRepsMax + 2 > MAX_REPS) return null;
      return suggestion('progress', last.date,
        { type: 'adjust_volume', targetSets, targetRepsMin: targetRepsMin + 2, targetRepsMax: targetRepsMax + 2 }, `${why} Zeit für mehr Wiederholungen.`);
    }
    // Waren die Sätze unterschiedlich schwer, erst alle mit dem höchsten Gewicht schaffen.
    const fromKg = Math.min(...last.sets.map((l) => l.weightKg));
    return fromKg === kg
      ? suggestion('progress', last.date, { type: 'adjust_weight', fromKg, toKg: kg + weightStep(exercise, kg) }, `${why} Zeit für mehr Gewicht.`)
      : suggestion('progress', last.date, { type: 'adjust_weight', fromKg, toKg: kg }, `${why} Nimm jetzt für alle Sätze ${formatKg(kg)} kg.`);
  }

  const tooHeavy = (s: Session) => s.sets.filter((l) => l.reps < targetRepsMin).length * 2 > s.sets.length;
  const before = sessions.at(-2);
  const less = lighter(exercise, kg);
  const canReduce = less > 0 && less < kg;
  if (canReduce && before && tooHeavy(last) && tooHeavy(before) && heaviest(before) <= kg) {
    return suggestion('too_heavy', last.date, { type: 'adjust_weight', fromKg: kg, toKg: less },
      `Du bist zweimal hintereinander meist unter ${targetRepsMin} Wiederholungen geblieben. Mit weniger Gewicht triffst du den Zielbereich wieder.`);
  }

  // Nach einer Entscheidung über ein Plateau zählen nur neuere Einheiten.
  const plateaus = already.filter((d) => d.rule === 'plateau');
  const since = plateaus.map((d) => d.basis).sort().at(-1) ?? '';
  if (onPlateau(sessions.filter((s) => s.date > since))) {
    const why = `Seit ${PLATEAU_SESSIONS} Einheiten geht es hier nicht voran.`;
    const to = plateaus.length > 0 || !canReduce ? substitute(plan, exercises, exercise, painful, dayIndex) : null;
    if (to) return suggestion('plateau', last.date, swapTo(item, to, lastKg), `${why} ${to.name} setzt für dieselbe Muskelgruppe einen neuen Reiz.`);
    if (canReduce) {
      return suggestion('plateau', last.date, { type: 'adjust_weight', fromKg: kg, toKg: less },
        `${why} Geh etwas zurück und steigere dich von dort neu.`);
    }
  }
  return null;
}

/**
 * Höchstens ein Vorschlag je geplanter Übung. Steht sie an mehreren Tagen im Plan, wird jeder Tag für sich bewertet.
 * `logs` sind alle Sätze dieses Plans, nach Datum und Satznummer sortiert, `decided` die angenommenen und abgelehnten
 * Vorschläge, `lastKg` das zuletzt benutzte Gewicht je Übung.
 */
export function planSuggestions(
  plan: Plan, exercises: Exercise[], logs: LoggedSet[], decided: Suggestion[], lastKg: Record<string, number>, today: string,
): NewSuggestion[] {
  const painful = [...new Set(logs.flatMap((l) => l.painFlag ?? []))];
  const taken = new Set<string>();
  return plan.days.flatMap((d) => d.exercises).flatMap((item) => {
    const all = sessionsOf(logs, item.exercise.id);
    const latest = all.at(-1);
    if (!latest) return [];
    // Abgebrochene und noch laufende Einheiten sagen nichts über die Leistung.
    const sessions = all.filter((s) => s.dayIndex === item.dayIndex && s.sets.length >= item.targetSets)
      .map((s) => ({ ...s, sets: s.sets.slice(0, item.targetSets) }));
    // Zwei Übungen bekommen nicht denselben Ersatz.
    const free = exercises.filter((e) => !taken.has(e.id));
    const s = suggestFor({ plan, exercises: free, item, sessions, latest, decided, painful, lastKg, today });
    if (s?.change.type === 'swap_exercise') taken.add(s.change.toExerciseId);
    return s ? [s] : [];
  });
}
