import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/db/seed';
import { findTerms, readNote, wishesFrom } from '../src/lib/noteTerms';

const read = (note: string) => Object.fromEntries(readNote(note, EXERCISES).map((r) => [r.term.word, r.meaning]));

describe('Wünsche aus dem Freitext', () => {
  it.each([
    ['Mehr Rücken, kein Seitheben', { Rücken: 'more', Seitheben: 'avoid' }],
    ['Mehr Rücken, lieber Kurzhanteln, kein Kreuzheben', { Rücken: 'more', Kurzhanteln: 'more', Kreuzheben: 'avoid' }],
    ['Bitte mehr für den Rücken und ohne Maschinen', { Rücken: 'more', Maschinen: 'avoid' }],
    ['lieber am Kabelzug', { Kabelzug: 'more' }],
    ['lieber kein Kreuzheben', { Kreuzheben: 'avoid' }],
    ['Seitheben bitte weglassen', { Seitheben: 'avoid' }],
    ['Kreuzheben mag ich gar nicht', { Kreuzheben: 'avoid' }],
    ['Ich möchte gerne mehr Brust trainieren', { Brust: 'more' }],
    ['Schwerpunkt: Bauch', { Bauch: 'more' }],
    ['Mehr Rücken und kein Kreuzheben, das tut weh', { Rücken: 'other', Kreuzheben: 'avoid' }],
    ['Ohne Langhantel und Maschinen', { Langhantel: 'avoid', Maschinen: 'avoid' }],
    ['Ich habe keine Langhantel', { Langhantel: 'avoid' }],
  ])('deutet „%s“', (note, expected) => expect(read(note)).toEqual(expected));

  it.each([
    ['Mehr Rücken, Schultern und Waden', { Rücken: 'more', Schultern: 'more', Waden: 'more' }],
    ['Kein Kreuzheben und Seitheben', { Kreuzheben: 'avoid', Seitheben: 'avoid' }],
    ['Kein Kreuzheben, Rücken', { Kreuzheben: 'avoid', Rücken: 'other' }],
    ['Kein Kreuzheben, aber Rücken', { Kreuzheben: 'avoid', Rücken: 'other' }],
    ['Keine Zeit und Rücken', { Rücken: 'other' }],
  ])('überträgt den Wunsch in „%s“ nur auf eine Aufzählung', (note, expected) => expect(read(note)).toEqual(expected));

  it.each([
    'keine Klimmzüge weglassen', 'Ich kann keine Klimmzüge', 'noch nie Klimmzüge gemacht', 'nicht nur Klimmzüge', 'nicht mehr Klimmzüge', 'Klimmzüge',
    'Früher habe ich mehr Klimmzüge gemacht', 'keine Angst vor Klimmzügen', 'nicht ohne Klimmzüge', 'keine schweren Klimmzüge', 'Wenn keine Klimmzüge gehen',
  ])('lässt „%s“ offen', (note) => expect(Object.values(read(note))).toEqual(['other']));

  it.each([
    'Ich bin verspannt, besonders im Rücken', 'Ich habe Arthrose, vor allem in der Schulter', 'Ich muss besonders auf den Rücken aufpassen',
    'Ich möchte gerne meinen Rücken schonen', 'Mehr Schulter, hatte dort eine Operation', 'Mehr Schulter, die ist ausgekugelt gewesen',
    'Mehr Schultern, beim Bankdrücken zwickt die linke Schulter', 'Mehr Schulter, beim Bankdrücken tut sie weh', 'Keine Schulter, die tut weh', 'Bitte ohne Schulter, ich habe da Schmerzen',
    'Muskelkater habe ich besonders in den Beinen', 'Brauche mehr Erholung, besonders für die Beine', 'Kein Seitheben und Rücken', 'Ohne Maschinen und mit Kurzhanteln',
    'Mehr Rücken, Brust und Beine weniger', 'Ich trainiere schon mehr Brust als Rücken',
  ])('wählt bei Beschwerden und Mehrdeutigem in „%s“ den letzten Körperteil nicht vor', (note) => {
    const body = readNote(note, EXERCISES).filter((r) => r.term.exerciseIds.length === 0).at(-1)!;
    expect(['other', 'pain']).toContain(body.meaning);
  });

  it.each([
    'Ich würde gerne auf Kreuzheben verzichten', 'Ich würde gerne Kreuzheben ersetzen', 'Vor allem Kniebeugen finde ich doof', 'Ich hasse Beintraining, besonders Kniebeugen',
    'Aktuell gehen keine Klimmzüge, will sie aber lernen', 'Ich bekomme keine Klimmzüge hin', 'Leider keine Klimmzüge geschafft', 'Ohne Klimmzüge fehlt mir was',
    'Kein Kreuzheben am Montag', 'Keine Kniebeugen über 100 kg', 'Im alten Studio gab es keine Langhantel', 'Mein Bruder trainiert lieber Brust',
  ])('versteht „%s“ nicht falsch', (note) => expect(Object.values(read(note))).toEqual(['other']));

  it('stellt Schmerz über jeden Wunsch', () => {
    expect(read('Mehr Schulter, die zwickt')).toEqual({ Schulter: 'other' });
    expect(read('Mehr Beine, die Schulter zwickt')).toEqual({ Beine: 'more', Schulter: 'pain' });
    expect(read('Mehr Rücken, wegen Schulterschmerzen kein Bankdrücken')).toMatchObject({ Rücken: 'more', Schulterschmerzen: 'pain' });
    expect(read('mehr Schulter trotz Schmerzen')).toEqual({ Schulter: 'pain' });
  });

  it('hält unerwünschte Übungen aus dem Plan', () => {
    const wishes = wishesFrom(readNote('Mehr Rücken, kein Seitheben', EXERCISES), EXERCISES);
    expect(wishes.avoid).toEqual(['lateral_raise']);
    expect(wishes.focus).toEqual(['back']);
  });
});

it('versteht die Hüftbeuge als Übung, Hüfte und Hüftbeuger als Körperstelle', () => {
  const ids = (note: string) => findTerms(note, EXERCISES).map((t) => [t.exerciseIds, t.joints]);
  expect(ids('keine Hüftbeuge')).toEqual([[['hip_hinge'], []]]);
  expect(read('keine Hüftbeuge')).toEqual({ Hüftbeuge: 'avoid' });
  expect(ids('Hüftbeuger zwickt')).toEqual([[[], ['hip']]]);
});
