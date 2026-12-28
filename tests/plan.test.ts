import { describe, expect, it } from 'vitest';
import { createProposal, readNote } from '../src/ai/planCoach';
import type { Complete } from '../src/ai/types';
import { EXERCISES } from '../src/db/seed';
import type { Joint, Place } from '../src/db/types';
import { clauseOf, findTerms, meaningsFor, soundsPainful, wishesFrom, type Meaning } from '../src/lib/noteTerms';
import { exercisePool, NO_WISHES, type DayChoice, type Interview, type Minutes, type Week } from '../src/lib/planRules';

const strength = (place: Place): DayChoice => ({ kind: 'strength', place });
/** `count` Krafttage ab Montag, der Rest ist frei. */
const weekOf = (count: number, place: Place = 'gym'): Week => Array.from({ length: 7 }, (_, i) => (i < count ? strength(place) : null));
const interview = (over: Partial<Interview> = {}): Interview => ({
  goal: 'muscle', experience: 'returning', week: weekOf(3), minutes: 45, cardioMinutes: 30, joints: [], note: '', ...over,
});
const find = (id: string) => EXERCISES.find((e) => e.id === id)!;
const words = (note: string) => findTerms(note, EXERCISES).map((t) => t.word);
const read = (note: string, meaning: Meaning) => wishesFrom(findTerms(note, EXERCISES).map((term) => ({ term, meaning })), EXERCISES);

describe('Planregeln', () => {
  it('ergeben für jede Kombination einen gültigen Plan', async () => {
    for (const place of ['gym', 'dumbbells', 'none'] as Place[]) {
      for (const daysPerWeek of [1, 2, 3, 4, 5, 6]) {
        for (const minutes of [30, 45, 60, 75] as Minutes[]) {
          for (const experience of ['beginner', 'returning', 'advanced'] as const) {
            const input = interview({ week: weekOf(daysPerWeek, place), minutes, experience });
            const pool = exercisePool(EXERCISES, { ...input, place }, NO_WISHES).map((e) => e.id);
            const { plan } = await createProposal(EXERCISES, input, NO_WISHES, {}, null);
            expect(plan.days).toHaveLength(daysPerWeek);
            for (const day of plan.days) {
              const ids = day.exercises.map((e) => e.exerciseId);
              expect(new Set(ids).size, day.name).toBe(ids.length);
              expect(ids.length, `${place} ${day.name}`).toBeGreaterThanOrEqual(2);
              expect(ids.every((id) => pool.includes(id))).toBe(true);
              if (ids.length > 3) expect(ids.reduce((sum, id) => sum + find(id).avgDurationMin, 0)).toBeLessThanOrEqual(minutes + 3);
            }
          }
        }
      }
    }
  });

  it('machen aus der gewählten Woche Kraft- und Ausdauertage mit festen Wochentagen', async () => {
    const gym = strength('gym');
    const run: DayChoice = { kind: 'cardio', place: 'outside', activity: 'running' };
    const { plan, missing } = await createProposal(EXERCISES, interview({
      week: [gym, run, gym, { kind: 'cardio', place: 'home', activity: 'rower' }, run, gym, null],
    }), NO_WISHES, {}, null);
    expect(plan.name).toBe('3× Kraft, 3× Ausdauer');
    expect(plan.days.map((d) => [d.weekday, d.name, d.place, d.cardio?.minutes])).toEqual([
      [0, 'Ganzkörper A', 'gym', undefined], [1, 'Joggen', 'outside', 30], [2, 'Ganzkörper B', 'gym', undefined],
      [3, 'Rudergerät', 'home', 30], [4, 'Joggen', 'outside', 30], [5, 'Ganzkörper C', 'gym', undefined],
    ]);
    expect(missing).toEqual([]);
  });

  it('nehmen an jedem Tag nur Übungen, die am Ort möglich sind', async () => {
    const { plan } = await createProposal(EXERCISES, interview({ week: [strength('gym'), strength('none'), strength('dumbbells'), null, null, null, null] }), NO_WISHES, {}, null);
    const equipment = plan.days.map((d) => new Set(d.exercises.map((e) => find(e.exerciseId).equipment)));
    expect(equipment[0].has('machine') || equipment[0].has('barbell')).toBe(true);
    expect([...equipment[1]]).toEqual(['bodyweight']);
    expect([...equipment[2]].every((e) => e === 'dumbbell' || e === 'bodyweight')).toBe(true);
  });

  it('lassen keinen Krafttag ausfallen, wenn ihm am Ort die Übungen fehlen', async () => {
    const week = [strength('gym'), strength('gym'), strength('gym'), strength('none'), strength('gym'), null, null];
    const wishes = { ...NO_WISHES, avoid: EXERCISES.filter((e) => e.muscleGroup === 'core').map((e) => e.id) };
    const { plan } = await createProposal(EXERCISES, interview({ week, joints: ['lower_back'] }), wishes, {}, null);
    expect(plan.days.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4]);
    expect(plan.days[3].exercises.length).toBeGreaterThanOrEqual(3);
  });

  it('kommen ganz ohne Krafttage aus', async () => {
    const week: Week = [{ kind: 'cardio', place: 'outside', activity: 'walking' }, null, null, null, null, null, null];
    const { plan } = await createProposal(EXERCISES, interview({ week }), NO_WISHES, {}, null);
    expect(plan.days).toHaveLength(1);
    expect(plan.name).toBe('1× Ausdauer pro Woche');
  });

  it('schonen jedes angegebene Gelenk und nennen, was dadurch fehlt', async () => {
    for (const joint of ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle'] as Joint[]) {
      const { plan } = await createProposal(EXERCISES, interview({ joints: [joint] }), NO_WISHES, {}, null);
      for (const e of plan.days.flatMap((d) => d.exercises)) expect(find(e.exerciseId).jointStress).not.toContain(joint);
    }
    expect((await createProposal(EXERCISES, interview({ joints: ['knee'] }), NO_WISHES, {}, null)).missing).toEqual(['quads']);
  });

  it('weichen auf Ganzkörpertage aus, bevor ein Tag fast leer bleibt', async () => {
    const { plan } = await createProposal(EXERCISES, interview({ week: weekOf(5, 'dumbbells'), joints: ['shoulder'] }), NO_WISHES, {}, null);
    expect(plan.days.map((d) => d.name)).toEqual(['A', 'B', 'C', 'D', 'E'].map((x) => `Ganzkörper ${x}`));
    for (const day of plan.days) expect(day.exercises.length).toBeGreaterThanOrEqual(3);
  });

  it('geben Einsteigern keine schweren Langhantelübungen, außer sie wünschen sie sich', () => {
    const beginner = interview({ experience: 'beginner' });
    const ids = (wishes = NO_WISHES) => exercisePool(EXERCISES, { ...beginner, place: 'gym' }, wishes).map((e) => e.id);
    expect(ids()).not.toContain('deadlift');
    expect(ids({ ...NO_WISHES, exercises: ['deadlift'] })).toContain('deadlift');
  });

  it('nehmen bekannte Gewichte und trainieren nur die ersten Übungen schwer', async () => {
    const { plan } = await createProposal(EXERCISES, interview({ goal: 'strength', experience: 'advanced', minutes: 60 }), NO_WISHES, { squat: { kg: 95, setOn: '2026-12-01' } }, null);
    const all = plan.days.flatMap((d) => d.exercises);
    expect(all.find((e) => e.exerciseId === 'squat')).toMatchObject({ targetWeightKg: 95, weightSetOn: '2026-12-01' });
    for (const day of plan.days) expect(day.exercises.slice(2).every((e) => e.targetRepsMax > 6)).toBe(true);
  });

  it('rücken Schwerpunkte nach vorn und bevorzugen gewünschte Geräte', async () => {
    const wishes = read('Brust mit der Langhantel', 'more');
    const { plan } = await createProposal(EXERCISES, interview({ minutes: 30 }), wishes, {}, null);
    expect(plan.days[0].exercises[0]).toMatchObject({ exerciseId: 'bench_press', targetSets: 4 });
    expect(plan.days.every((d) => find(d.exercises[0].exerciseId).muscleGroup === 'chest')).toBe(true);
  });

  it('melden, wenn keine Übung übrig bleibt', async () => {
    const wishes = { ...NO_WISHES, avoid: EXERCISES.map((e) => e.id) };
    await expect(createProposal(EXERCISES, interview(), wishes, {}, null)).rejects.toThrow('keine Übung');
  });
});

describe('Freitext', () => {
  it('findet Muskeln, Gelenke, Geräte und Übungen', () => {
    expect(words('Mehr Po und Beine, Bankdrücken mag ich nicht')).toEqual(['Po', 'Beine', 'Bankdrücken']);
    expect(words('Rückenschmerzen, lieber Maschinen')).toEqual(['Rückenschmerzen', 'Maschinen']);
    expect(words('Schulterdrücken')).toEqual(['Schulterdrücken']);
    expect(words('Sport habe ich lange nicht gemacht, bin aber positiv')).toEqual([]);
    expect(words('Ich brauche warme Kniestrümpfe')).toEqual([]);
  });

  it('übersieht keine Kniebeschwerden und hält Drücken nicht für Rücken', () => {
    for (const note of ['Knieprobleme', 'alte Knieverletzung']) {
      const [term] = findTerms(note, EXERCISES);
      expect(term.joints, note).toEqual(['knee']);
      expect(soundsPainful(note, term), note).toBe(true);
    }
    for (const note of ['Trizepsdrücken', 'Überkopfdrücken', 'Beindrücken']) {
      expect(findTerms(note, EXERCISES).flatMap((t) => t.muscles), note).toEqual([]);
    }
    expect(findTerms('oberer Rücken', EXERCISES)[0].muscles).toEqual(['back']);
  });

  it('erkennt Schmerzwörter nur im selben Satzteil', () => {
    const painful = (note: string) => findTerms(note, EXERCISES).filter((t) => soundsPainful(note, t)).map((t) => t.word);
    expect(painful('Mein Knie ist empfindlich, Fokus Bauch')).toEqual(['Knie']);
    expect(painful('ich hab öfter Rückenschmerzen')).toEqual(['Rückenschmerzen']);
    expect(painful('Mehr Rücken')).toEqual([]);
  });

  it('trennt Satzteile, außer der Begriff steht dort allein', () => {
    const clauses = (note: string) => findTerms(note, EXERCISES).map((t) => clauseOf(note, t));
    expect(clauses('Mehr Po, Bankdrücken mag ich nicht')).toEqual(['Mehr Po', 'Bankdrücken mag ich nicht']);
    expect(clauses('Mehr Rücken, Waden')).toEqual(['Mehr Rücken', 'Mehr Rücken, Waden']);
  });

  it('macht aus bestätigten Deutungen Wünsche', () => {
    expect(read('Rücken', 'more').focus).toEqual(['back']);
    expect(read('Rücken', 'pain')).toMatchObject({ focus: [], joints: ['lower_back'], avoid: [] });
    expect(read('Kreuzheben', 'avoid').avoid).toEqual(['deadlift', 'romanian_deadlift', 'db_rdl']);
    expect(read('Bizeps', 'pain').avoid).toEqual(['biceps_curl', 'cable_curl']);
    expect(read('Rücken', 'other')).toEqual(NO_WISHES);
  });
});

describe('KI', () => {
  it('wird nur nach Begriffen gefragt, die im Text stehen', async () => {
    const asked: string[] = [];
    const complete: Complete = async (messages) => { asked.push(messages[1].content); return '{"bedeutung":"mehr trainieren"}'; };
    const readings = await readNote(complete, 'Mehr Waden, das Knie zwickt', EXERCISES);
    expect(asked).toEqual(['Text: Mehr Waden\nBegriff: Waden']);
    expect(readings.map((r) => [r.term.word, r.meaning])).toEqual([['Waden', 'more'], ['Knie', 'pain']]);
    expect(await readNote(complete, 'abends', EXERCISES)).toEqual([]);
  });

  it('darf nur erlaubte Bedeutungen liefern', async () => {
    const [knee] = await readNote(async () => '{"bedeutung":"mehr trainieren"}', 'Knie', EXERCISES);
    expect(knee.meaning).toBe('other');
    expect(meaningsFor(knee.term)).toEqual(['pain', 'other']);
  });

  it('wählt die Übungen, und die Regeln ersetzen Unpassendes und Doppeltes', async () => {
    const input = interview({ week: weekOf(4), minutes: 45 });
    const chosen = await createProposal(EXERCISES, input, NO_WISHES, {}, async (_m, schema) => {
      const { properties } = schema as { properties: Record<string, { enum: string[] }> };
      return JSON.stringify(Object.fromEntries(Object.entries(properties).map(([k, v]) => [k, v.enum.at(-1)])));
    });
    expect(chosen.byAi).toBe(true);
    for (const day of chosen.plan.days) expect(new Set(day.exercises.map((e) => e.exerciseId)).size).toBe(day.exercises.length);

    const rules = await createProposal(EXERCISES, input, NO_WISHES, {}, null);
    for (const broken of ['{"1": "Bankdr', '{"1":"Yoga"}', '[]', '']) {
      expect((await createProposal(EXERCISES, input, NO_WISHES, {}, async () => broken)).plan).toEqual(rules.plan);
    }
    expect(chosen.plan).not.toEqual(rules.plan);
  });
});
