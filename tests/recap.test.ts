import { describe, expect, it } from 'vitest';
import type { LoggedSet } from '../src/db/types';
import { recapOf } from '../src/lib/recap';

let id = 0;
const s = (exerciseId: string, setNumber: number, weightKg: number, reps: number, more: Partial<LoggedSet> = {}): LoggedSet =>
  ({ id: ++id, date: '2026-12-30', planId: 'p', dayIndex: 0, exerciseId, setNumber, weightKg, reps, rir: null, painFlag: null, ...more } as LoggedSet);
const texts = (now: LoggedSet[], before: LoggedSet[]) => recapOf(now, { [now[0].exerciseId]: before }).gains.map((g) => g.text);

describe('Rückblick', () => {
  it('zählt Sätze und Übungen, beim ersten Mal ohne Vergleich', () => {
    expect(recapOf([s('push_up', 1, 0, 8), s('push_up', 2, 0, 8), s('squat', 1, 40, 8)], {})).toEqual({ sets: 3, exercises: 2, gains: [] });
  });

  it('nennt mehr Gewicht vor mehr Wiederholungen', () => {
    expect(texts([s('squat', 1, 42.5, 6)], [s('squat', 1, 40, 10)])).toEqual(['2,5 kg mehr']);
    expect(texts([s('lunge', 1, 4, 6)], [s('lunge', 1, 0, 10)])).toEqual(['Jetzt mit 4 kg']);
  });

  it('vergleicht Wiederholungen Satz für Satz bei gleichem Gewicht', () => {
    expect(texts([s('squat', 1, 40, 9), s('squat', 2, 40, 8)], [s('squat', 1, 40, 8), s('squat', 2, 40, 8)])).toEqual(['1 Wiederholung mehr']);
    expect(texts([s('squat', 1, 40, 8), s('squat', 2, 40, 8), s('squat', 3, 40, 8)], [s('squat', 1, 40, 8), s('squat', 2, 40, 8)])).toEqual([]);
    expect(texts([s('squat', 1, 40, 9), s('squat', 2, 35, 12)], [s('squat', 1, 40, 8), s('squat', 2, 40, 8)])).toEqual([]);
    expect(texts([s('plank', 1, 0, 30)], [s('plank', 1, 0, 20)])).toEqual(['10 Sekunden mehr']);
  });

  it('lobt nicht, wenn es insgesamt weniger war', () => {
    const before = [1, 2, 3].map((n) => s('squat', n, 40, 10));
    expect(texts([s('squat', 1, 40, 12)], before)).toEqual([]);
    expect(texts([s('squat', 1, 45, 3), s('squat', 2, 35, 8), s('squat', 3, 35, 8)], before)).toEqual([]);
  });

  it('erwähnt keinen Rückschritt, keinen Schmerz und keine leichteren Tage', () => {
    expect(texts([s('squat', 1, 40, 6)], [s('squat', 1, 40, 8)])).toEqual([]);
    expect(texts([s('squat', 1, 50, 8, { painFlag: 'knee' })], [s('squat', 1, 40, 8)])).toEqual([]);
    expect(texts([s('squat', 1, 40, 9, { eased: 'lighter' })], [s('squat', 1, 40, 8)])).toEqual([]);
    expect(texts([s('squat', 1, 40, 9)], [s('squat', 1, 36, 8, { eased: 'lighter' })])).toEqual([]);
  });
});
