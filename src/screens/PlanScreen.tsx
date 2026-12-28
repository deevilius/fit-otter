import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DaySheet } from '../components/DaySheet';
import { PlanEditor } from '../components/PlanEditor';
import { PlanInterview } from '../components/PlanInterview';
import { SuggestionCard } from '../components/SuggestionCard';
import { IconAction } from '../components/ui';
import type { PlanDay, PlanExercise } from '../db/types';
import { MUSCLE, PLACE, WEEKDAY } from '../lib/labels';
import { C, F, R } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';

export default function PlanScreen() {
  const plan = useAppStore((st) => st.plan);
  const suggestions = useAppStore((st) => st.suggestions);
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<{ day: PlanDay; item: PlanExercise | null } | null>(null);
  const [moving, setMoving] = useState<PlanDay | null>(null);
  const [interviewing, setInterviewing] = useState(false);
  if (!plan) return null;

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        <Text style={s.small}>Trainingsplan</Text>
        <Text style={s.title}>{plan.name}</Text>
        <IconAction label="Neuen Plan erstellen" icon="sparkles-outline" onPress={() => setInterviewing(true)} />
      </View>
      <ScrollView contentContainerStyle={s.content}>
        {suggestions.length > 0 && <Text style={s.day}>{suggestions.length === 1 ? 'Vorschlag' : 'Vorschläge'} für deinen Plan</Text>}
        {suggestions.map((x) => <SuggestionCard key={x.id} suggestion={x} />)}
        {plan.days.map((day) => (
          <View key={day.dayIndex} style={s.card}>
            {day.weekday !== null && (
              <Pressable accessibilityRole="button" accessibilityLabel={`${WEEKDAY[day.weekday]}, ${day.name} verschieben`} onPress={() => setMoving(day)}
                style={({ pressed }) => [s.weekday, pressed && { opacity: 0.6 }]}>
                <Ionicons name="calendar-outline" size={18} color={C.ink} />
                <Text style={s.weekdayText}>{WEEKDAY[day.weekday]}</Text>
                <Text style={[s.small, s.flex]} numberOfLines={1}>{day.place && PLACE[day.place]}</Text>
                <Ionicons name="chevron-forward" size={20} color={C.muted} />
              </Pressable>
            )}
            <View style={s.dayHead}>
              <Text style={s.day}>{day.name}</Text>
              <Text style={s.minutes}>{day.cardio ? day.cardio.minutes : `ca. ${day.exercises.reduce((sum, e) => sum + e.exercise.avgDurationMin, 0)}`} Min.</Text>
            </View>
            {day.exercises.map((item) => (
              <Pressable key={item.id} accessibilityRole="button" onPress={() => setEditing({ day, item })}
                style={({ pressed }) => [s.item, pressed && { opacity: 0.6 }]}>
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
      {interviewing && <PlanInterview onClose={() => setInterviewing(false)} />}
      {moving && <DaySheet plan={plan} day={moving} onClose={() => setMoving(null)} />}
      {editing && <PlanEditor day={editing.day} item={editing.item} onClose={() => setEditing(null)} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  header: { paddingHorizontal: 16, paddingBottom: 8 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  card: { backgroundColor: C.surface, borderRadius: R.surface, paddingHorizontal: 16, paddingTop: 16 },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 12 },
  weekday: { minHeight: 48, marginTop: -8, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: C.rule },
  weekdayText: { color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  day: { flexShrink: 1, color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  minutes: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.rule },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  add: { borderTopWidth: 1, borderTopColor: C.rule, paddingVertical: 4 },
});
