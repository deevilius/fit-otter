import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { LoggedSet, PlanExercise } from '../db/types';
import { formatKg, parseNumber } from '../lib/format';
import { C, F } from '../lib/theme';
import { BigButton, BigStepper, Check, IconAction } from './ui';

/** Ein einzelner Satz mit großen Tasten. Der Aufrufer setzt `key` je Satz, damit die Vorgabe neu übernommen wird. */
export function SetView({ item, setNumber, count, logged, start, failed, onSelect, onSave, onRemove, onDrop }: {
  item: PlanExercise;
  setNumber: number;
  count: number;
  logged: LoggedSet[];
  start: { weightKg: number; reps: number };
  failed: boolean;
  onSelect: (setNumber: number) => void;
  onSave: (weightKg: number, reps: number) => Promise<void>;
  onRemove: (id: number) => Promise<void>;
  /** Nimmt einen zusätzlichen, noch offenen Satz wieder weg. */
  onDrop?: () => void;
}) {
  const { exercise } = item;
  const done = logged.find((l) => l.setNumber === setNumber);
  const [weight, setWeight] = useState(formatKg(start.weightKg));
  const [reps, setReps] = useState(String(start.reps));
  const [withWeight, setWithWeight] = useState(exercise.equipment !== 'bodyweight' || start.weightKg > 0);
  const [saving, setSaving] = useState(false);

  // Auf kleinen Handys soll alles ohne Scrollen passen.
  const compact = useWindowDimensions().height < 720;

  const kg = parseNumber(weight);
  const repCount = parseNumber(reps);
  const repsOk = repCount !== null && Number.isInteger(repCount) && repCount > 0;

  const save = async () => {
    if (kg === null || !repsOk) return;
    setSaving(true);
    try {
      await onSave(kg, repCount);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ScrollView style={s.flex} contentContainerStyle={[s.content, compact && s.contentCompact]} keyboardShouldPersistTaps="handled">
        <Text style={s.title} accessibilityRole="header">{exercise.name}</Text>
        <View style={s.dots}>
          {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
            const checked = logged.some((l) => l.setNumber === n);
            const selected = n === setNumber;
            return (
              <Pressable key={n} accessibilityRole="button" accessibilityLabel={`Satz ${n}${checked ? ', erledigt' : ''}`} accessibilityState={{ selected }}
                onPress={() => onSelect(n)} style={[s.dot, checked && s.dotDone, selected && s.dotOn]}>
                {checked ? <Check size={20} color={selected ? C.ink : C.ice} />
                  : <Text style={[s.dotText, selected && { color: C.ink }]} maxFontSizeMultiplier={1.2}>{n}</Text>}
              </Pressable>
            );
          })}
        </View>
        {withWeight ? (
          <BigStepper compact={compact} name="Gewicht" unit="kg" value={weight} onChange={setWeight} step={exercise.equipment === 'dumbbell' ? 1 : 2.5} valid={kg !== null} />
        ) : <View style={s.center}><IconAction label="Zusatzgewicht" icon="add" onPress={() => setWithWeight(true)} /></View>}
        <BigStepper compact={compact} name="Wiederholungen" unit="Mal" value={reps} onChange={setReps} step={1} min={1} valid={repsOk} />
        <View style={[s.note, compact && { minHeight: 0 }]}>
          {done && !saving ? <BigButton kind="text" label="Haken entfernen" onPress={() => onRemove(done.id)} />
            : onDrop ? <BigButton kind="text" label="Satz weglassen" onPress={onDrop} />
              : (
                <Text style={s.support}>
                  {item.replaced ? 'Heute nicht mehr geplant'
                    : `Ziel: ${item.targetRepsMin === item.targetRepsMax ? item.targetRepsMin : `${item.targetRepsMin} bis ${item.targetRepsMax}`} Mal`}
                </Text>
              )}
        </View>
        {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      </ScrollView>
      <View style={s.footer}>
        <BigButton label={done && !saving ? 'Ändern' : 'Geschafft'} disabled={kg === null || !repsOk} onPress={save} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 16 },
  contentCompact: { paddingVertical: 4, gap: 8 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 34, textAlign: 'center' },
  dots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  dot: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: C.rule, alignItems: 'center', justifyContent: 'center' },
  dotDone: { borderColor: C.well, backgroundColor: C.well },
  dotOn: { borderColor: C.ice },
  dotText: { color: C.muted, fontFamily: F.number, fontSize: 22, lineHeight: 26 },
  center: { alignItems: 'center' },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  note: { minHeight: 48, justifyContent: 'center' },
  footer: { paddingHorizontal: 16 },
});
