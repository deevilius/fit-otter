import { describe, expect, it } from 'vitest';
import { effortOlli, finishedOlli, groundFor, moodFor, restOlli, setLayout } from '../src/lib/olli';
import { C } from '../src/lib/theme';

describe('Olli', () => {
  it('strengt sich erst beim letzten Satz an und schläft in der Pause', () => {
    expect(moodFor('set')).toBe('ready');
    expect(moodFor('lastSet')).toBe('strain');
    expect(moodFor('rest')).toBe('sleep');
  });

  it('läuft am Ausdauertag und atmet am Ruhetag durch', () => {
    expect(moodFor('cardio')).toBe('run');
    expect(moodFor('restDay')).toBe('calm');
    expect(groundFor('restDay')).toBe(C.rest);
  });

  it('jubelt nur, wenn etwas geschafft ist, nicht an einem leeren Tag', () => {
    expect(moodFor('finished')).toBe('cheer');
    expect(moodFor('empty')).toBe('ready');
    expect(groundFor('empty')).toBe(C.ground);
  });

  it('macht auf kleinen Handys den Zahlen Platz', () => {
    expect(setLayout(640)).toEqual({ compact: true, tight: true, olli: 0 });
    expect(setLayout(800)).toEqual({ compact: true, tight: false, olli: 110 });
    expect(setLayout(915)).toEqual({ compact: false, tight: false, olli: 135 });
    expect([640, 720, 915].map(restOlli)).toEqual([0, 100, 170]);
    expect([640, 720, 915].map(effortOlli)).toEqual([0, 72, 130]);
    expect([500, 640, 915].map(finishedOlli)).toEqual([0, 160, 190]);
  });
});
