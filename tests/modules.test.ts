import { describe, expect, it } from 'vitest';
import { homeMoment, nutritionStatus, progressStatus, startAction, trainingDetail, trainingStatus } from '../src/lib/modules';
import { birthYears, HEIGHT_CM, readWithin, WEIGHT_KG } from '../src/lib/profile';

describe('Startknopf', () => {
  it('führt ins Training, solange heute etwas offen ist', () => {
    expect(startAction({ begun: false, finished: false, empty: false })).toBe('Training starten');
    expect(startAction({ begun: true, finished: false, empty: false })).toBe('Training fortsetzen');
    expect(startAction({ begun: true, finished: true, empty: false })).toBeNull();
    expect(startAction({ begun: false, finished: false, empty: true })).toBeNull();
  });
});

describe('Startseite', () => {
  const day = { begun: false, finished: false, empty: false, afterStrength: false, chosen: false, trainedToday: false };

  it('bietet an, was zum Tag passt', () => {
    expect(homeMoment(day)).toBe('start');
    expect(homeMoment({ ...day, begun: true, trainedToday: true })).toBe('resume');
    expect(homeMoment({ ...day, begun: true, finished: true, trainedToday: true })).toBe('done');
    expect(homeMoment({ ...day, afterStrength: true })).toBe('rest');
    expect(homeMoment({ ...day, afterStrength: true, trainedToday: true })).toBe('walked');
    expect(homeMoment({ ...day, afterStrength: true, begun: true, trainedToday: true })).toBe('resume');
    expect(homeMoment({ ...day, trainedToday: true })).toBe('start');
    expect(homeMoment({ ...day, afterStrength: true, chosen: true })).toBe('start');
    expect(homeMoment({ ...day, empty: true, afterStrength: true })).toBe('none');
  });

  it('sagt, was einen erwartet', () => {
    const facts = { minutes: 21, place: 'Zu Hause', done: 2, total: 8 };
    expect(trainingDetail('start', facts)).toBe('ca. 21 Min., Zu Hause');
    expect(trainingDetail('start', { ...facts, place: null })).toBe('ca. 21 Min.');
    expect(trainingDetail('resume', facts)).toBe('2 von 8 Sätzen geschafft');
    expect(trainingDetail('resume', { ...facts, done: 0, total: 0 })).toBeNull();
    expect(trainingDetail('rest', facts)).toBeNull();
  });
});

describe('Kacheln der Startseite', () => {
  it('sagen, was beim Training heute ansteht', () => {
    const state = { day: { name: 'Ganzkörper A' }, resting: false, begun: false, finished: false };
    expect(trainingStatus(state)).toBe('Heute: Ganzkörper A');
    expect(trainingStatus({ ...state, begun: true })).toBe('Läuft gerade: Ganzkörper A');
    expect(trainingStatus({ ...state, begun: true, finished: true })).toBe('Geschafft: Ganzkörper A');
    expect(trainingStatus({ ...state, resting: true })).toBe('Heute darf Pause sein');
  });

  it('nennen das letzte Training und die Richtwerte', () => {
    expect([null, '2026-12-29', '2026-12-28'].map((d) => progressStatus(d, '2026-12-29'))).toEqual(['Noch kein Training', 'Zuletzt heute', 'Zuletzt gestern']);
    expect(nutritionStatus({ status: 'ok', kcal: 2400, proteinG: 130, trainingKcal: 0, deficitKcal: 0, strength: true, underweight: false })).toBe('2.400 kcal, 130 g Eiweiß');
    expect(nutritionStatus({ status: 'missing', fields: ['sex'] })).toBe('Angaben fehlen');
  });
});

describe('Zahlen im Profil', () => {
  it('gelten nur im möglichen Bereich', () => {
    expect([readWithin('80,5', WEIGHT_KG), readWithin('8', WEIGHT_KG), readWithin('', WEIGHT_KG)]).toEqual([80.5, null, null]);
    expect([readWithin('1,78', HEIGHT_CM), readWithin('178', HEIGHT_CM)]).toEqual([null, 178]);
    expect([readWithin('2027', birthYears('2026-12-29')), readWithin('1990', birthYears('2026-12-29'))]).toEqual([null, 1990]);
  });
});
