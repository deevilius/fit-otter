import { C } from './theme';
import type { Effort } from './workout';

/** Gesichtsausdruck von Taro, dem Känguru. */
export type Mood = 'ready' | 'strain' | 'run' | 'sleep' | 'calm' | 'ask' | 'cheer' | 'think';

/** Was gerade zu sehen ist. */
export type Moment = 'start' | 'cardio' | 'set' | 'lastSet' | 'rest' | 'restDay' | 'effort' | 'finished' | 'empty' | 'working';

const MOOD: Record<Moment, Mood> = {
  start: 'ready', cardio: 'run', set: 'ready', lastSet: 'strain', rest: 'sleep', restDay: 'calm', effort: 'ask', finished: 'cheer', empty: 'ready', working: 'think',
};
export const moodFor = (moment: Moment): Mood => MOOD[moment];

/** Grundfarbe des Bildschirms: Türkis in der Pause und am Ruhetag, Grün nach einer geschafften Übung, sonst Gelb. */
export const groundFor = (moment: Moment): string =>
  (moment === 'rest' || moment === 'restDay' ? C.rest : moment === 'effort' || moment === 'finished' ? C.cheer : C.ground);

export const EFFORT_MOOD: Record<Effort, Mood> = { easy: 'calm', right: 'cheer', hard: 'strain' };

/** Platz für Taro, wenn alles andere `needed` Punkte braucht. Unter 60 Punkten bleibt er weg. */
const room = (usable: number, needed: number, max: number) => (usable - needed >= 60 ? Math.min(max, usable - needed) : 0);

// `usable` ist jeweils die Bildschirmhöhe ohne Status- und Navigationsleiste. Zweizeilige Übungsnamen sind eingerechnet.
export const restTaro = (usable: number) => room(usable, 620, 170);
export const effortTaro = (usable: number) => room(usable, 648, 130);
export const finishedTaro = (usable: number) => room(usable, 580, 190);

/** Ein Satz: `compact` steht für kleinere Abstände und Tasten, `tight` zusätzlich für kleinere Schrift. */
export function setLayout(usable: number) {
  const compact = usable < 880;
  return { compact, tight: usable < 700, taro: room(usable, compact ? 690 : 780, 140) };
}

/** Platz für die Übungsfigur mit Merksatz über einem Satz. Ohne Gewichtsfeld wird sie größer. */
export const setFigure = (usable: number, weighted: boolean) => room(usable, (usable < 880 ? 690 : 780) + (weighted ? 28 : -36), 230);
/** Platz für die Figur beim Kennenlernen. */
export const introFigure = (usable: number) => Math.max(140, Math.min(250, usable - 560));
