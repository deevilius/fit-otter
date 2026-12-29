import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayCoach } from '../components/DayCoach';
import { DayOtter, Olli } from '../components/Olli';
import { PlanInterview } from '../components/PlanInterview';
import { BackKey, BigButton, Check, IconAction } from '../components/ui';
import type { Activity, PlanDay } from '../db/types';
import { SEED_PLAN_ID } from '../db/seed';
import { dayLabel, PLACE, WEEKDAY } from '../lib/labels';
import { longDate, pastDay, weekOf } from '../lib/format';
import { moodFor } from '../lib/olli';
import { C, F, R } from '../lib/theme';
import { minutesOf, missedDay, suggestDay } from '../lib/week';
import { dayProgress, exerciseDone } from '../lib/workout';
import { useAppStore, useToday, useTodayState } from '../store/useAppStore';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const ACTIVITY_ICON: Record<Activity, ComponentProps<typeof Ionicons>['name']> = {
  treadmill: 'walk', elliptical: 'walk', running: 'walk', walking: 'walk', rower: 'water', gym_bike: 'bicycle', home_bike: 'bicycle', cycling: 'bicycle',
};
const iconFor = (day: PlanDay) => (day.cardio ? ACTIVITY_ICON[day.cardio.activity] : 'barbell');

export default function TrainingScreen() {
  const { plan, today, dayIndex, sets, trainedDates, lastWorkout, suggestions, changes, pain, resting, cardio, doneDays, selectDay, selectToday } = useAppStore();
  const insets = useSafeAreaInsets();
  const [interviewing, setInterviewing] = useState(false);
  const [coaching, setCoaching] = useState(false);
  const day = useToday();
  const state = useTodayState();
  const planned = plan?.days.find((d) => d.dayIndex === dayIndex);
  if (!plan || !day || !planned || !state) return null;

  const { begun, finished } = state;
  const { done, minutes } = dayProgress(day.exercises, sets);
  const empty = !planned.cardio && planned.exercises.length === 0;
  const nothingLeft = !empty && !planned.cardio && day.exercises.length === 0;
  const fixed = plan.days.some((d) => d.weekday !== null);
  const scheduled = suggestDay(plan, today, null);
  // Etwas anderes gewählt, aber noch nicht begonnen.
  const elsewhere = fixed && !resting && sets.length === 0 && !cardio && (scheduled.resting || scheduled.dayIndex !== dayIndex);
  const missed = sets.length > 0 || cardio ? null : missedDay(plan, today, doneDays);
  const firstTime = !lastWorkout && trainedDates.length === 0;
  const lastDay = plan.days.find((d) => d.dayIndex === lastWorkout?.dayIndex);

  const title = resting ? 'Heute ist Ruhetag' : firstTime && !begun ? 'Willkommen!' : finished ? 'Geschafft für heute!' : begun ? 'Weiter geht’s!' : 'Bereit fürs Training?';
  const action = resting ? 'Trotzdem trainieren' : empty ? 'Plan öffnen' : finished ? 'Training ansehen' : begun ? 'Training fortsetzen' : 'Training starten';

  const train = async (index: number) => {
    await selectDay(index);
    router.navigate('/workout');
  };

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={[s.content, { paddingTop: insets.top + 8 }]}>
        <View style={s.greeting}>
          <BackKey />
          <View style={s.flex}>
            <Text style={s.small}>{longDate(today)}</Text>
            <Text style={s.title} accessibilityRole="header">{title}</Text>
          </View>
          {!Object.values(pain).some(Boolean) && <Olli mood={moodFor(resting ? 'restDay' : finished ? 'finished' : 'start')} height={104} />}
        </View>

        <View style={s.week}>
          <Text style={s.strong}>Diese Woche</Text>
          <View style={s.dates}>
            {weekOf(today).map((date, i) => {
              const trained = trainedDates.includes(date);
              const isToday = date === today;
              const plannedHere = plan.days.find((d) => d.weekday === i);
              return (
                <View key={date} style={s.date} accessible
                  accessibilityLabel={`${longDate(date)}${isToday ? ', heute' : ''}${plannedHere ? `, ${plannedHere.name}` : fixed ? ', Ruhetag' : ''}${trained ? ', trainiert' : ''}`}>
                  <DayOtter size={44} trained={trained} />
                  <View style={[s.weekday, isToday && s.weekdayToday]}>
                    <Text style={[s.weekdayText, isToday && { color: C.onAccent }]}>{WEEKDAYS[i]}</Text>
                  </View>
                  {fixed && <View style={s.plannedIcon}>{plannedHere && <Ionicons name={iconFor(plannedHere)} size={20} color={C.ink} />}</View>}
                </View>
              );
            })}
          </View>
        </View>

        <Pressable accessibilityRole="button" onPress={() => router.navigate('/plan')} style={({ pressed }) => [s.hint, pressed && { opacity: 0.6 }]}>
          <Ionicons name="clipboard-outline" size={22} color={C.accent} />
          <Text style={[s.strong, s.flex]}>Plan ansehen</Text>
          <Ionicons name="chevron-forward" size={20} color={C.muted} />
        </Pressable>

        {suggestions.length > 0 && (
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/plan')} style={({ pressed }) => [s.hint, pressed && { opacity: 0.6 }]}>
            <Ionicons name="bulb-outline" size={22} color={C.accent} />
            <Text style={[s.strong, s.flex]}>{suggestions.length === 1 ? '1 Vorschlag' : `${suggestions.length} Vorschläge`} für deinen Plan</Text>
            <Ionicons name="chevron-forward" size={20} color={C.muted} />
          </Pressable>
        )}

        {missed && missed.dayIndex !== dayIndex && (
          <Pressable accessibilityRole="button" onPress={() => train(missed.dayIndex)} style={({ pressed }) => [s.hint, pressed && { opacity: 0.6 }]}>
            <Ionicons name="refresh" size={22} color={C.accent} />
            <Text style={[s.strong, s.flex]}>Nachholen: {missed.name} von {WEEKDAY[missed.weekday!]}</Text>
            <Ionicons name="chevron-forward" size={20} color={C.muted} />
          </Pressable>
        )}

        {elsewhere && <IconAction label="Zurück zu heute" icon="arrow-back" onPress={selectToday} />}
        {resting && <Text style={s.next}>Als Nächstes</Text>}
        <View style={s.card}>
          <View style={s.cardHead}>
            <Text style={s.day}>{resting ? dayLabel(day) : day.name}</Text>
            {planned.cardio ? <Text style={s.support}>{cardio?.finished ? minutesOf(cardio.seconds) : planned.cardio.minutes} Min.</Text>
              : !empty && done === 0 && <Text style={s.support}>ca. {minutes} Min.</Text>}
          </View>
          {planned.place && <Text style={[s.support, s.emptyText]}>{PLACE[planned.place]}</Text>}
          {empty && <Text style={[s.support, s.emptyText]}>Für diesen Tag sind keine Übungen geplant. Füge im Plan welche hinzu.</Text>}
          {nothingLeft && <Text style={[s.support, s.emptyText]}>Für heute ist keine Übung übrig. Ein anderer Trainingstag passt vielleicht besser.</Text>}
          {day.exercises.map((item) => {
            const ready = exerciseDone(item, sets);
            return (
              <View key={item.id} style={s.item} accessible accessibilityLabel={ready ? `${item.exercise.name}, erledigt` : item.exercise.name}>
                <Text style={[s.name, ready && { color: C.muted }]}>{item.exercise.name}</Text>
                {ready && <Check size={20} color={C.accent} />}
              </View>
            );
          })}
          {!empty && !finished && !resting && !planned.cardio && (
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
          <View style={s.inset}>
            <Text style={s.small}>Zuletzt {pastDay(lastWorkout.date, today)}</Text>
            <Text style={s.last}>{lastDay.name}</Text>
          </View>
        )}
      </ScrollView>
      {interviewing && <PlanInterview onClose={() => setInterviewing(false)} />}
      {coaching && <DayCoach planned={planned} onClose={() => setCoaching(false)} />}
      <View style={[s.action, { paddingBottom: insets.bottom + 16 }]}>
        <BigButton label={action} onPress={() => (resting ? train(dayIndex) : router.navigate(empty ? '/plan' : '/workout'))} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 16 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 32 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  strong: { color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  week: { gap: 12, paddingBottom: 8 },
  dates: { flexDirection: 'row', gap: 8 },
  date: { flex: 1, alignItems: 'center', gap: 4 },
  weekday: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: R.pill },
  weekdayToday: { backgroundColor: C.accent },
  weekdayText: { color: C.ink, fontFamily: F.semi, fontSize: 14, lineHeight: 18 },
  plannedIcon: { height: 20 },
  next: { marginBottom: -8, color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  hint: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, borderRadius: R.surface, backgroundColor: C.surface },
  card: { backgroundColor: C.surface, borderRadius: R.surface, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 12 },
  day: { flexShrink: 1, color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  emptyText: { paddingBottom: 8 },
  item: { minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: C.rule },
  adjust: { minHeight: 56, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, borderTopWidth: 1, borderTopColor: C.rule },
  name: { flexShrink: 1, color: C.ink, fontFamily: F.regular, fontSize: 18, lineHeight: 24 },
  inset: { paddingHorizontal: 16 },
  last: { color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  action: { paddingHorizontal: 16, paddingTop: 8 },
});
