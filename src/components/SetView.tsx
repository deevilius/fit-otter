import { useState } from 'react';
import { GUIDES } from '../content/exercises';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { LoggedSet, PlanExercise } from '../db/types';
import { formatKg, parseNumber } from '../lib/format';
import { isHold, unitOf } from '../lib/ladders';
import { repsBeforeMore, stepKg } from '../lib/progression';
import { moodFor, setFigure, setLayout } from '../lib/taro';
import { C, F } from '../lib/theme';
import { Figure } from './Figure';
import { HoldView } from './HoldView';
import { Taro } from './Taro';
import { BigButton, BigStepper, Check, IconAction, useUsableHeight } from './ui';

/** Ein einzelner Satz mit großen Tasten. Der Aufrufer setzt `key` je Satz, damit die Vorgabe neu übernommen wird. */
export function SetView({ item, setNumber, count, logged, last, start, draft, onDraft, pain, failed, onSelect, onSave, onRemove, onDrop }: {
  item: PlanExercise;
  setNumber: number;
  count: number;
  logged: LoggedSet[];
  /** Mit diesem Satz ist die Übung geschafft. */
  last: boolean;
  start: { weightKg: number; reps: number };
  /** Schon eingetippte Werte. Sie gehen vor `start`. */
  draft: { weight: string; reps: string } | null;
  onDraft: (weight: string, reps: string) => void;
  /** Schmerz zu dieser Übung gemeldet, dann bleibt Taro weg. */
  pain: boolean;
  failed: boolean;
  onSelect: (setNumber: number) => void;
  onSave: (weightKg: number, reps: number) => Promise<void>;
  onRemove: (id: number) => Promise<void>;
  /** Nimmt einen zusätzlichen, noch offenen Satz wieder weg. */
  onDrop?: () => void;
}) {
  const { exercise } = item;
  const done = logged.find((l) => l.setNumber === setNumber);
  const [weight, setWeight] = useState(draft?.weight ?? formatKg(start.weightKg));
  const [reps, setReps] = useState(draft?.reps ?? String(start.reps));
  const [withWeight, setWithWeight] = useState(exercise.equipment !== 'bodyweight' || start.weightKg > 0 || (parseNumber(draft?.weight ?? '') ?? 0) > 0);
  const [saving, setSaving] = useState(false);
  const [holding, setHolding] = useState(false);

  // Auf kleinen Handys soll alles ohne Scrollen passen.
  const usable = useUsableHeight();
  const { compact, tight, taro } = setLayout(usable);
  const guide = GUIDES[exercise.id];
  const figure = setFigure(usable, withWeight);
  const hold = isHold(exercise.id);

  const kg = parseNumber(weight);
  const repCount = parseNumber(reps);
  const goal = item.eased ? item.targetRepsMax : repsBeforeMore(exercise, kg ?? start.weightKg, item.targetRepsMin, item.targetRepsMax);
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

  if (holding && guide) {
    return (
      <HoldView name={exercise.name} guide={guide} target={[Math.min(goal, Math.max(item.targetRepsMin, repCount ?? 0)), goal]} failed={failed} onCancel={() => setHolding(false)}
        onDone={async (seconds) => { if (kg !== null) await onSave(kg, seconds); }} />
    );
  }

  return (
    <>
      <ScrollView style={s.flex} contentContainerStyle={[s.content, compact && s.contentCompact]} keyboardShouldPersistTaps="handled">
        <Text style={[s.title, tight && s.titleTight]} accessibilityRole="header">{exercise.name}</Text>
        {guide ? (
          <View style={s.guide}>
            {figure > 0 && <Figure move={guide.move} label={`Figur macht vor: ${exercise.name}`} height={figure} />}
            <Text style={s.cue}>{guide.cue}</Text>
          </View>
        ) : taro > 0 && !pain && !failed && <View style={s.center}><Taro mood={moodFor(last ? 'lastSet' : 'set')} height={taro} /></View>}
        <View style={s.dots}>
          {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
            const checked = logged.some((l) => l.setNumber === n);
            const selected = n === setNumber;
            return (
              <Pressable key={n} accessibilityRole="button" accessibilityLabel={`Satz ${n}${checked ? ', erledigt' : ''}`} accessibilityState={{ selected }}
                onPress={() => onSelect(n)} style={({ pressed }) => [s.dot, checked && s.dotDone, selected && s.dotOn, pressed && { opacity: 0.6 }]}>
                {checked ? <Check size={20} color={selected ? C.onAccent : C.ink} />
                  : <Text style={[s.dotText, selected && { color: C.onAccent }]} maxFontSizeMultiplier={1.2}>{n}</Text>}
              </Pressable>
            );
          })}
        </View>
        {withWeight ? (
          <BigStepper compact={compact} tight={tight} name="Gewicht" unit="kg" value={weight} onChange={(v) => { setWeight(v); onDraft(v, reps); }} step={(now, up) => stepKg(exercise, now, up)} valid={kg !== null} />
        ) : <View style={s.center}><IconAction label="Zusatzgewicht" icon="add" onPress={() => setWithWeight(true)} /></View>}
        <BigStepper compact={compact} tight={tight} name={hold ? 'Sekunden' : 'Wiederholungen'} unit={hold ? 'Sekunden' : 'Mal'} value={reps}
          onChange={(v) => { setReps(v); onDraft(weight, v); }} step={hold ? 5 : 1} min={1} valid={repsOk} />
        <View style={[s.note, compact && { minHeight: 0 }]}>
          {done && !saving ? <BigButton kind="text" label="Haken entfernen" onPress={() => onRemove(done.id)} />
            : onDrop ? <BigButton kind="text" label="Satz weglassen" onPress={onDrop} />
              : (
                <Text style={s.support}>
                  {item.replaced ? 'Heute nicht mehr geplant'
                    : `Ziel: ${item.targetRepsMin === goal ? goal : `${item.targetRepsMin} bis ${goal}`} ${unitOf(exercise.id)}`}
                </Text>
              )}
        </View>
        {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      </ScrollView>
      <View style={s.footer}>
        {hold && !done && !saving && <BigButton label="Zeit starten" disabled={kg === null} onPress={() => setHolding(true)} />}
        <BigButton kind={hold && !done ? 'text' : 'primary'} label={done && !saving ? 'Ändern' : 'Geschafft'} disabled={kg === null || !repsOk} onPress={save} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 16 },
  contentCompact: { paddingVertical: 4, gap: 8 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 34, textAlign: 'center' },
  titleTight: { fontSize: 22, lineHeight: 26 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  dot: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  dotDone: { borderColor: C.surface, backgroundColor: C.surface },
  dotOn: { borderColor: C.accent, backgroundColor: C.accent },
  dotText: { color: C.ink, fontFamily: F.semi, fontSize: 22, lineHeight: 26 },
  center: { alignItems: 'center' },
  guide: { alignItems: 'center', gap: 4 },
  cue: { color: C.ink, fontFamily: F.regular, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  note: { minHeight: 48, justifyContent: 'center' },
  footer: { paddingHorizontal: 16 },
});
