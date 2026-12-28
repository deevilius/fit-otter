import type { Exercise, KnownWeight, MuscleGroup, NewPlan } from '../db/types';
import { EQUIPMENT, EXPERIENCE, GOAL, MUSCLE } from '../lib/labels';
import { clauseOf, clearWishes, findTerms, meaningsFor, soundsPainful, type Meaning, type Reading } from '../lib/noteTerms';
import { buildPlan, candidates, countDays, planFrame, settleDay, type Interview, type Wishes } from '../lib/planRules';
import type { Complete } from './types';

export function parse(json: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(json);
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  } catch {
    return {}; // abgeschnittene Antwort: die Regeln füllen auf
  }
}

const MEANING: Record<Meaning, string> = { more: 'mehr trainieren', pain: 'Schmerzen oder Verletzung', avoid: 'nicht machen', other: 'nur erwähnt' };

const MEANING_PROMPT = `Jemand beschreibt Wünsche für einen Trainingsplan. Entscheide, was die Person mit dem Begriff meint:
"${MEANING.more}": will es trainieren, betonen, benutzen, schaffen oder wachsen sehen
"${MEANING.pain}": tut weh, zwickt, ist empfindlich, verletzt oder operiert
"${MEANING.avoid}": mag es nicht oder will es nicht
"${MEANING.other}": nichts davon

Text: Mehr Waden und Unterarme
Begriff: Waden
{"bedeutung":"${MEANING.more}"}

Text: mein Ellenbogen zwickt
Begriff: Ellenbogen
{"bedeutung":"${MEANING.pain}"}

Text: Seitheben finde ich doof
Begriff: Seitheben
{"bedeutung":"${MEANING.avoid}"}

Text: lieber am Kabelzug
Begriff: Kabelzug
{"bedeutung":"${MEANING.more}"}

Text: Mein Bruder hat früher viel Latzug gemacht
Begriff: Latzug
{"bedeutung":"${MEANING.other}"}`;

/** Findet Begriffe im Freitext und lässt die KI entscheiden, was damit gemeint ist. Ohne KI gelten nur eindeutige Wünsche. Die Person kann das danach korrigieren. */
export async function readNote(complete: Complete | null, note: string, exercises: Exercise[]): Promise<Reading[]> {
  const readings: Reading[] = [];
  // Einzeln gefragt ordnet das kleine Modell deutlich zuverlässiger zu als alle Begriffe auf einmal.
  const terms = findTerms(note, exercises);
  const clear = complete ? [] : clearWishes(note, terms);
  for (const [i, term] of terms.entries()) {
    const options = meaningsFor(term);
    let meaning: Meaning | undefined = soundsPainful(note, term) ? 'pain' : clear[i];
    if (!meaning && complete) {
      const { bedeutung } = parse(await complete([
        { role: 'system', content: MEANING_PROMPT },
        { role: 'user', content: `Text: ${clauseOf(note, term)}\nBegriff: ${term.word}` },
      ], {
        type: 'object',
        properties: { bedeutung: { type: 'string', enum: options.map((m) => MEANING[m]) } },
        required: ['bedeutung'],
        additionalProperties: false,
      }, 30));
      meaning = options.find((m) => MEANING[m] === bedeutung);
    }
    readings.push({ term, meaning: meaning ?? 'other' });
  }
  return readings;
}

export interface Proposal {
  plan: NewPlan;
  missing: MuscleGroup[];
  byAi: boolean;
}

/**
 * Erstellt den Plan. Die Regeln geben Tage, Muskelgruppen, Sätze und Gewichte vor, die KI
 * wählt je Platz eine passende Übung. Ohne `complete` nimmt die App jeweils die erste passende.
 */
export async function createProposal(
  exercises: Exercise[], interview: Interview, wishes: Wishes, known: Record<string, KnownWeight>, complete: Complete | null,
  onStep: (label: string) => void = () => {},
): Promise<Proposal> {
  const frame = planFrame(exercises, interview, wishes);
  if (frame.days.length === 0 && countDays(interview.week, 'strength') > 0) throw new Error('Mit diesen Angaben bleibt keine Übung übrig. Gib weniger Beschwerden an.');

  const chosen: Exercise[][] = [];
  for (const day of frame.days) {
    const used = chosen.flat().map((e) => e.id);
    let picks: (string | undefined)[] = [];
    if (complete) {
      onStep(`Wählt Übungen für ${day.name}`);
      picks = await pickExercises(complete, interview, day.slots, day.pool, used, wishes);
    }
    chosen.push(settleDay(day, picks, used, wishes));
  }
  return { plan: buildPlan(frame, chosen, interview, wishes, known), missing: frame.missing, byAi: complete !== null };
}

async function pickExercises(
  complete: Complete, interview: Interview, slots: MuscleGroup[], pool: Exercise[], used: string[], wishes: Wishes,
): Promise<(string | undefined)[]> {
  const options = slots.map((m) => candidates(pool, m, used, wishes));
  const keys = slots.map((_, i) => String(i + 1));
  const answer = parse(await complete([
    {
      role: 'system',
      content: 'Du bist Krafttrainer und stellst einen Trainingstag zusammen. Wähle je Platz die Übung, die am besten zu Ziel, Erfahrung und Wunsch passt. Jede Übung kommt höchstens einmal vor. Antworte als JSON.',
    },
    {
      role: 'user',
      content: `Ziel: ${GOAL[interview.goal]}
Erfahrung: ${EXPERIENCE[interview.experience]}
Wunsch: ${interview.note.trim() || 'keiner'}

${options.map((o, i) => `${keys[i]}. ${MUSCLE[slots[i]]}: ${o.map((e) => `${e.name} (${EQUIPMENT[e.equipment]})`).join(' | ')}`).join('\n')}`,
    },
  ], {
    type: 'object',
    properties: Object.fromEntries(keys.map((k, i) => [k, { type: 'string', enum: options[i].map((e) => e.name) }])),
    required: keys,
    additionalProperties: false,
  }, 40 + 30 * slots.length));
  return keys.map((k, i) => options[i].find((e) => e.name === answer[k])?.id);
}
