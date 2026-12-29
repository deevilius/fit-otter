import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/db/seed';
import type { LoggedSet } from '../src/db/types';
import { exerciseProgress, nearest, placePoints } from '../src/lib/progress';

let id = 0;
const log = (exerciseId: string, date: string, weightKg: number, reps = 8): LoggedSet =>
  ({ id: ++id, date, planId: 'p', dayIndex: 0, exerciseId, setNumber: id, weightKg, reps, rir: null, painFlag: null });

describe('Verlauf je Übung', () => {
  it('nimmt den besten Satz je Tag, zuletzt trainierte Übung zuerst', () => {
    const result = exerciseProgress([
      log('squat', '2026-12-20', 60), log('squat', '2026-12-20', 70), log('squat', '2026-12-22', 65), log('bench_press', '2026-12-24', 40),
    ], EXERCISES);
    expect(result.map((r) => r.id)).toEqual(['bench_press', 'squat']);
    expect(result[1]).toMatchObject({ unit: 'kg', points: [{ date: '2026-12-20', value: 70 }, { date: '2026-12-22', value: 65 }] });
  });

  it('zählt ohne Gewicht die Wiederholungen und übergeht unbekannte Übungen', () => {
    const result = exerciseProgress([log('push_up', '2026-12-20', 0, 12), log('push_up', '2026-12-20', 0, 15), log('weg', '2026-12-20', 5)], EXERCISES);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ unit: 'reps', points: [{ date: '2026-12-20', value: 15 }] });
  });
});

describe('Kurve', () => {
  it('hält den echten Abstand der Tage ein', () => {
    const points = [{ date: '2026-12-21', value: 10 }, { date: '2026-12-22', value: 20 }, { date: '2026-12-31', value: 15 }];
    expect(placePoints(points)).toEqual([{ x: 0, y: 0 }, { x: 0.1, y: 1 }, { x: 1, y: 0.5 }]);
    expect(nearest(placePoints(points), 0.2)).toBe(1);
    expect(nearest(placePoints(points), 0.9)).toBe(2);
  });

  it('legt gleiche Werte und einen einzelnen Punkt in die Mitte', () => {
    expect(placePoints([{ date: '2026-12-21', value: 10 }])).toEqual([{ x: 0.5, y: 0.5 }]);
    expect(placePoints([{ date: '2026-12-21', value: 5 }, { date: '2026-12-22', value: 5 }]).map((p) => p.y)).toEqual([0.5, 0.5]);
    expect(placePoints([])).toEqual([]);
  });
});
