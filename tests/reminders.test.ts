import { describe, expect, it } from 'vitest';
import { longBreak, planReminders, type ReminderInput } from '../src/lib/reminders';

// Montag, 4. Januar 2027
const plan = (input: Partial<ReminderInput>) =>
  planReminders({ today: '2027-01-04', hour: 9, goal: 2, trainedDates: [], lastTrained: '2027-01-03', planCreatedOn: '2026-12-01', ...input });
const dates = (input: Partial<ReminderInput>) => plan(input).map((r) => r.date);

describe('Erinnerungen', () => {
  it('kommen erst, wenn die Woche knapp wird, und nicht mehr, wenn das Ziel nicht zu schaffen ist', () => {
    expect(dates({}).filter((d) => d <= '2027-01-10')).toEqual(['2027-01-08', '2027-01-09']);
    expect(dates({ goal: 1 }).filter((d) => d <= '2027-01-10')).toEqual(['2027-01-09', '2027-01-10']);
    expect(dates({ goal: 5 }).filter((d) => d <= '2027-01-10')).toEqual(['2027-01-05', '2027-01-06']);
  });

  it('zählen, was diese Woche schon geschafft ist', () => {
    const done = { today: '2027-01-06', lastTrained: '2027-01-06' };
    expect(dates({ ...done, trainedDates: ['2027-01-06'] }).filter((d) => d <= '2027-01-10')).toEqual(['2027-01-09', '2027-01-10']);
    expect(dates({ ...done, trainedDates: ['2027-01-04', '2027-01-06'] }).filter((d) => d <= '2027-01-10')).toEqual([]);
  });

  it('kommen heute nur vor 17 Uhr und nicht nach dem Training', () => {
    const saturday = { today: '2027-01-09', goal: 1, lastTrained: '2027-01-02' };
    expect(dates(saturday)[0]).toBe('2027-01-09');
    expect(dates({ ...saturday, hour: 17 })[0]).toBe('2027-01-10');
    expect(dates({ ...saturday, goal: 2, trainedDates: ['2027-01-09'], lastTrained: '2027-01-09' })[0]).toBe('2027-01-10');
  });

  it('hören nach zwei stillen Wochen auf', () => {
    expect(dates({})).toEqual(['2027-01-08', '2027-01-09', '2027-01-15', '2027-01-16']);
    expect(dates({ lastTrained: '2026-12-21' })).toEqual([]);
    expect(dates({ lastTrained: '2026-12-26' })).toEqual(['2027-01-08']);
    // Ein neuer Plan ist ein neuer Anfang.
    expect(dates({ lastTrained: '2026-11-01', planCreatedOn: '2027-01-04' })).toHaveLength(4);
    expect(dates({ lastTrained: null, planCreatedOn: null })).toHaveLength(4);
  });

  it('kommen höchstens einmal am Tag und machen keinen Druck', () => {
    for (const goal of [1, 2, 3, 4, 5]) {
      const list = plan({ goal });
      expect(new Set(list.map((r) => r.date)).size).toBe(list.length);
      for (const r of list) expect(r.body).toContain('Fünf Minuten zählen auch.');
    }
    expect(plan({ goal: 1 })[0].body).toContain('Ein Tag fehlt noch');
  });
});

describe('Lange Pause', () => {
  it('beginnt nach 14 Tagen', () => {
    expect(longBreak('2026-12-21', '2027-01-04')).toBe(true);
    expect(longBreak('2026-12-22', '2027-01-04')).toBe(false);
    expect(longBreak(null, '2027-01-04')).toBe(false);
  });
});
