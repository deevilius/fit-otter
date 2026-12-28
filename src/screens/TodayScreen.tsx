import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayCoach } from '../components/DayCoach';
import { ExerciseCard } from '../components/ExerciseCard';
import { IconAction } from '../components/ui';
import type { Plan, PlanDay } from '../db/types';
import { longDate } from '../lib/format';
import { C, F, R } from '../lib/theme';
import { dayProgress, nextOpenSet, setCount, setsOf, type SetRef } from '../lib/workout';
import { useAppStore, useToday } from '../store/useAppStore';

export default function TodayScreen() {
  const { plan, today, dayIndex, changes } = useAppStore();
  const day = useToday();
  const [coaching, setCoaching] = useState(false);
  const planned = plan?.days.find((d) => d.dayIndex === dayIndex);
  if (!plan || !day || !planned) return null;
  return (
    <>
      {/* Beim Wechsel von Plan, Datum oder Trainingstag und nach einer Anpassung beginnt die Auswahl von vorn. */}
      <Workout key={`${plan.id}-${today}-${dayIndex}-${changes.length}`} plan={plan} planned={planned} day={day} onCoach={() => setCoaching(true)} />
      {coaching && <DayCoach planned={planned} onClose={() => setCoaching(false)} />}
    </>
  );
}

function Workout({ plan, planned, day, onCoach }: { plan: Plan; planned: PlanDay; day: PlanDay; onCoach: () => void }) {
  const { today, sets, previous, changes, selectDay, resetDay } = useAppStore();
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState<SetRef | null>(null);
  const [current, setCurrent] = useState<string>();
  const [extra, setExtra] = useState<Record<string, number>>({});
  const scroll = useRef<ScrollViewInstance>(null);
  const positions = useRef<Record<string, number>>({});

  const open = chosen ?? nextOpenSet(day.exercises, sets, extra, current);
  const openExercise = open?.exerciseId;

  // Wechselt die aktive Übung, rückt sie nach oben.
  const shown = useRef(openExercise);
  useEffect(() => {
    if (!openExercise || shown.current === openExercise) return;
    shown.current = openExercise;
    const timer = setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, (positions.current[openExercise] ?? 0) - 12), animated: true }), 80);
    return () => clearTimeout(timer);
  }, [openExercise]);

  const doneOf = (id: string, target: number) => Math.min(target, setsOf(sets, id).length);
  const { done, total, minutes } = dayProgress(day.exercises, sets);

  return (
    <KeyboardAvoidingView behavior="padding" style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        <View>
          <Text style={s.date}>{longDate(today)}</Text>
          <Text style={s.title}>{day.name}</Text>
        </View>
        <View style={s.progress}>
          <View style={s.between}>
            <Text style={[s.support, { color: C.ink }]}>{done} von {total} Sätzen</Text>
            <Text style={s.support}>ca. {minutes} Min.</Text>
          </View>
          <View style={s.track}>
            {day.exercises.map((e) => (
              <View key={e.id} style={[s.group, { flex: e.targetSets }]}>
                {Array.from({ length: e.targetSets }, (_, i) => (
                  <View key={i} style={[s.segment, i < doneOf(e.exercise.id, e.targetSets) && { backgroundColor: C.ice }]} />
                ))}
              </View>
            ))}
          </View>
        </View>
      </View>

      <ScrollView ref={scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.days}>
          {plan.days.map((d, i) => {
            const selected = d.dayIndex === day.dayIndex;
            return (
              <Pressable key={d.dayIndex} accessibilityRole="button" accessibilityLabel={d.name} accessibilityState={{ selected }}
                style={[s.day, selected && { backgroundColor: C.well }]} onPress={() => selectDay(d.dayIndex)}>
                <Text style={[s.dayText, selected && { color: C.ice }]}>{d.name.startsWith('Ganzkörper ') ? d.name.replace('Ganzkörper ', 'Tag ') : `Tag ${i + 1}`}</Text>
              </Pressable>
            );
          })}
        </View>
        {planned.exercises.length > 0 && (
          <View style={s.coach}>
            <IconAction label="Heute anpassen" icon="options-outline" onPress={onCoach} />
            {changes.length > 0 && <IconAction label="Zurücksetzen" icon="arrow-undo-outline" onPress={resetDay} />}
          </View>
        )}
        {changes.length > 0 && <Text style={s.support}>Das Training ist für heute angepasst. Dein Plan bleibt unverändert.</Text>}
        {planned.exercises.length === 0 && <Text style={s.support}>Für diesen Tag sind keine Übungen geplant. Füge im Plan welche hinzu.</Text>}
        {planned.exercises.length > 0 && day.exercises.length === 0 && <Text style={s.support}>Für heute ist keine Übung übrig. Ein anderer Trainingstag passt vielleicht besser.</Text>}
        {day.exercises.length > 0 && !open && <Text style={s.finished}>Alle Sätze sind erledigt.</Text>}
        {day.exercises.map((item) => {
          const id = item.exercise.id;
          const count = setCount(item, sets, extra[id] ?? 0);
          return (
            <View key={`${item.id}-${id}`} onLayout={(e) => { positions.current[id] = e.nativeEvent.layout.y; }}>
              <ExerciseCard item={item} count={count} logged={setsOf(sets, id)} previous={previous[id] ?? []}
                openSet={openExercise === id ? open!.setNumber : null}
                onOpen={(setNumber) => { setChosen({ exerciseId: id, setNumber }); setCurrent(id); }}
                onSaved={() => { setChosen(null); setCurrent(id); }}
                onAddSet={() => {
                  setExtra({ ...extra, [id]: count + 1 - item.targetSets });
                  setChosen(null);
                  setCurrent(id);
                }} />
            </View>
          );
        })}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  header: { paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  date: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  finished: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  progress: { gap: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { flexDirection: 'row', gap: 8 },
  group: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.rule },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  coach: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16 },
  days: { height: 48, flexDirection: 'row', borderRadius: R.control, borderWidth: 1, borderColor: C.rule, overflow: 'hidden' },
  day: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: R.control - 1 },
  dayText: { color: C.muted, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
});
