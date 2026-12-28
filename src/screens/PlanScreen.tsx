import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { targetText } from '../components/ExerciseCard';
import { PlanEditor } from '../components/PlanEditor';
import { Card } from '../components/ui';
import type { PlanDay, PlanExercise } from '../db/types';
import { MUSCLE } from '../lib/labels';
import { C } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';

export default function PlanScreen() {
  const plan = useAppStore((st) => st.plan);
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<{ day: PlanDay; item: PlanExercise | null } | null>(null);
  if (!plan) return null;

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={[s.content, { paddingTop: insets.top + 16 }]}>
        <View>
          <Text style={s.title}>{plan.name}</Text>
          <Text style={s.muted}>Tippe auf eine Übung, um Gewicht, Sätze oder die Übung selbst zu ändern.</Text>
        </View>
        {plan.days.map((day) => (
          <Card key={day.dayIndex}>
            <Text style={s.day}>{day.name}</Text>
            {day.exercises.map((item) => (
              <Pressable key={item.id} accessibilityRole="button" style={s.item} onPress={() => setEditing({ day, item })}>
                <View style={s.flex}>
                  <Text style={s.name}>{item.exercise.name}</Text>
                  <Text style={s.muted}>{targetText(item)} · {MUSCLE[item.exercise.muscleGroup]}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={C.muted} />
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" style={s.add} onPress={() => setEditing({ day, item: null })}>
              <Text style={s.addText}>+ Übung</Text>
            </Pressable>
          </Card>
        ))}
      </ScrollView>
      {editing && <PlanEditor day={editing.day} item={editing.item} onClose={() => setEditing(null)} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 16 },
  flex: { flex: 1, minWidth: 0 },
  title: { color: C.text, fontSize: 28, fontWeight: '800', marginBottom: 4 },
  day: { color: C.text, fontSize: 18, fontWeight: '700' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 },
  name: { color: C.text, fontSize: 16, fontWeight: '600' },
  muted: { color: C.muted, fontSize: 14, lineHeight: 20 },
  add: { minHeight: 44, justifyContent: 'center' },
  addText: { color: C.accent, fontSize: 15, fontWeight: '600' },
});
