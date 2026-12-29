import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Section } from '../components/Choices';
import { LineChart } from '../components/LineChart';
import { Button, ScreenHeader } from '../components/ui';
import type { PastWorkout } from '../db/types';
import { formatKg, fullDate } from '../lib/format';
import { isHold } from '../lib/ladders';
import { exerciseProgress, weightPoints, type ExerciseProgress } from '../lib/progress';
import { C, F } from '../lib/theme';
import { minutesOf } from '../lib/week';
import { useAppStore } from '../store/useAppStore';

/** So viele Zeilen stehen da, bevor man alle öffnet. */
const SHORT = 6;
const unitOf = (e: ExerciseProgress) => (e.unit === 'kg' ? 'kg' : isHold(e.id) ? 'Sekunden' : 'Wiederholungen');
const doneIn = (w: PastWorkout) => (w.seconds === null ? `${w.setCount} ${w.setCount === 1 ? 'Satz' : 'Sätze'}`
  : `${minutesOf(w.seconds)} Min.${w.distanceKm ? `, ${formatKg(w.distanceKm)} km` : ''}`);

export default function ProgressScreen() {
  const loadProgress = useAppStore((st) => st.loadProgress);
  const exercises = useAppStore((st) => st.exercises);
  const bodyWeights = useAppStore((st) => st.bodyWeights);
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<{ workouts: PastWorkout[]; progress: ExerciseProgress[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState({ exercises: false, workouts: false });

  useEffect(() => {
    let gone = false;
    loadProgress().then(({ workouts, logs }) => { if (!gone) setData({ workouts, progress: exerciseProgress(logs, exercises) }); }, (e) => {
      console.warn('Der Fortschritt konnte nicht geladen werden.', e);
      if (!gone) setFailed(true);
    });
    return () => { gone = true; };
  }, [loadProgress, exercises]);

  const points = weightPoints(bodyWeights);
  return (
    <View style={s.screen}>
      <ScreenHeader title="Fortschritt" />
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 24 }]}>
        {failed && <Text style={[s.support, { color: C.problem }]}>Deine Trainings konnten nicht geladen werden. Öffne die Seite noch einmal.</Text>}
        {!data && !failed && <ActivityIndicator color={C.accent} size="large" />}
        {data && data.workouts.length === 0 && (
          <Section title="Noch kein Training" support="Nach deinem ersten Training siehst du hier, was du geschafft hast und wie sich deine Gewichte entwickeln. Eintragen musst du nichts." />
        )}
        {data && data.progress.length > 0 && (
          <Section title="Übungen" support="Bester Satz je Tag. Tippe auf eine Übung für den Verlauf.">
            <View>
              {(all.exercises ? data.progress : data.progress.slice(0, SHORT)).map((e) => {
                const expanded = open === e.id;
                return (
                  <View key={e.id} style={s.item}>
                    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setOpen(expanded ? null : e.id)}
                      style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>
                      <Text style={[s.name, s.flex]}>{e.name}</Text>
                      {!expanded && <Text style={s.support}>{formatKg(e.points.at(-1)!.value)} {e.unit === 'kg' ? 'kg' : isHold(e.id) ? 'Sek.' : 'Wdh.'}</Text>}
                      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={C.muted} />
                    </Pressable>
                    {expanded && <View style={s.chart}><LineChart points={e.points} unit={unitOf(e)} /></View>}
                  </View>
                );
              })}
            </View>
            {!all.exercises && data.progress.length > SHORT && <Button kind="text" label="Alle Übungen anzeigen" onPress={() => setAll({ ...all, exercises: true })} />}
          </Section>
        )}
        {points.length > 0 && <Section title="Körpergewicht"><LineChart points={points} unit="kg" /></Section>}
        {data && data.workouts.length > 0 && (
          <Section title={data.workouts.length === 1 ? '1 Training' : `${data.workouts.length} Trainings`}>
            <View>
              {(all.workouts ? data.workouts : data.workouts.slice(0, SHORT)).map((w) => (
                <View key={`${w.date}-${w.planId}-${w.dayIndex}-${w.seconds === null}`} style={[s.item, s.row]} accessible>
                  <View style={s.flex}>
                    <Text style={s.name}>{w.name}</Text>
                    <Text style={s.small}>{fullDate(w.date)}</Text>
                  </View>
                  <Text style={s.support}>{doneIn(w)}</Text>
                </View>
              ))}
            </View>
            {!all.workouts && data.workouts.length > SHORT && <Button kind="text" label="Alle Trainings anzeigen" onPress={() => setAll({ ...all, workouts: true })} />}
          </Section>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: 16, gap: 16 },
  item: { borderTopWidth: 1, borderTopColor: C.rule },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  chart: { paddingBottom: 16 },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
});
