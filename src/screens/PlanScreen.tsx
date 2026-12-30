import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DaySheet } from '../components/DaySheet';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { PlanEditor } from '../components/PlanEditor';
import { SuggestionCard } from '../components/SuggestionCard';
import { IconAction, ScreenHeader } from '../components/ui';
import type { PlanDay, PlanExercise } from '../db/types';
import { MUSCLE, PLACE } from '../lib/labels';
import { C, F, R } from '../lib/theme';
import { dayMinutes } from '../lib/workout';
import { useAppStore } from '../store/useAppStore';

export default function PlanScreen() {
  const plan = useAppStore((st) => st.plan);
  const suggestions = useAppStore((st) => st.suggestions);
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<{ day: PlanDay; item: PlanExercise | null } | null>(null);
  const [timing, setTiming] = useState<PlanDay | null>(null);
  if (!plan) return <Redirect href="/onboarding" />;

  return (
    <View style={s.screen}>
      <ScreenHeader caption="Trainingsplan" title={plan.name} />
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 24 }]}>
        {plan.days.length > 1 && <Text style={s.minutes}>Die Trainings wechseln sich ab. An welchen Tagen du trainierst, ist egal.</Text>}
        <IconAction label="Neuen Plan erstellen" icon="sparkles-outline" onPress={() => router.navigate('/onboarding')} />
        {suggestions.length > 0 && <Text style={s.day}>{suggestions.length === 1 ? 'Vorschlag' : 'Vorschläge'} für deinen Plan</Text>}
        {suggestions.map((x) => <SuggestionCard key={x.id} suggestion={x} />)}
        {plan.days.map((day) => (
          <View key={day.dayIndex} style={s.card}>
            <View style={s.dayHead}>
              <View style={s.flex}>
                <Text style={s.day}>{day.name}</Text>
                {day.place && <Text style={s.small}>{PLACE[day.place]}</Text>}
              </View>
              <Text style={s.minutes}>{day.cardio ? day.cardio.minutes : `ca. ${dayMinutes(day.exercises)}`} Min.</Text>
            </View>
            {day.cardio && <View style={s.add}><IconAction label="Dauer ändern" icon="time-outline" onPress={() => setTiming(day)} /></View>}
            {day.exercises.map((item) => (
              <Pressable key={item.id} accessibilityRole="button" onPress={() => setEditing({ day, item })}
                style={({ pressed }) => [s.item, pressed && { opacity: 0.6 }]}>
                <ExerciseThumb id={item.exercise.id} />
                <View style={s.flex}>
                  <Text style={s.name}>{item.exercise.name}</Text>
                  <Text style={s.small}>{MUSCLE[item.exercise.muscleGroup]}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={C.muted} />
              </Pressable>
            ))}
            {!day.cardio && <View style={s.add}><IconAction label="Übung hinzufügen" icon="add" onPress={() => setEditing({ day, item: null })} /></View>}
          </View>
        ))}
      </ScrollView>
      {timing && <DaySheet day={timing} onClose={() => setTiming(null)} />}
      {editing && <PlanEditor day={editing.day} item={editing.item} onClose={() => setEditing(null)} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  content: { paddingHorizontal: 16, gap: 16 },
  card: { backgroundColor: C.surface, borderRadius: R.surface, paddingHorizontal: 16, paddingTop: 16 },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 12 },
  day: { flexShrink: 1, color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  minutes: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.rule },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  add: { borderTopWidth: 1, borderTopColor: C.rule, paddingVertical: 4 },
});
