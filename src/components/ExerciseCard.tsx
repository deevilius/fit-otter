import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Joint, LoggedSet, PlanExercise } from '../db/types';
import { formatKg, parseNumber, shortDate } from '../lib/format';
import { JOINT } from '../lib/labels';
import { C, F, R } from '../lib/theme';
import { suggestSet } from '../lib/workout';
import { useAppStore } from '../store/useAppStore';
import { Check, Chip, IconAction, NumberWell } from './ui';

const summary = (sets: LoggedSet[]) => {
  const sameWeight = sets.every((p) => p.weightKg === sets[0].weightKg);
  return sameWeight
    ? `${formatKg(sets[0].weightKg)} kg × ${sets.map((p) => p.reps).join(', ')}`
    : sets.map((p) => `${formatKg(p.weightKg)} kg × ${p.reps}`).join(', ');
};

export function ExerciseCard({ item, count, logged, previous, openSet, onOpen, onSaved, onAddSet }: {
  item: PlanExercise;
  count: number;
  logged: LoggedSet[];
  previous: LoggedSet[];
  /** Nummer des groß geöffneten Satzes, falls er zu dieser Übung gehört. */
  openSet: number | null;
  onOpen: (setNumber: number) => void;
  onSaved: () => void;
  onAddSet: () => void;
}) {
  const [painOpen, setPainOpen] = useState(false);
  const { saveSet, setPain } = useAppStore();
  const pain = useAppStore((st) => st.pain[item.exercise.id] ?? null);
  const id = item.exercise.id;

  return (
    <View style={openSet !== null ? s.active : s.idle}>
      <View>
        <Text style={s.title}>{item.exercise.name}</Text>
        <Text style={s.support}>
          {item.replaced ? 'Heute nicht mehr geplant' : `Ziel ${item.targetSets} × ${item.targetRepsMin}–${item.targetRepsMax}${item.targetWeightKg > 0 ? `, ${formatKg(item.targetWeightKg)} kg` : ''}`}
        </Text>
        <Text style={s.support}>{previous.length ? `Zuletzt am ${shortDate(previous[0].date)}: ${summary(previous)}` : 'Zuletzt: –'}</Text>
      </View>

      <View style={s.rows}>
        {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
          const done = logged.find((l) => l.setNumber === n);
          const values = done ?? suggestSet(item, n, logged, previous);
          if (n === openSet) {
            return (
              <OpenSet key={`${n}-${item.targetWeightKg}-${item.targetRepsMin}`} item={item} number={n} done={done}
                start={values} onSaved={onSaved} />
            );
          }
          return (
            <View key={n} style={s.row}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Satz ${n} bearbeiten`} style={s.rowValues} onPress={() => onOpen(n)}>
                <Text style={s.rowNumber}>{n}</Text>
                <Text style={[s.value, !done && s.pending]}>{formatKg(values.weightKg)} kg</Text>
                <Text style={[s.value, !done && s.pending]}>{values.reps} Wdh.</Text>
                <Text style={s.rir}>RIR {done?.rir ?? '–'}</Text>
              </Pressable>
              {done ? (
                <View style={s.check} accessible accessibilityLabel="Erledigt"><Check size={20} color={C.ice} /></View>
              ) : (
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: false }} accessibilityLabel={`Satz ${n} abhaken`}
                  style={[s.check, s.checkOpen]}
                  onPress={async () => {
                    if (values.reps <= 0) return onOpen(n);
                    await saveSet({ exerciseId: id, setNumber: n, weightKg: values.weightKg, reps: values.reps, rir: null });
                    onSaved();
                  }} />
              )}
            </View>
          );
        })}
      </View>

      <View style={s.actions}>
        {!item.replaced && <IconAction label="Satz hinzufügen" icon="add" onPress={onAddSet} />}
        <IconAction label={pain ? `Schmerz: ${JOINT[pain]}` : 'Schmerz melden'} icon="warning-outline" onPress={() => setPainOpen(!painOpen)} />
      </View>
      {painOpen && (
        <View style={s.chips}>
          {(Object.keys(JOINT) as Joint[]).map((j) => (
            <Chip key={j} label={JOINT[j]} selected={pain === j}
              onPress={() => { setPain(id, pain === j ? null : j); setPainOpen(false); }} />
          ))}
        </View>
      )}
    </View>
  );
}

function OpenSet({ item, number, done, start, onSaved }: {
  item: PlanExercise; number: number; done?: LoggedSet; start: { weightKg: number; reps: number }; onSaved: () => void;
}) {
  const { saveSet, deleteSet } = useAppStore();
  const [weight, setWeight] = useState(formatKg(start.weightKg));
  const [reps, setReps] = useState(String(start.reps));
  const [rir, setRir] = useState(done?.rir != null ? String(done.rir) : '');

  const kg = parseNumber(weight);
  const repCount = parseNumber(reps);
  const rirValue = rir.trim() === '' ? null : parseNumber(rir);
  const repsOk = repCount !== null && Number.isInteger(repCount) && repCount > 0;
  const rirOk = rir.trim() === '' || (rirValue !== null && Number.isInteger(rirValue));
  const valid = kg !== null && repsOk && rirOk;

  return (
    <View style={s.open}>
      <Text style={s.openTitle}>Satz {number}</Text>
      <View style={s.pair}>
        <NumberWell label="kg" value={weight} onChange={setWeight} step={item.exercise.equipment === 'dumbbell' ? 1 : 2.5} valid={kg !== null} />
        <NumberWell label="Wdh." value={reps} onChange={setReps} step={1} min={1} valid={repsOk} />
      </View>
      <View style={s.pair}>
        <View style={s.rirWell}>
          <TextInput style={[s.rirValue, !rirOk && { color: C.problem }]} value={rir} onChangeText={setRir} inputMode="numeric" maxLength={2}
            placeholder="–" placeholderTextColor={C.ink} selectTextOnFocus maxFontSizeMultiplier={1.1} accessibilityLabel="RIR, optional" />
          <Text style={s.rirLabel} pointerEvents="none" maxFontSizeMultiplier={1.1}>RIR optional</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={done ? 'Änderung speichern' : 'Satz abhaken'}
          accessibilityState={{ disabled: !valid }} disabled={!valid}
          style={({ pressed }) => [s.confirm, (!valid || pressed) && s.dim]}
          onPress={async () => {
            if (!valid) return;
            await saveSet({ exerciseId: item.exercise.id, setNumber: number, weightKg: kg, reps: repCount, rir: rirValue });
            onSaved();
          }}>
          <Check size={28} color={C.ground} />
        </Pressable>
      </View>
      {done && (
        <Pressable accessibilityRole="button" style={s.undo} onPress={() => deleteSet(done.id)}>
          <Text style={s.undoText}>Haken entfernen</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  active: { backgroundColor: C.surface, borderRadius: R.surface, padding: 16, paddingBottom: 8, gap: 12 },
  idle: { paddingTop: 16, gap: 12 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, marginBottom: 2 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  rows: { borderBottomWidth: 1, borderBottomColor: C.rule },
  row: { height: 56, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: C.rule },
  rowValues: { flex: 1, height: 56, flexDirection: 'row', alignItems: 'center' },
  rowNumber: { width: 28, color: C.muted, fontFamily: F.number, fontSize: 20 },
  value: { width: 98, color: C.ink, fontFamily: F.number, fontSize: 24, fontVariant: ['tabular-nums'] },
  pending: { color: C.muted },
  rir: { flex: 1, color: C.muted, fontFamily: F.number, fontSize: 20 },
  check: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  checkOpen: { borderRadius: R.control, borderWidth: 2, borderColor: C.outline },
  open: { borderTopWidth: 1, borderTopColor: C.rule, paddingVertical: 12, gap: 8 },
  openTitle: { color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  pair: { flexDirection: 'row', gap: 8 },
  rirWell: { width: 96, height: 64, borderRadius: R.control, backgroundColor: C.well },
  rirValue: { position: 'absolute', left: 0, right: 0, top: 0, height: 64, padding: 0, paddingBottom: 22, color: C.ink, fontFamily: F.number, fontSize: 24, textAlign: 'center', includeFontPadding: false },
  rirLabel: { position: 'absolute', left: 0, right: 0, bottom: 6, color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  confirm: { flex: 1, height: 64, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ice },
  dim: { opacity: 0.5 },
  undo: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  undoText: { color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
});
