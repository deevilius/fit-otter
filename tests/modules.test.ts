import { describe, expect, it } from 'vitest';
import { trainingStatus } from '../src/lib/modules';

describe('Kacheln der Startseite', () => {
  it('sagen, was beim Training heute ansteht', () => {
    const state = { day: { name: 'Ganzkörper A' }, resting: false, begun: false, finished: false };
    expect(trainingStatus(state)).toBe('Heute: Ganzkörper A');
    expect(trainingStatus({ ...state, begun: true })).toBe('Läuft gerade: Ganzkörper A');
    expect(trainingStatus({ ...state, begun: true, finished: true })).toBe('Geschafft: Ganzkörper A');
    expect(trainingStatus({ ...state, resting: true })).toBe('Heute ist Ruhetag');
  });
});
