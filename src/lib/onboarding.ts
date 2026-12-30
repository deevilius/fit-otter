import type { Experience, Goal, Joint, MuscleGroup, Place, Plan, Profile, Venue, Why } from '../db/types';
import type { Interview, Minutes, StrengthDays } from './planRules';

/** Antworten im Onboarding, solange sie noch fehlen dürfen. */
export interface Answers {
  whys: Why[];
  venue: Venue | null;
  /** Nur gefragt, wenn auch zu Hause trainiert wird. */
  dumbbells: boolean | null;
  /** Vorhandene Gewichte. Leer heißt: nicht angegeben. */
  dumbbellKg: number[];
  joints: Joint[];
  days: StrengthDays;
  minutes: Minutes;
}

export const STEPS = ['welcome', 'why', 'place', 'joints', 'goal', 'plan'] as const;
export type Step = (typeof STEPS)[number];
export const DAYS: StrengthDays[] = [1, 2, 3, 4, 5];
export const MINUTES: Minutes[] = [10, 20, 30, 45];

/** Vorbelegt ist, was die Person schon einmal gesagt hat, sonst zwei Trainings zu 20 Minuten. */
export function startAnswers(profile: Profile, plan: Plan | null, onboarded: boolean): Answers {
  return {
    whys: profile.whys ?? [], venue: profile.venue, dumbbells: profile.dumbbells, dumbbellKg: profile.dumbbellKg ?? [], joints: profile.joints ?? [],
    // Vor dem ersten Onboarding war das Wochenziel nur die Zahl der Trainingstage im Plan.
    days: (onboarded ? DAYS.find((n) => n === plan?.targetDaysPerWeek) : undefined) ?? 2,
    minutes: MINUTES.find((n) => n === profile.minutes) ?? 20,
  };
}

/** Darf es weitergehen? */
export function answered(step: Step, { whys, venue, dumbbells }: Answers): boolean {
  if (step === 'why') return whys.length > 0;
  if (step === 'place') return venue === 'gym' || (venue !== null && dumbbells !== null);
  return true;
}

/** „Kräftiger werden“ bestimmt das Ziel, auch neben anderen Wünschen. Wer schon auf Kraft trainiert, behält das dabei. */
export const goalFor = (whys: Why[], before: Goal | null): Goal => (!whys.includes('stronger') ? 'fitness' : before === 'strength' ? 'strength' : 'muscle');

/** Was im Plan nach vorn rückt. Nur so viel, dass in kurzen Trainings noch der übrige Körper drankommt. */
const FOCUS: Record<Why, MuscleGroup[]> = { stairs: ['quads'], back: ['back', 'core'], stronger: [], lose: [], start: [] };
/** Die Reihenfolge beim Antippen spielt keine Rolle. */
export const focusFor = (whys: Why[]): MuscleGroup[] => (Object.keys(FOCUS) as Why[]).filter((w) => whys.includes(w)).flatMap((w) => FOCUS[w]);

/** Wählt einen Wunsch an oder ab. */
export const toggled = (whys: Why[], why: Why): Why[] => (whys.includes(why) ? whys.filter((w) => w !== why) : [...whys, why]);

/** Änderung am Profil beim Antippen eines Wunsches. Ist danach keiner gewählt, bleibt das Ziel, bis wieder einer dazukommt. */
export function changeWhy({ whys, goal }: Pick<Profile, 'whys' | 'goal'>, why: Why): Partial<Profile> {
  const now = toggled(whys ?? [], why);
  return { whys: now, ...(now.length > 0 && { goal: goalFor(now, goal) }) };
}

/** Für diese Wünsche hilft neben Kraft auch Ausdauer. Der Plan enthält keine, deshalb rät die App dazu. */
export function enduranceTip(whys: Why[]): string | null {
  const [stairs, lose] = [whys.includes('stairs'), whys.includes('lose')];
  if (stairs && lose) return 'Für mehr Puste und beim Abnehmen hilft an den übrigen Tagen zügiges Gehen.';
  if (stairs) return 'Für mehr Puste hilft an den übrigen Tagen zügiges Gehen.';
  if (lose) return 'Beim Abnehmen hilft an den übrigen Tagen zusätzlich zügiges Gehen.';
  return null;
}

/** Ohne Geräte lässt sich Ziehen kaum üben. Kurzhanteln helfen nur, wenn der Ellenbogen Rudern erlaubt. */
export function pullTip(place: Place | null, joints: Joint[]): string | null {
  if (place !== 'none') return null;
  const why = 'Ohne Geräte kommt der obere Rücken zu kurz, denn zum Ziehen und Rudern braucht es Gewicht.';
  return joints.includes('elbow') ? why : `${why} Mit Kurzhanteln wird dein Plan vollständiger.`;
}

/** Ort des Plans. Wer an beiden Orten trainiert, bekommt den Studioplan und tauscht zu Hause mit einem Tipp. */
export const placeFor = (venue: Venue, dumbbells: boolean | null): Place => (venue !== 'home' ? 'gym' : dumbbells ? 'dumbbells' : 'none');

/** Angaben für die Planregeln. `null`, solange eine Antwort fehlt. Ohne bekannte Erfahrung beginnt jeder leicht. */
export function interviewFrom(answers: Answers, before: { goal: Goal | null; experience: Experience | null }): Interview | null {
  const { whys, venue, dumbbells, joints, days, minutes } = answers;
  if (whys.length === 0 || venue === null) return null;
  return { goal: goalFor(whys, before.goal), experience: before.experience ?? 'beginner', place: placeFor(venue, dumbbells), days, minutes, joints };
}

/** Was davon ins Profil kommt. */
export function profileFrom({ whys, venue, dumbbells, dumbbellKg, joints, minutes }: Answers, before: { goal: Goal | null }): Partial<Profile> {
  return {
    ...(whys.length > 0 && { whys, goal: goalFor(whys, before.goal) }), ...(venue && { venue }), ...(venue !== 'gym' && dumbbells !== null && { dumbbells, ...(dumbbells && { dumbbellKg }) }), joints, minutes,
  };
}
