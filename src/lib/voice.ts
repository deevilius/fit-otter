/** Feste Ansagen. Jede Ansage besteht aus Stücken, zu jedem Stück gehört eine Tondatei. */
export const PHRASES = {
  intro: 'Neu für dich:',
  afterRest: 'Weiter geht’s.',
  position: 'Geh in Position.',
  start: 'Los.',
  goal: 'Ziel geschafft.',
  enough: 'Stark, das reicht!',
  hello: 'Hallo! So klinge ich im Training.',
};

/** Übungsname zum Vorlesen: „Schulterdrücken (Kurzhantel)“ wird zu „Schulterdrücken, Kurzhantel.“ */
export const nameOf = (name: string) => `${name.replace(/ \((.+)\)$/, ', $1')}.`;

/** Ansage, wenn ein Satz dran ist. Den Merksatz gibt es nur beim ersten Satz. `same`: Die Übung wurde gerade schon genannt. */
export function setLine(name: string, setNumber: number, cue: string | undefined, same: boolean): string[] {
  if (setNumber > 1) return same ? [`Satz ${setNumber}.`] : [nameOf(name), `Satz ${setNumber}.`];
  return cue ? [nameOf(name), cue] : [nameOf(name)];
}

/** Ansage, wenn eine Übung zum ersten Mal kommt. */
export const introLine = (name: string) => [PHRASES.intro, nameOf(name)];

/** Dieselbe Ansage nach einer Pause. */
export const afterRest = (line: string[]) => [PHRASES.afterRest, ...line];

/** Ansage zur Uhr einer Halteübung, höchstens alle zehn Sekunden. Null, wenn es gerade nichts zu sagen gibt. */
export function holdLine({ ready, seconds }: { ready: number; seconds: number }, [min, max]: [number, number]): string | null {
  if (ready > 0) return PHRASES.position;
  if (seconds === 0) return PHRASES.start;
  if (seconds === max) return PHRASES.enough;
  if (seconds === min) return PHRASES.goal;
  // Kurz vor oder nach dem Ziel stört eine Zahl nur.
  return seconds % 10 === 0 && seconds < max && Math.abs(seconds - min) > 2 && max - seconds > 2 ? `${seconds} Sekunden.` : null;
}
