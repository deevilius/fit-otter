import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayCoach } from '../components/DayCoach';
import { PlanInterview } from '../components/PlanInterview';
import { Button, Check, IconAction } from '../components/ui';
import { SEED_PLAN_ID } from '../db/seed';
import { formatKg, longDate, pastDay, weekOf } from '../lib/format';
import { C, F, R } from '../lib/theme';
import { dayProgress, nextOpenSet, setsOf, suggestSet } from '../lib/workout';
import { useAppStore, useToday } from '../store/useAppStore';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export default function StartScreen() {
  const { plan, today, dayIndex, sets, previous, trainedDates, lastWorkout, suggestions, changes } = useAppStore();
  const insets = useSafeAreaInsets();
  const [interviewing, setInterviewing] = useState(false);
  const [coaching, setCoaching] = useState(false);
  const day = useToday();
  const planned = plan?.days.find((d) => d.dayIndex === dayIndex);
  if (!plan || !day || !planned) return null;

  const { done, total, minutes } = dayProgress(day.exercises, sets);
  const empty = planned.exercises.length === 0;
  const nothingLeft = !empty && day.exercises.length === 0;
  const finished = day.exercises.length > 0 && !nextOpenSet(day.exercises, sets, {});
  const firstTime = !lastWorkout && trainedDates.length === 0;
  const lastDay = plan.days.find((d) => d.dayIndex === lastWorkout?.dayIndex);

  const title = firstTime ? 'Willkommen!' : finished ? 'Geschafft für heute!' : done > 0 ? 'Weiter geht’s!' : 'Bereit fürs Training?';
  const action = empty ? 'Plan öffnen' : finished ? 'Training ansehen' : done > 0 ? 'Training fortsetzen' : 'Training starten';

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={[s.content, { paddingTop: insets.top + 8 }]}>
        <View>
          <Text style={s.small}>{longDate(today)}</Text>
          <Text style={s.title}>{title}</Text>
        </View>

        <View style={s.week}>
          <View style={s.between}>
            <Text style={s.strong}>Diese Woche</Text>
            <Text style={s.support}>{trainedDates.length} von {plan.targetDaysPerWeek} Trainings</Text>
          </View>
          <View style={s.dates}>
            {weekOf(today).map((date, i) => {
              const trained = trainedDates.includes(date);
              const isToday = date === today;
              return (
                <View key={date} style={s.date} accessible
                  accessibilityLabel={`${longDate(date)}${isToday ? ', heute' : ''}${trained ? ', trainiert' : ''}`}>
                  <Text style={[s.weekday, isToday && s.weekdayToday]}>{WEEKDAYS[i]}</Text>
                  <View style={[s.box, isToday && s.boxToday, trained && s.boxTrained]}>
                    {trained ? <Check size={22} color={C.ground} /> : (
                      <Text style={[s.number, isToday && { color: C.ink }]} maxFontSizeMultiplier={1.2}>{Number(date.slice(8))}</Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {suggestions.length > 0 && (
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/plan')} style={({ pressed }) => [s.hint, pressed && { opacity: 0.6 }]}>
            <Ionicons name="bulb-outline" size={22} color={C.ice} />
            <Text style={[s.strong, s.flex]}>{suggestions.length === 1 ? '1 Vorschlag' : `${suggestions.length} Vorschläge`} für deinen Plan</Text>
            <Ionicons name="chevron-forward" size={20} color={C.muted} />
          </Pressable>
        )}

        <View style={s.card}>
          <View style={s.cardHead}>
            <Text style={s.day}>{day.name}</Text>
            {!empty && <Text style={s.support}>{done > 0 ? `${done} von ${total} Sätzen` : `ca. ${minutes} Min.`}</Text>}
          </View>
          {empty && <Text style={[s.support, s.emptyText]}>Für diesen Tag sind keine Übungen geplant. Füge im Plan welche hinzu.</Text>}
          {nothingLeft && <Text style={[s.support, s.emptyText]}>Für heute ist keine Übung übrig. Ein anderer Trainingstag passt vielleicht besser.</Text>}
          {day.exercises.map((item) => {
            const id = item.exercise.id;
            const weightKg = (setsOf(sets, id).at(-1) ?? suggestSet(item, 1, [], previous[id] ?? [])).weightKg;
            return (
              <View key={item.id} style={s.item}>
                <Text style={s.name}>{item.exercise.name}</Text>
                {weightKg > 0 && <Text style={s.weight}>{formatKg(weightKg)} kg</Text>}
              </View>
            );
          })}
          {!empty && !finished && (
            <View style={s.adjust}>
              <IconAction label="Heute anpassen" icon="options-outline" onPress={() => setCoaching(true)} />
              {changes.length > 0 && <Text style={s.small}>Für heute angepasst</Text>}
            </View>
          )}
        </View>

        {firstTime && plan.id === SEED_PLAN_ID && (
          <View style={s.inset}>
            <Text style={s.support}>Das ist ein Beispielplan. Beantworte ein paar Fragen, und du bekommst einen eigenen.</Text>
            <IconAction label="Eigenen Plan erstellen" icon="sparkles-outline" onPress={() => setInterviewing(true)} />
          </View>
        )}
        {lastWorkout && lastDay && (
          <View style={[s.between, s.inset]}>
            <View style={s.flex}>
              <Text style={s.small}>Zuletzt {pastDay(lastWorkout.date, today)}</Text>
              <Text style={s.last}>{lastDay.name}</Text>
            </View>
            <Text style={s.support}>{lastWorkout.setCount} {lastWorkout.setCount === 1 ? 'Satz' : 'Sätze'}</Text>
          </View>
        )}
      </ScrollView>
      {interviewing && <PlanInterview onClose={() => setInterviewing(false)} />}
      {coaching && <DayCoach planned={planned} onClose={() => setCoaching(false)} />}
      <View style={s.action}>
        <Button label={action} onPress={() => router.navigate(empty ? '/plan' : '/training')} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 16 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  strong: { color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  week: { gap: 12, paddingTop: 12, paddingBottom: 12 },
  dates: { flexDirection: 'row', gap: 8 },
  date: { flex: 1, alignItems: 'center', gap: 4 },
  weekday: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 18 },
  weekdayToday: { color: C.ice, fontFamily: F.semi },
  box: { alignSelf: 'stretch', height: 48, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  boxToday: { borderWidth: 2, borderColor: C.ice },
  boxTrained: { backgroundColor: C.ice },
  number: { color: C.muted, fontFamily: F.number, fontSize: 20, lineHeight: 24 },
  hint: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, borderRadius: R.surface, backgroundColor: C.surface },
  card: { backgroundColor: C.surface, borderRadius: R.surface, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 12 },
  day: { flexShrink: 1, color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  emptyText: { paddingBottom: 8 },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: C.rule },
  adjust: { minHeight: 56, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, borderTopWidth: 1, borderTopColor: C.rule },
  name: { flexShrink: 1, color: C.ink, fontFamily: F.regular, fontSize: 16, lineHeight: 22 },
  weight: { color: C.ink, fontFamily: F.number, fontSize: 20, lineHeight: 24 },
  inset: { paddingHorizontal: 16 },
  last: { color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  action: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
});
