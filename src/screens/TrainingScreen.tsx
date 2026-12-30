import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DayCoach } from '../components/DayCoach';
import { DayTaro, Taro } from '../components/Taro';
import { SwapSheet } from '../components/SwapSheet';
import { ActivitySheet, GoalSheet, JointsSheet, PlaceSheet } from '../components/TodaySheets';
import { TogetherSheet } from '../components/TogetherSheet';
import { BackKey, BigButton, Check, Chip, IconAction, LinkGroup, LinkRow, useGuardedPress } from '../components/ui';
import type { DaySetup } from '../db/types';
import { canChoose, placeToday, setupOf, sharedOf, usualPlace } from '../lib/daySetup';
import { longDate, pastDay, weekOf } from '../lib/format';
import { ACTIVITY, JOINT, MINI_NAME, PLACE } from '../lib/labels';
import { startAction } from '../lib/modules';
import { longBreak } from '../lib/reminders';
import { moodFor } from '../lib/taro';
import { enduranceTip } from '../lib/onboarding';
import { C, F, R } from '../lib/theme';
import { minutesOf, weekGoal } from '../lib/week';
import { dayProgress, exerciseDone } from '../lib/workout';
import { useToday, useTodayState, useStorePart } from '../store/useAppStore';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export default function TrainingScreen() {
  const { plan, today, dayIndex, suggestedDay, sets, trainedDates, movement, lastWorkout, lastTrained, suggestions, changes, pain, cardio, selectToday, arrangeToday, resetDay,
    addActivity, deleteActivity, setWeekGoal, profile } = useStorePart('plan', 'today', 'dayIndex', 'suggestedDay', 'sets', 'trainedDates', 'movement', 'lastWorkout', 'lastTrained', 'suggestions', 'changes', 'pain', 'cardio', 'selectToday', 'arrangeToday', 'resetDay', 'addActivity', 'deleteActivity', 'setWeekGoal', 'profile');
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<'coach' | 'place' | 'joints' | 'activity' | 'goal' | 'together' | null>(null);
  const [swapping, setSwapping] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const day = useToday();
  const state = useTodayState();
  const planned = plan?.days.find((d) => d.dayIndex === dayIndex);
  if (!plan) return <Redirect href="/onboarding" />;
  if (!day || !planned || !state) return null;

  const close = () => setSheet(null);
  const swapItem = day.exercises.find((i) => i.id === swapping && canChoose(i, sets));
  const { begun, finished, resting } = state;
  const { done, minutes } = dayProgress(day.exercises, sets);
  const setup = setupOf(changes);
  const place = placeToday(plan, dayIndex, changes);
  const shared = sharedOf(changes);
  const empty = !day.cardio && !setup.mini && !shared && planned.exercises.length === 0;
  const nothingLeft = !empty && !day.cardio && day.exercises.length === 0;
  // Etwas anderes gewählt, aber noch nicht begonnen.
  const elsewhere = !begun && dayIndex !== suggestedDay;
  const firstTime = !lastWorkout && trainedDates.length === 0;
  const lastDay = plan.days.find((d) => d.dayIndex === lastWorkout?.dayIndex);
  const week = weekGoal(plan, trainedDates);
  const movedToday = movement.flatMap((m) => (m.date === today && m.id !== null ? [{ ...m, id: m.id }] : []));

  const comeback = !begun && longBreak(lastTrained, today);

  const title = finished ? 'Geschafft für heute!' : begun ? 'Weiter geht’s!' : firstTime ? 'Willkommen!' : comeback ? 'Schön, dass du da bist!' : resting ? 'Heute darf Pause sein'
    : movedToday.length > 0 ? 'Gut gemacht!' : 'Bereit fürs Training?';
  const action = empty ? 'Plan öffnen' : startAction({ begun, finished, empty }) ?? 'Training ansehen';

  const attempt = async (task: () => Promise<void>) => {
    try {
      await task();
      setFailed(false);
    } catch (e) {
      console.warn('Die Änderung konnte nicht gespeichert werden.', e);
      setFailed(true);
    }
  };
  const arrange = (change: (setup: DaySetup) => Partial<DaySetup>) => attempt(() => arrangeToday(change));

  const canLeaveMini = !empty && cardio === null;
  const canMini = canLeaveMini && !finished && !setup.mini;
  const miniChip = <Chip label="Nur 5 Minuten" selected={false} onPress={() => arrange(() => ({ mini: true }))} />;

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={[s.content, { paddingTop: insets.top + 8 }]}>
        <View style={s.greeting}>
          <BackKey />
          <View style={s.flex}>
            <Text style={s.small}>{longDate(today)}</Text>
            <Text style={s.title} accessibilityRole="header">{title}</Text>
          </View>
          {!Object.values(pain).some(Boolean) && setup.joints.length === 0 && <Taro mood={moodFor(finished ? 'finished' : resting ? 'restDay' : 'start')} height={104} />}
        </View>

        {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
        {resting && <Text style={s.support}>Gestern hast du Kraft trainiert. Heute tut eine Pause oder ein Spaziergang gut. Trainieren darfst du trotzdem.</Text>}
        {elsewhere && <IconAction label="Zurück zum Vorschlag für heute" icon="arrow-back" onPress={() => void attempt(selectToday)} />}

        {comeback && !empty && !nothingLeft && !day.cardio && !setup.mini && !(setup.shorter && setup.lighter) && (
          <LinkRow icon="sunny-outline" label="Sanft wieder einsteigen" support="Nach der Pause heute kürzer und leichter." onPress={() => arrange(() => ({ shorter: true, lighter: true }))} />
        )}

        <View style={s.card}>
          <View style={s.cardHead}>
            <Text style={s.day}>{day.name}</Text>
            {day.cardio ? <Text style={s.support}>{cardio?.finished ? minutesOf(cardio.seconds) : day.cardio.minutes} Min.</Text>
              : !empty && !nothingLeft && done === 0 && <Text style={s.support}>ca. {minutes} Min.</Text>}
          </View>
          {day.cardio && day.place && <Text style={[s.support, s.emptyText]}>{PLACE[day.place]}</Text>}
          {!day.cardio && !empty && !setup.mini && !finished && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Ort heute: ${PLACE[place]}. Ändern`} onPress={() => setSheet('place')}
              style={({ pressed }) => [s.item, s.place, pressed && s.pressed]}>
              <Ionicons name="location-outline" size={20} color={C.accent} />
              <Text style={[s.strong, s.flex]}>{PLACE[place]}</Text>
              <Ionicons name="chevron-forward" size={20} color={C.muted} />
            </Pressable>
          )}
          {empty && <Text style={[s.support, s.emptyText]}>Für diesen Tag sind keine Übungen geplant. Füge im Plan welche hinzu.</Text>}
          {nothingLeft && <Text style={[s.support, s.emptyText]}>Für heute ist keine Übung übrig. Setz die Anpassung zurück oder nimm das 5-Minuten-Mini.</Text>}
          {day.exercises.map((item) => {
            const ready = exerciseDone(item, sets);
            if (canChoose(item, sets)) {
              return (
                <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.exercise.name}. Tauschen`} onPress={() => setSwapping(item.id)}
                  style={({ pressed }) => [s.item, pressed && s.pressed]}>
                  <Text style={s.name}>{item.exercise.name}</Text>
                  <Ionicons name="swap-horizontal" size={22} color={C.accent} />
                </Pressable>
              );
            }
            return (
              <View key={item.id} style={s.item} accessible accessibilityLabel={ready ? `${item.exercise.name}, erledigt` : item.exercise.name}>
                <Text style={[s.name, ready && { color: C.muted }]}>{item.exercise.name}</Text>
                {ready && <Check size={20} color={C.accent} />}
              </View>
            );
          })}
          {day.cardio && canMini && <View style={s.adjust}><View style={s.chips}>{miniChip}</View></View>}
          {finished && setup.joints.length > 0 && !setup.mini && !day.cardio && (
            <View style={[s.adjust, s.reset]}>
              <Text style={[s.small, s.flex]}>Geschont: {setup.joints.map((j) => JOINT[j]).join(', ')}</Text>
              <IconAction label="Zurücksetzen" icon="refresh" onPress={() => void attempt(resetDay)} />
            </View>
          )}
          {setup.mini && canLeaveMini && (
            <View style={s.adjust}>
              <Text style={s.small}>Leichte Übungen ohne Geräte. Zählt voll für dein Wochenziel.</Text>
              <LeaveMini onPress={() => arrange(() => ({ mini: false }))} />
            </View>
          )}
          {!day.cardio && !empty && !finished && !setup.mini && (
            <View style={s.adjust}>
              <Text style={s.small}>Nur für heute ändern</Text>
              <View style={s.chips}>
                <Chip label="Kürzer" selected={setup.shorter} onPress={() => arrange((now) => ({ shorter: !now.shorter }))} />
                <Chip label="Leichter" selected={setup.lighter} onPress={() => arrange((now) => ({ lighter: !now.lighter }))} />
                <Chip label="Etwas zwickt" selected={setup.joints.length > 0} onPress={() => setSheet('joints')} />
                {canMini && miniChip}
              </View>
              {setup.joints.length > 0 && <Text style={s.small}>Geschont: {setup.joints.map((j) => JOINT[j]).join(', ')}</Text>}
              {changes.some((c) => c.type !== 'spare') && (
                <View style={s.reset}>
                  <Text style={[s.small, s.flex]}>{shared ? 'Gemeinsam, nur für heute.' : 'Nur für heute angepasst.'}</Text>
                  <IconAction label="Zurücksetzen" icon="refresh" onPress={() => void attempt(resetDay)} />
                </View>
              )}
            </View>
          )}
        </View>

        <Pressable accessibilityRole="button" onPress={() => setSheet('goal')} accessibilityLabel={`Diese Woche: ${week.done} von ${week.goal} Tagen. Wochenziel ändern`}
          style={({ pressed }) => [s.goal, pressed && s.pressed]}>
          <Text style={[s.strong, s.flex]}>{week.reached ? 'Wochenziel geschafft!' : 'Diese Woche'}</Text>
          <Text style={s.count}>{week.done} von {week.goal}</Text>
          <Ionicons name="chevron-forward" size={20} color={C.muted} />
        </Pressable>
        <View style={s.dates}>
          {weekOf(today).map((date, i) => {
            const trained = trainedDates.includes(date);
            const isToday = date === today;
            return (
              <View key={date} style={s.date} accessible accessibilityLabel={`${longDate(date)}${isToday ? ', heute' : ''}${trained ? ', trainiert' : ''}`}>
                <DayTaro size={44} trained={trained} />
                <View style={[s.weekday, isToday && s.weekdayToday]}>
                  <Text style={[s.weekdayText, isToday && { color: C.onAccent }]}>{WEEKDAYS[i]}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {movedToday.map((m) => (
          <View key={m.id} style={s.moved}>
            <Text style={[s.name, s.flex]}>{ACTIVITY[m.activity]}, {m.minutes} Min.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`${ACTIVITY[m.activity]}, ${m.minutes} Minuten löschen`} onPress={() => void attempt(() => deleteActivity(m.id))}
              style={({ pressed }) => [s.remove, pressed && s.pressed]}>
              <Ionicons name="trash-outline" size={22} color={C.ink} />
            </Pressable>
          </View>
        ))}

        <LinkGroup>
          <LinkRow grouped icon="walk-outline" label="Andere Bewegung eintragen" support={`${enduranceTip(profile.whys ?? []) ?? 'Spaziergang, Rad oder Joggen.'} Ab 10 Minuten zählt es voll.`} onPress={() => setSheet('activity')} />
          <LinkRow grouped icon="people-outline" label="Zusammen trainieren" support="Gleiches Training auf zwei Handys." onPress={() => setSheet('together')} />
          <LinkRow grouped icon="clipboard-outline" label="Plan ansehen" support={suggestions.length === 0 ? undefined : suggestions.length === 1 ? '1 Vorschlag für dich' : `${suggestions.length} Vorschläge für dich`} onPress={() => router.navigate('/plan')} />
        </LinkGroup>

        {lastWorkout && lastDay && (
          <View style={s.inset}>
            <Text style={s.small}>Zuletzt {pastDay(lastWorkout.date, today)}</Text>
            <Text style={s.last}>{lastWorkout.mini ? MINI_NAME : lastDay.name}</Text>
          </View>
        )}
      </ScrollView>
      {swapItem && <SwapSheet planned={planned} item={swapItem} onClose={() => setSwapping(null)} />}
      {sheet === 'coach' && <DayCoach planned={planned} onClose={close} />}
      {sheet === 'place' && <PlaceSheet place={place} onClose={close}
        // Der Ort aus dem Plan oder dem Code ist keine Anpassung.
        onPick={(p) => arrangeToday(() => ({ place: p === usualPlace(plan, dayIndex, changes) ? null : p }))} />}
      {sheet === 'joints' && <JointsSheet joints={setup.joints} failed={failed}
        onToggle={(j) => arrange(({ joints }) => ({ joints: joints.includes(j) ? joints.filter((x) => x !== j) : [...joints, j] }))} onOther={() => setSheet('coach')} onClose={close} />}
      {sheet === 'together' && <TogetherSheet planned={planned} onAdopted={close} onClose={close} />}
      {sheet === 'activity' && <ActivitySheet onSave={addActivity} onClose={close} />}
      {sheet === 'goal' && <GoalSheet goal={plan.targetDaysPerWeek} onPick={setWeekGoal} onClose={close} />}
      <View style={[s.action, { paddingBottom: insets.bottom + 16 }]}>
        {/* Liegt unter den Fenstern an derselben Stelle wie deren Taste. Der neue Schlüssel sperrt sie nach dem Schließen gegen den zweiten Tipp. */}
        <BigButton key={sheet ?? swapping ?? 'frei'} label={action} onPress={() => router.navigate(empty ? '/plan' : '/workout')} />
      </View>
    </View>
  );
}

/** Erscheint, wo gerade „Nur 5 Minuten“ stand, deshalb die Sperre gegen Doppeltipps. */
const LeaveMini = ({ onPress }: { onPress: () => Promise<void> }) =>
  <IconAction label="Zurück zum geplanten Training" icon="arrow-back" onPress={useGuardedPress(onPress)} />;

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 16 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 32 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  strong: { color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  pressed: { opacity: 0.6 },
  goal: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: -8 },
  count: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  dates: { flexDirection: 'row', gap: 8 },
  date: { flex: 1, alignItems: 'center', gap: 4 },
  weekday: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: R.pill },
  weekdayToday: { backgroundColor: C.accent },
  weekdayText: { color: C.ink, fontFamily: F.semi, fontSize: 14, lineHeight: 18 },
  card: { backgroundColor: C.surface, borderRadius: R.surface, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 12 },
  day: { flexShrink: 1, color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  emptyText: { paddingBottom: 8 },
  item: { minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: C.rule },
  place: { justifyContent: 'flex-start' },
  adjust: { gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.rule },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reset: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  moved: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16 },
  remove: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  name: { flexShrink: 1, color: C.ink, fontFamily: F.regular, fontSize: 18, lineHeight: 24 },
  inset: { paddingHorizontal: 16 },
  last: { color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  action: { paddingHorizontal: 16, paddingTop: 8 },
});
