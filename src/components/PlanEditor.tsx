import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Exercise, PlanDay, PlanExercise } from '../db/types';
import { formatKg, parseNumber } from '../lib/format';
import { ownDumbbells, withDumbbells } from '../lib/dumbbells';
import { EQUIPMENT, MUSCLE } from '../lib/labels';
import { isHold, sameCount, usualReps } from '../lib/ladders';
import { fitsPlace, strengthPlace } from '../lib/planRules';
import { fitKg, repsBeforeMore } from '../lib/progression';
import { C, F, R } from '../lib/theme';
import { useStorePart } from '../store/useAppStore';
import { ExerciseThumb } from './ExerciseThumb';
import { Button, NumberWell } from './ui';

const whole = (n: number | null): n is number => n !== null && Number.isInteger(n) && n > 0;

/** Bearbeitet eine geplante Übung oder legt eine neue an (item = null). */
export function PlanEditor({ day, item, onClose }: { day: PlanDay; item: PlanExercise | null; onClose: () => void }) {
  const { exercises, profile, savePlanExercise, addPlanExercise, removePlanExercise } = useStorePart('exercises', 'profile', 'savePlanExercise', 'addPlanExercise', 'removePlanExercise');
  const insets = useSafeAreaInsets();
  const [exercise, setExercise] = useState<Exercise | null>(item?.exercise ?? null);
  const [picking, setPicking] = useState(item === null);
  const [sets, setSets] = useState(String(item?.targetSets ?? 3));
  const [min, setMin] = useState(String(item?.targetRepsMin ?? 8));
  const [max, setMax] = useState(String(item?.targetRepsMax ?? 12));
  const [weight, setWeight] = useState(formatKg(item?.targetWeightKg ?? 0));

  const place = strengthPlace(day);
  const [nSets, nMin, nMax, kg] = [sets, min, max, weight].map(parseNumber);
  const hold = !!exercise && isHold(exercise.id);
  const unit = hold ? 'Sek.' : 'Wdh.';
  const setsOk = whole(nSets) && nSets <= 10;
  const repsOk = whole(nMin) && whole(nMax) && nMin <= nMax;
  const problem = !setsOk ? 'Bitte 1 bis 10 Sätze eingeben.'
    : !repsOk ? `„${unit} von“ darf nicht größer als „${unit} bis“ sein.`
      : kg === null ? 'Bitte ein Gewicht eingeben.' : null;

  // Dasselbe obere Ziel wie im Training.
  const own = exercise && withDumbbells([exercise], place, ownDumbbells(profile))[0];
  const usedKg = own && kg !== null ? fitKg(own, kg) : 0;
  const goal = own && !problem ? repsBeforeMore(own, usedKg, nMin!, nMax!) : null;

  const save = async () => {
    if (!exercise || !whole(nSets) || !whole(nMin) || !whole(nMax) || kg === null || problem) return;
    const targets = { targetSets: nSets, targetRepsMin: nMin, targetRepsMax: nMax, targetWeightKg: kg };
    if (item) await savePlanExercise(item.id, exercise.id, targets);
    else await addPlanExercise(day.dayIndex, exercise.id, targets);
    onClose();
  };

  const used = new Set(day.exercises.map((e) => e.exercise.id));
  const free = exercises.filter((e) => !used.has(e.id));
  const alternatives = free.filter((e) => item?.exercise.alternatives.includes(e.id) && (!place || fitsPlace(e, place)));
  const others = free.filter((e) => !alternatives.includes(e));

  const option = (e: Exercise) => (
    <Pressable key={e.id} accessibilityRole="button" style={({ pressed }) => [s.option, pressed && { backgroundColor: C.well }]}
      onPress={() => {
        // Das alte Gewicht passt nicht zur neuen Übung.
        if (e.id !== exercise?.id) setWeight('0');
        // Sekunden und Wiederholungen lassen sich nicht übertragen.
        if (exercise ? !sameCount(exercise, e) : isHold(e.id)) {
          const [from, to] = usualReps(e);
          setMin(String(from));
          setMax(String(to));
        }
        setExercise(e);
        setPicking(false);
      }}>
      <ExerciseThumb id={e.id} />
      <View style={s.flex}>
        <Text style={s.name}>{e.name}</Text>
        <Text style={s.small}>{MUSCLE[e.muscleGroup]} · {EQUIPMENT[e.equipment]}</Text>
      </View>
    </Pressable>
  );

  // Aus der Übungsauswahl geht es zurück zu den Zielwerten, wenn schon eine Übung gewählt ist.
  const back = () => (picking && exercise ? setPicking(false) : onClose());

  return (
    <Modal animationType="slide" onRequestClose={back} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={s.screen}>
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <View style={s.flex}>
            <Text style={s.small}>{day.name}</Text>
            <Text style={s.title}>{picking ? 'Übung wählen' : exercise?.name}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Schließen" style={s.close} onPress={back}>
            <Ionicons name="close" size={26} color={C.ink} />
          </Pressable>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, picking && { paddingBottom: insets.bottom + 24 }]}>
          {picking ? (
            <>
              {alternatives.length > 0 && <Text style={s.section}>Passender Ersatz</Text>}
              {alternatives.length > 0 && <View style={s.list}>{alternatives.map(option)}</View>}
              {alternatives.length > 0 && <Text style={s.section}>Alle Übungen</Text>}
              <View style={s.list}>{others.map(option)}</View>
            </>
          ) : exercise && (
            <>
              <View style={s.exercise}>
                <View style={s.flex}>
                  <Text style={s.name}>{MUSCLE[exercise.muscleGroup]}</Text>
                  <Text style={s.small}>{EQUIPMENT[exercise.equipment]}</Text>
                </View>
                <Pressable accessibilityRole="button" style={s.swap} onPress={() => setPicking(true)}>
                  <Text style={s.swapText}>Übung tauschen</Text>
                </Pressable>
              </View>
              <View style={s.wells}>
                <View style={s.pair}>
                  <NumberWell label="kg" value={weight} onChange={setWeight} step={exercise.equipment === 'dumbbell' ? 1 : 2.5} valid={kg !== null} />
                  <NumberWell label="Sätze" value={sets} onChange={setSets} step={1} min={1} valid={setsOk} />
                </View>
                <View style={s.pair}>
                  <NumberWell label={`${unit} von`} value={min} onChange={setMin} step={hold ? 5 : 1} min={1} valid={repsOk} />
                  <NumberWell label={`${unit} bis`} value={max} onChange={setMax} step={hold ? 5 : 1} min={1} valid={repsOk} />
                </View>
              </View>
            </>
          )}
        </ScrollView>

        {!picking && (
          <View style={[s.footer, { paddingBottom: insets.bottom + 8 }]}>
            {problem ? <Text style={s.problem}>{problem}</Text>
              : goal !== null && nMax !== null && goal > nMax && <Text style={s.small}>Im Training sind es mit {formatKg(usedKg)} kg bis {goal} Wiederholungen. Der nächste Schritt beim Gewicht ist groß, dafür sammelst du vorher mehr.</Text>}
            <Button label="Speichern" onPress={save} disabled={!!problem} />
            {item && (
              <Button kind="text" label="Aus dem Plan entfernen" onPress={async () => { await removePlanExercise(item.id); onClose(); }} />
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  close: { width: 48, height: 48, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  content: { paddingHorizontal: 16, gap: 16 },
  section: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  list: { backgroundColor: C.surface, borderRadius: R.surface, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.rule },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surface, borderRadius: R.surface, paddingLeft: 16, padding: 8 },
  swap: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, borderRadius: R.control, backgroundColor: C.well },
  swapText: { color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  wells: { backgroundColor: C.surface, borderRadius: R.surface, padding: 16, gap: 8 },
  pair: { flexDirection: 'row', gap: 8 },
  footer: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  problem: { color: C.problem, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
});
