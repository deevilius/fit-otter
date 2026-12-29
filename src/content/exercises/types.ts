import type { FigureMove } from '../../lib/figure';

export interface Check {
  /** Mit „Ja“ beantwortet heißt: richtig gemacht. */
  question: string;
  tip: string;
}

export interface Source {
  name: string;
  url: string;
  /** Die Quelle beschreibt eine nah verwandte Variante, nicht genau diese Übung. */
  related?: true;
}

/** Alles, was jemand zum Kennenlernen einer Übung braucht. */
export interface Guide {
  move: FigureMove;
  steps: [string, string, string];
  /** Merksatz, der auch später beim Training steht. */
  cue: string;
  mistake: string;
  checks: [Check, Check];
  source: Source;
}

export const NHS: Source = { name: 'NHS', url: 'https://www.nhs.uk/live-well/exercise/strength-exercises/' };
export const CUH: Source = { name: 'Cambridge University Hospitals', url: 'https://www.cuh.nhs.uk/patient-information/hip-strengthening-exercises/' };
export const AOK: Source = {
  name: 'AOK', url: 'https://www.aok.de/pk/magazin/sport/rueckentraining/rueckentraining-zu-hause-so-staerken-sie-ihren-ruecken-client-nw/',
};
export const ace = (path: string): Source => ({ name: 'American Council on Exercise', url: `https://www.acefitness.org/${path}/` });
export const nasm = (id: string): Source => ({ name: 'NASM', url: `https://www.nasm.org/resource-center/exercise-library/${id}` });
