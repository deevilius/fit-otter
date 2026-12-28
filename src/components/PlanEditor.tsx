import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Exercise, PlanDay, PlanExercise } from '../db/types';
import { formatKg, parseNumber } from '../lib/format';
import { EQUIPMENT, MUSCLE } from '../lib/labels';
import { C } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';
import { Button } from './ui';

/** Bearbeitet eine geplante Übung oder legt eine neue an (item = null). */
export function PlanEditor({ day, item, onClose }: { day: PlanDay; item: PlanExercise | null; onClose: () => void }) {
  const { exercises, savePlanExercise, addPlanExercise, removePlanExercise } = useAppStore();
  const insets = useSafeAreaInsets();
  const [exercise, setExercise] = useState<Exercise | null>(item?.exercise ?? null);
  const [picking, setPicking] = useState(item === null);
  const [sets, setSets] = useState(String(item?.targetSets ?? 3));
  const [min, setMin] = useState(String(item?.targetRepsMin ?? 8));
  const [max, setMax] = useState(String(item?.targetRepsMax ?? 12));
  const [weight, setWeight] = useState(formatKg(item?.targetWeightKg ?? 0));

  const [nSets, nMin, nMax, kg] = [sets, min, max, weight].map(parseNumber);
  const whole = (n: number | null): n is number => n !== null && Number.isInteger(n) && n > 0;
  const problem = !whole(nSets) || nSets > 10 ? 'Sätze: 1 bis 10.'
    : !whole(nMin) || !whole(nMax) || nMin > nMax ? 'Wiederholungen: „von“ darf nicht größer als „bis“ sein.'
      : kg === null ? 'Gewicht bitte als Zahl eingeben.' : null;

  const save = async () => {
    if (!exercise || !whole(nSets) || !whole(nMin) || !whole(nMax) || kg === null || problem) return;
    const targets = { targetSets: nSets, targetRepsMin: nMin, targetRepsMax: nMax, targetWeightKg: kg };
    if (item) await savePlanExercise(item.id, exercise.id, targets);
    else await addPlanExercise(day.dayIndex, exercise.id, targets);
    onClose();
  };

  const used = new Set(day.exercises.map((e) => e.exercise.id));
  const free = exercises.filter((e) => !used.has(e.id));
  const alternatives = free.filter((e) => item?.exercise.alternatives.includes(e.id));
  const others = free.filter((e) => !alternatives.includes(e));

  const option = (e: Exercise) => (
    <Pressable key={e.id} accessibilityRole="button" style={s.option}
      onPress={() => {
        // Das alte Gewicht passt nicht zur neuen Übung.
        if (e.id !== exercise?.id) setWeight('0');
        setExercise(e);
        setPicking(false);
      }}>
      <Text style={s.optionName}>{e.name}</Text>
      <Text style={s.muted}>{MUSCLE[e.muscleGroup]} · {EQUIPMENT[e.equipment]}</Text>
    </Pressable>
  );
  const field = (label: string, value: string, onChange: (t: string) => void) => (
    <View style={s.field}>
      <Text style={s.muted}>{label}</Text>
      <TextInput style={s.input} value={value} onChangeText={onChange} inputMode="decimal" selectTextOnFocus accessibilityLabel={label} />
    </View>
  );

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={s.screen}>
        <ScrollView keyboardShouldPersistTaps="handled"
          contentContainerStyle={[s.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
          <Text style={s.muted}>{day.name}</Text>
          <Text style={s.title}>{picking ? 'Übung wählen' : exercise?.name}</Text>
          {picking ? (
            <>
              {alternatives.length > 0 && <Text style={s.section}>Passender Ersatz</Text>}
              {alternatives.map(option)}
              {alternatives.length > 0 && <Text style={s.section}>Alle Übungen</Text>}
              {others.map(option)}
            </>
          ) : (
            <>
              <Button kind="quiet" label="Andere Übung wählen" onPress={() => setPicking(true)} />
              <View style={s.fields}>{field('Sätze', sets, setSets)}{field('Gewicht in kg', weight, setWeight)}</View>
              <View style={s.fields}>{field('Wdh. von', min, setMin)}{field('Wdh. bis', max, setMax)}</View>
              {problem && <Text style={s.problem}>{problem}</Text>}
              <Button label="Speichern" onPress={save} disabled={!!problem} />
              {item && (
                <Button kind="danger" label="Aus dem Plan entfernen"
                  onPress={async () => { await removePlanExercise(item.id); onClose(); }} />
              )}
            </>
          )}
          <Button kind="quiet" label="Abbrechen" onPress={onClose} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12 },
  title: { color: C.text, fontSize: 26, fontWeight: '800', marginBottom: 8 },
  section: { color: C.text, fontSize: 16, fontWeight: '700', marginTop: 8 },
  muted: { color: C.muted, fontSize: 14 },
  option: { backgroundColor: C.card, borderRadius: 12, padding: 14, gap: 2 },
  optionName: { color: C.text, fontSize: 16, fontWeight: '600' },
  fields: { flexDirection: 'row', gap: 12 },
  field: { flex: 1, minWidth: 0, gap: 6 },
  input: { height: 52, borderRadius: 12, backgroundColor: C.raised, color: C.text, fontSize: 20, fontWeight: '600', textAlign: 'center' },
  problem: { color: C.danger, fontSize: 14 },
});
