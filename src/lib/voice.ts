/** Gibt es eine deutsche Stimme auf dem Handy? Stimmen aus dem Netz zählen nicht, die App kommt ohne aus. */
export const hasGermanVoice = (voices: { identifier: string; language: string }[]) =>
  voices.some((v) => /^(de|deu|ger)([-_]|$)/i.test(v.language) && !v.identifier.endsWith('-network'));

/** Ansage, wenn ein Satz dran ist. Den Merksatz gibt es nur beim ersten Satz. `same`: Die Übung wurde gerade schon genannt. */
export function setLine(name: string, setNumber: number, cue: string | undefined, same: boolean): string {
  if (setNumber > 1) return same ? `Satz ${setNumber}.` : `${name}, Satz ${setNumber}.`;
  return cue ? `${name}. ${cue}` : `${name}.`;
}

/** Ansage, wenn eine Übung zum ersten Mal kommt. */
export const introLine = (name: string) => `Neu für dich: ${name}.`;

/** Dieselbe Ansage nach einer Pause. */
export const afterRest = (line: string) => `Weiter geht’s. ${line}`;

/** Ansage zur Uhr einer Halteübung, höchstens alle zehn Sekunden. Null, wenn es gerade nichts zu sagen gibt. */
export function holdLine({ ready, seconds }: { ready: number; seconds: number }, [min, max]: [number, number]): string | null {
  if (ready > 0) return 'Geh in Position.';
  if (seconds === 0) return 'Los.';
  if (seconds === max) return 'Stark, das reicht!';
  if (seconds === min) return 'Ziel geschafft.';
  // Kurz vor oder nach dem Ziel stört eine Zahl nur.
  return seconds % 10 === 0 && seconds < max && Math.abs(seconds - min) > 2 && max - seconds > 2 ? `${seconds} Sekunden.` : null;
}
