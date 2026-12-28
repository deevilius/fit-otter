import { C } from './theme';
import type { Effort } from './workout';

/** Gesichtsausdruck von Klotz, der Kugelhantel. */
export type Mood = 'ready' | 'strain' | 'sleep' | 'ask' | 'cheer' | 'think';

/** Was gerade zu sehen ist. */
export type Moment = 'start' | 'set' | 'lastSet' | 'rest' | 'effort' | 'finished' | 'empty' | 'working';

const MOOD: Record<Moment, Mood> = {
  start: 'ready', set: 'ready', lastSet: 'strain', rest: 'sleep', effort: 'ask', finished: 'cheer', empty: 'ready', working: 'think',
};
export const moodFor = (moment: Moment): Mood => MOOD[moment];

/** Grundfarbe des Bildschirms: Lila in der Pause, Mint nach einer geschafften Übung, sonst Gelb. */
export const groundFor = (moment: Moment): string =>
  (moment === 'rest' ? C.rest : moment === 'effort' || moment === 'finished' ? C.cheer : C.ground);

export const EFFORT_MOOD: Record<Effort, Mood> = { easy: 'sleep', right: 'cheer', hard: 'strain' };

/** Platz für Klotz, wenn alles andere `needed` Punkte braucht. Unter 60 Punkten bleibt er weg. */
const room = (usable: number, needed: number, max: number) => (usable - needed >= 60 ? Math.min(max, usable - needed) : 0);

// `usable` ist jeweils die Bildschirmhöhe ohne Status- und Navigationsleiste. Zweizeilige Übungsnamen sind eingerechnet.
export const restKlotz = (usable: number) => room(usable, 620, 170);
export const effortKlotz = (usable: number) => room(usable, 648, 130);
export const finishedKlotz = (usable: number) => room(usable, 480, 190);

/** Ein Satz: `compact` steht für kleinere Abstände und Tasten, `tight` zusätzlich für kleinere Schrift. */
export function setLayout(usable: number) {
  const compact = usable < 880;
  return { compact, tight: usable < 700, klotz: room(usable, compact ? 690 : 780, 140) };
}
