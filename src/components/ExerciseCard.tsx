import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Joint, LoggedSet, PlanExercise } from '../db/types';
import { formatKg, parseNumber, shortDate } from '../lib/format';
import { JOINT } from '../lib/labels';
import { C } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';
import { Card, Chip } from './ui';

export const targetText = (p: PlanExercise) =>
  `${p.targetSets} × ${p.targetRepsMin}–${p.targetRepsMax}${p.targetWeightKg > 0 ? ` · ${formatKg(p.targetWeightKg)} kg` : ''}`;

export function ExerciseCard({ item, logged, previous }: { item: PlanExercise; logged: LoggedSet[]; previous: LoggedSet[] }) {
  const [extraSets, setExtraSets] = useState(0);
  const [painOpen, setPainOpen] = useState(false);
  const pain = useAppStore((st) => st.pain[item.exercise.id] ?? null);
  const setPain = useAppStore((st) => st.setPain);

  const highest = Math.max(0, ...logged.map((l) => l.setNumber));
  const count = Math.max(item.targetSets + extraSets, highest);

  return (
    <Card>
      <View style={s.head}>
        <View style={s.flex}>
          <Text style={s.title}>{item.exercise.name}</Text>
          <Text style={s.muted}>Ziel {targetText(item)}</Text>
          {previous.length > 0 && (
            <Text style={s.muted}>
              Zuletzt am {shortDate(previous[0].date)}: {previous.map((p) => `${formatKg(p.weightKg)} kg × ${p.reps}`).join(', ')}
            </Text>
          )}
        </View>
        {logged.length >= item.targetSets && <Ionicons name="checkmark-circle" size={26} color={C.accent} accessibilityLabel="Übung erledigt" />}
      </View>

      <View style={s.row}>
        <Text style={[s.label, s.number]}>Satz</Text>
        <Text style={[s.label, s.flex]}>kg</Text>
        <Text style={[s.label, s.flex]}>Wdh.</Text>
        <Text style={[s.label, s.flex]}>RIR</Text>
        <View style={s.check} />
      </View>
      {Array.from({ length: count }, (_, i) => (
        <SetRow key={i} number={i + 1} item={item} logged={logged.find((l) => l.setNumber === i + 1)}
          suggestion={previous[i] ?? previous.at(-1)} />
      ))}

      <View style={s.actions}>
        <Pressable accessibilityRole="button" style={s.link} onPress={() => setExtraSets(count - item.targetSets + 1)}>
          <Text style={s.linkText}>+ Satz</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={s.link} onPress={() => setPainOpen(!painOpen)}>
          <Text style={[s.linkText, { color: pain ? C.danger : C.muted }]}>{pain ? `Schmerz: ${JOINT[pain]}` : 'Schmerz melden'}</Text>
        </Pressable>
      </View>
      {painOpen && (
        <View style={s.chips}>
          {(Object.keys(JOINT) as Joint[]).map((j) => (
            <Chip key={j} label={JOINT[j]} selected={pain === j}
              onPress={() => { setPain(item.exercise.id, pain === j ? null : j); setPainOpen(false); }} />
          ))}
        </View>
      )}
    </Card>
  );
}

function SetRow({ number, item, logged, suggestion }: {
  number: number; item: PlanExercise; logged?: LoggedSet; suggestion?: LoggedSet;
}) {
  const saveSet = useAppStore((st) => st.saveSet);
  const deleteSet = useAppStore((st) => st.deleteSet);
  const start = logged ?? suggestion;
  const [weight, setWeight] = useState(formatKg(start?.weightKg ?? item.targetWeightKg));
  const [reps, setReps] = useState(String(start?.reps ?? item.targetRepsMin));
  const [rir, setRir] = useState(logged?.rir != null ? String(logged.rir) : '');

  const kg = parseNumber(weight);
  const repCount = parseNumber(reps);
  const rirValue = rir.trim() === '' ? null : parseNumber(rir);
  const repsOk = repCount !== null && Number.isInteger(repCount) && repCount > 0;
  const rirOk = rir.trim() === '' || (rirValue !== null && Number.isInteger(rirValue));
  const valid = kg !== null && repsOk && rirOk;

  const save = () => {
    if (valid) saveSet({ exerciseId: item.exercise.id, setNumber: number, weightKg: kg, reps: repCount, rir: rirValue });
  };
  // Ein schon abgehakter Satz übernimmt Korrekturen beim Verlassen des Feldes.
  const onBlur = () => { if (logged) save(); };
  const input = (ok: boolean) => [s.input, s.flex, logged && s.inputDone, !ok && s.inputBad];

  return (
    <View style={s.row}>
      <Text style={[s.number, s.numberText]}>{number}</Text>
      <TextInput style={input(kg !== null)} value={weight} onChangeText={setWeight} onBlur={onBlur} inputMode="decimal"
        selectTextOnFocus accessibilityLabel={`Satz ${number} Gewicht in Kilogramm`} />
      <TextInput style={input(repsOk)} value={reps} onChangeText={setReps} onBlur={onBlur} inputMode="numeric"
        selectTextOnFocus accessibilityLabel={`Satz ${number} Wiederholungen`} />
      <TextInput style={input(rirOk)} value={rir} onChangeText={setRir} onBlur={onBlur} inputMode="numeric" placeholder="–"
        placeholderTextColor={C.muted} selectTextOnFocus accessibilityLabel={`Satz ${number} Wiederholungen in Reserve`} />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!logged, disabled: !logged && !valid }}
        accessibilityLabel={`Satz ${number} erledigt`} disabled={!logged && !valid}
        onPress={() => (logged ? deleteSet(logged.id) : save())} style={[s.check, s.checkBox, logged && s.checkOn, !logged && !valid && s.dim]}>
        <Ionicons name="checkmark" size={24} color={logged ? C.onAccent : C.muted} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', gap: 12 },
  title: { color: C.text, fontSize: 18, fontWeight: '700', marginBottom: 2 },
  muted: { color: C.muted, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: C.muted, fontSize: 12, textAlign: 'center' },
  number: { width: 30, textAlign: 'center' },
  numberText: { color: C.muted, fontSize: 16, fontWeight: '700' },
  input: { height: 48, borderRadius: 10, backgroundColor: C.raised, color: C.text, fontSize: 18, fontWeight: '600', textAlign: 'center', borderWidth: 1, borderColor: C.raised, padding: 0 },
  inputDone: { backgroundColor: C.card, borderColor: C.line },
  inputBad: { borderColor: C.danger },
  check: { width: 48 },
  checkBox: { height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised },
  checkOn: { backgroundColor: C.accent },
  dim: { opacity: 0.4 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { color: C.accent, fontSize: 15, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
