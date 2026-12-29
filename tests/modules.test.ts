import { EMPTY_PROFILE } from '../src/db/repositories/profile';
import { describe, expect, it } from 'vitest';
import { nutritionStatus, profileStatus, progressStatus, trainingStatus } from '../src/lib/modules';
import { EMPTY_WEEK, stepsFor, type Week } from '../src/lib/planRules';
import { birthYears, HEIGHT_CM, readWithin, WEIGHT_KG } from '../src/lib/profile';

describe('Kacheln der Startseite', () => {
  it('sagen, was beim Training heute ansteht', () => {
    const state = { day: { name: 'Ganzkörper A' }, resting: false, begun: false, finished: false };
    expect(trainingStatus(state)).toBe('Heute: Ganzkörper A');
    expect(trainingStatus({ ...state, begun: true })).toBe('Läuft gerade: Ganzkörper A');
    expect(trainingStatus({ ...state, begun: true, finished: true })).toBe('Geschafft: Ganzkörper A');
    expect(trainingStatus({ ...state, resting: true })).toBe('Heute ist Ruhetag');
  });

  it('nennen das letzte Training und die Richtwerte', () => {
    expect([null, '2026-12-29', '2026-12-28'].map((d) => progressStatus(d, '2026-12-29'))).toEqual(['Noch kein Training', 'Zuletzt heute', 'Zuletzt gestern']);
    expect(nutritionStatus({ status: 'ok', kcal: 2400, proteinG: 130, trainingKcal: 0, deficitKcal: 0, strength: true, underweight: false })).toBe('2.400 kcal, 130 g Eiweiß');
    expect(nutritionStatus({ status: 'missing', fields: ['sex'] })).toBe('Angaben fehlen');
  });

  it('zeigen das Ziel aus dem Profil', () => {
    expect(profileStatus(EMPTY_PROFILE)).toBe('Noch leer');
    expect(profileStatus({ ...EMPTY_PROFILE, joints: [] })).toBe('Ziel fehlt noch');
    expect(profileStatus({ ...EMPTY_PROFILE, goal: 'muscle' })).toBe('Muskeln aufbauen');
  });
});

describe('Zahlen im Profil', () => {
  it('gelten nur im möglichen Bereich', () => {
    expect([readWithin('80,5', WEIGHT_KG), readWithin('8', WEIGHT_KG), readWithin('', WEIGHT_KG)]).toEqual([80.5, null, null]);
    expect([readWithin('1,78', HEIGHT_CM), readWithin('178', HEIGHT_CM)]).toEqual([null, 178]);
    expect([readWithin('2027', birthYears('2026-12-29')), readWithin('1990', birthYears('2026-12-29'))]).toEqual([null, 1990]);
  });
});

describe('Fragen für einen neuen Plan', () => {
  const none = { goal: null, experience: null };
  const strength: Week = [{ kind: 'strength', place: 'gym' }, ...EMPTY_WEEK.slice(1)];
  const cardio: Week = [{ kind: 'cardio', place: 'outside', activity: 'running' }, ...EMPTY_WEEK.slice(1)];

  it('lassen weg, was im Profil steht, aber nie die Beschwerden', () => {
    expect(stepsFor(strength, none)).toEqual(['week', 'goal', 'experience', 'minutes', 'joints', 'note']);
    expect(stepsFor(strength, { goal: 'muscle', experience: null })).toEqual(['week', 'experience', 'minutes', 'joints', 'note']);
    expect(stepsFor(strength, { goal: 'muscle', experience: 'advanced' })).toEqual(['week', 'minutes', 'joints', 'note']);
  });

  it('bleiben ohne Krafttag bei der Dauer', () => {
    expect(stepsFor(cardio, none)).toEqual(['week', 'cardioMinutes']);
  });
});
