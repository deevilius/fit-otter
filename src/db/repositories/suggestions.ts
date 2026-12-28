import type { Db, NewSuggestion, Suggestion } from '../types';

interface SuggestionRow { id: number; payload_json: string; reason: string; status: Suggestion['status'] }

const toSuggestion = (r: SuggestionRow): Suggestion => ({ ...JSON.parse(r.payload_json), id: r.id, reason: r.reason, status: r.status });
const payload = ({ planId, dayIndex, exerciseId, rule, basis, change }: NewSuggestion) =>
  JSON.stringify({ planId, dayIndex, exerciseId, rule, basis, change });
const key = (s: NewSuggestion) => payload(s) + s.reason;

async function getByStatus(db: Db, pending: boolean): Promise<Suggestion[]> {
  return (await db.getAllAsync<SuggestionRow>(
    `SELECT id, payload_json, reason, status FROM plan_suggestions WHERE (status = 'pending') = ? ORDER BY id`, [pending ? 1 : 0])).map(toSuggestion);
}

/** Angenommene und abgelehnte Vorschläge eines Plans. */
export async function getDecided(db: Db, planId: string): Promise<Suggestion[]> {
  return (await getByStatus(db, false)).filter((s) => s.planId === planId);
}

/** Gleicht die offenen Vorschläge mit `open` ab. Überholte verschwinden, unveränderte behalten ihre ID. */
export async function replacePending(db: Db, open: NewSuggestion[], today: string): Promise<Suggestion[]> {
  const wanted = new Map(open.map((s) => [key(s), s]));
  for (const old of await getByStatus(db, true)) {
    if (!wanted.delete(key(old))) await db.runAsync(`DELETE FROM plan_suggestions WHERE id = ? AND status = 'pending'`, [old.id]);
  }
  for (const s of wanted.values()) {
    await db.runAsync('INSERT INTO plan_suggestions (created_at, action_type, payload_json, reason) VALUES (?, ?, ?, ?)',
      [today, s.change.type, payload(s), s.reason]);
  }
  return getByStatus(db, true);
}

/** Merkt sich die Entscheidung. Annehmen ändert die Übung an diesem Trainingstag. */
export async function decide(db: Db, id: number, accept: boolean, today: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<SuggestionRow>(
      `SELECT id, payload_json, reason, status FROM plan_suggestions WHERE id = ? AND status = 'pending'`, [id]);
    if (!row) return; // schon entschieden, etwa durch doppeltes Tippen
    await db.runAsync('UPDATE plan_suggestions SET status = ? WHERE id = ?', [accept ? 'accepted' : 'rejected', id]);
    if (!accept) return;

    const { planId, dayIndex, exerciseId, change } = toSuggestion(row);
    if (change.type === 'adjust_weight') {
      await db.runAsync('UPDATE plan_exercises SET target_weight_kg = ?, weight_set_on = ? WHERE plan_id = ? AND day_index = ? AND exercise_id = ?',
        [change.toKg, today, planId, dayIndex, exerciseId]);
    } else if (change.type === 'adjust_volume') {
      await db.runAsync(
        'UPDATE plan_exercises SET target_sets = ?, target_reps_min = ?, target_reps_max = ? WHERE plan_id = ? AND day_index = ? AND exercise_id = ?',
        [change.targetSets, change.targetRepsMin, change.targetRepsMax, planId, dayIndex, exerciseId]);
    } else {
      const t = change.targets;
      await db.runAsync(
        `UPDATE plan_exercises SET exercise_id = ?, target_sets = ?, target_reps_min = ?, target_reps_max = ?, target_weight_kg = ?, weight_set_on = ?
         WHERE plan_id = ? AND day_index = ? AND exercise_id = ?`,
        [change.toExerciseId, t.targetSets, t.targetRepsMin, t.targetRepsMax, t.targetWeightKg, today, planId, dayIndex, exerciseId]);
    }
  });
}
