import type { Exercise, Place, SharedDay, SharedItem } from '../db/types';

/** Was in einem Code steht: das Training von heute oder ein ganzer Plan. Gewichte und Angaben zur Person gehören nicht hinein. */
export type Shared = { kind: 'day'; day: SharedDay } | { kind: 'plan'; name: string; days: SharedDay[] };

/** `foreign`: kein Code dieser App oder beschädigt. `newer`: Diese App ist zu alt dafür. */
export type CodeProblem = 'foreign' | 'newer';

// Vor der Nutzlast steht die Version. So erkennt auch eine ältere App, dass ihr ein Update fehlt.
const VERSION = 1;
const HEAD = /^FITAROO\/(\d{1,4})\/(.*)$/s;
const PLACES: Place[] = ['gym', 'dumbbells', 'none'];
const MAX = { days: 7, items: 20, sets: 10, reps: 600, name: 60 };

/** Übungen stehen einmal in `e`, die Tage verweisen darauf. So bleibt der Code grob genug für schwache Kameras. */
interface Payload { p?: string; e: string[]; d: [name: string, place: number, items: [exercise: number, sets: number, min: number, max: number][]][] }

export function encodeShared(shared: Shared): string {
  const days = shared.kind === 'day' ? [shared.day] : shared.days;
  const e = [...new Set(days.flatMap((d) => d.items.map((i) => i.exerciseId)))];
  const payload: Payload = {
    ...(shared.kind === 'plan' && { p: shared.name }), e,
    d: days.map((d) => [d.name, PLACES.indexOf(d.place), d.items.map((i) => [e.indexOf(i.exerciseId), i.targetSets, i.targetRepsMin, i.targetRepsMax])]),
  };
  // Nicht jeder Scanner liest Umlaute richtig, deshalb stehen sie als \u00fc im Code.
  const text = JSON.stringify(payload).replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return `FITAROO/${VERSION}/${text}`;
}

const isName = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= MAX.name && !/\p{Cc}/u.test(x);
const isCount = (x: unknown, max: number): x is number => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= max;
const isList = (x: unknown, max: number): x is unknown[] => Array.isArray(x) && x.length >= 1 && x.length <= max;

/** Liest einen gescannten Text. Er kann von überall kommen, deshalb gilt er nur, wenn alles stimmt. */
export function decodeShared(text: string, exercises: Pick<Exercise, 'id'>[]): Shared | CodeProblem {
  const [, version, body] = HEAD.exec(text) ?? [];
  if (!version) return 'foreign';
  if (Number(version) > VERSION) return 'newer';
  let raw: Partial<Record<keyof Payload, unknown>>;
  try {
    raw = JSON.parse(body);
  } catch {
    return 'foreign';
  }
  if (typeof raw !== 'object' || raw === null || !isList(raw.d, MAX.days) || !isList(raw.e, MAX.days * MAX.items)) return 'foreign';
  const ids = raw.e;
  if (!ids.every((id): id is string => typeof id === 'string' && /^[a-z0-9_]{1,40}$/.test(id))) return 'foreign';

  const days: SharedDay[] = [];
  for (const day of raw.d) {
    if (!Array.isArray(day)) return 'foreign';
    const [name, place, list] = day as unknown[];
    if (!isName(name) || typeof place !== 'number' || !PLACES[place] || !isList(list, MAX.items)) return 'foreign';
    const items: SharedItem[] = [];
    for (const item of list) {
      if (!Array.isArray(item)) return 'foreign';
      const [at, targetSets, targetRepsMin, targetRepsMax] = item as unknown[];
      const exerciseId = typeof at === 'number' ? ids[at] : undefined;
      if (!exerciseId || !isCount(targetSets, MAX.sets) || !isCount(targetRepsMin, MAX.reps) || !isCount(targetRepsMax, MAX.reps) || targetRepsMin > targetRepsMax) return 'foreign';
      if (!items.some((i) => i.exerciseId === exerciseId)) items.push({ exerciseId, targetSets, targetRepsMin, targetRepsMax });
    }
    days.push({ name, place: PLACES[place], items });
  }
  if (raw.p !== undefined && !isName(raw.p)) return 'foreign';
  if (raw.p === undefined && days.length !== 1) return 'foreign';
  // Der Katalog wächst nur. Eine unbekannte Übung stammt also aus einer neueren App.
  if (ids.some((id) => !exercises.some((e) => e.id === id))) return 'newer';
  return raw.p === undefined ? { kind: 'day', day: days[0] } : { kind: 'plan', name: raw.p, days };
}
