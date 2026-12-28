import { describe, expect, it } from 'vitest';
import { effortKlotz, finishedKlotz, groundFor, moodFor, restKlotz, setLayout } from '../src/lib/klotz';
import { C } from '../src/lib/theme';

describe('Klotz', () => {
  it('strengt sich erst beim letzten Satz an und schläft in der Pause', () => {
    expect(moodFor('set')).toBe('ready');
    expect(moodFor('lastSet')).toBe('strain');
    expect(moodFor('rest')).toBe('sleep');
  });

  it('jubelt nur, wenn etwas geschafft ist, nicht an einem leeren Tag', () => {
    expect(moodFor('finished')).toBe('cheer');
    expect(moodFor('empty')).toBe('ready');
    expect(groundFor('empty')).toBe(C.ground);
  });

  it('macht auf kleinen Handys den Zahlen Platz', () => {
    expect(setLayout(640)).toEqual({ compact: true, tight: true, klotz: 0 });
    expect(setLayout(800)).toEqual({ compact: true, tight: false, klotz: 110 });
    expect(setLayout(915)).toEqual({ compact: false, tight: false, klotz: 135 });
    expect([640, 720, 915].map(restKlotz)).toEqual([0, 100, 170]);
    expect([640, 720, 915].map(effortKlotz)).toEqual([0, 72, 130]);
    expect([500, 640, 915].map(finishedKlotz)).toEqual([0, 160, 190]);
  });
});
