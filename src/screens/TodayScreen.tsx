import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExerciseCard } from '../components/ExerciseCard';
import { Chip } from '../components/ui';
import { C } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';

export default function TodayScreen() {
  const { plan, today, dayIndex, sets, previous, selectDay } = useAppStore();
  const insets = useSafeAreaInsets();
  const day = plan?.days.find((d) => d.dayIndex === dayIndex);
  if (!plan || !day) return null;

  const total = day.exercises.reduce((sum, e) => sum + e.targetSets, 0);
  const done = day.exercises.reduce(
    (sum, e) => sum + Math.min(e.targetSets, sets.filter((l) => l.exerciseId === e.exercise.id).length), 0);
  const minutes = day.exercises.reduce((sum, e) => sum + e.exercise.avgDurationMin, 0);
  const date = new Date(`${today}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <KeyboardAvoidingView behavior="padding" style={s.screen}>
      <ScrollView contentContainerStyle={[s.content, { paddingTop: insets.top + 16 }]} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={s.date}>{date}</Text>
          <Text style={s.title}>{day.name}</Text>
          <Text style={s.date}>{done} von {total} Sätzen · ca. {minutes} Min.</Text>
        </View>
        <View style={s.track}><View style={[s.bar, { width: `${total ? (done / total) * 100 : 0}%` }]} /></View>
        <View style={s.chips}>
          {plan.days.map((d) => (
            <Chip key={d.dayIndex} label={d.name.replace('Ganzkörper ', 'Tag ')} selected={d.dayIndex === dayIndex} onPress={() => selectDay(d.dayIndex)} />
          ))}
        </View>
        {day.exercises.length === 0 && <Text style={s.date}>Für diesen Tag sind keine Übungen geplant. Füge im Plan welche hinzu.</Text>}
        {day.exercises.map((item) => (
          // Neuer Schlüssel bei geänderten Zielwerten, damit die Felder die neuen Vorgaben zeigen.
          <ExerciseCard key={[today, item.id, item.exercise.id, item.targetWeightKg, item.targetRepsMin].join()} item={item}
            logged={sets.filter((l) => l.exerciseId === item.exercise.id)} previous={previous[item.exercise.id] ?? []} />
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 16 },
  date: { color: C.muted, fontSize: 15, lineHeight: 22 },
  title: { color: C.text, fontSize: 28, fontWeight: '800' },
  track: { height: 6, borderRadius: 3, backgroundColor: C.raised, overflow: 'hidden' },
  bar: { height: 6, backgroundColor: C.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
