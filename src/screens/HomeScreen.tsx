import { Redirect, router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Taro } from '../components/Taro';
import { ActivitySheet } from '../components/TodaySheets';
import { BigButton, IconKey, ModuleTile, useUsableHeight } from '../components/ui';
import { UpdateCard } from '../components/UpdateCard';
import { WeekStrip } from '../components/WeekStrip';
import { placeToday, setupOf, sharedOf } from '../lib/daySetup';
import { longDate } from '../lib/format';
import { PLACE } from '../lib/labels';
import { homeMoment, nutritionStatus, progressStatus, startAction, trainingDetail, trainingStatus } from '../lib/modules';
import { moodFor } from '../lib/taro';
import { C, F, R } from '../lib/theme';
import { restSuggested } from '../lib/week';
import { dayProgress } from '../lib/workout';
import { useNeeds, useStorePart, useToday, useTodayState } from '../store/useAppStore';

export default function HomeScreen() {
  const { onboarded, postponed, plan, today, dayIndex, nextDay, changes, sets, cardio, lastTrained, lastStrength, trainedDates, pain, arrangeToday, addActivity } = useStorePart(
    'onboarded', 'postponed', 'plan', 'today', 'dayIndex', 'nextDay', 'changes', 'sets', 'cardio', 'lastTrained', 'lastStrength', 'trainedDates', 'pain', 'arrangeToday', 'addActivity');
  const insets = useSafeAreaInsets();
  const small = useUsableHeight() < 760;
  const day = useToday();
  const state = useTodayState();
  const needs = useNeeds();
  const focused = useIsFocused();
  const [sheet, setSheet] = useState<'activity' | 'goal' | null>(null);
  const [failed, setFailed] = useState(false);
  if (!onboarded && !postponed) return <Redirect href="/onboarding" />;
  if (!plan || !day || !state) return null;

  const { mini } = setupOf(changes);
  const moment = homeMoment({ ...state, afterStrength: restSuggested(today, lastStrength, []), chosen: mini || !!sharedOf(changes) || !!day.cardio, trainedToday: trainedDates.includes(today) });
  const resting = moment === 'rest' || moment === 'walked';
  const { done, total, minutes } = dayProgress(day.exercises, sets);
  const place = day.cardio ? day.place : mini ? null : placeToday(plan, dayIndex, changes);
  const detail = trainingDetail(moment, { minutes: day.cardio?.minutes ?? minutes, place: place && PLACE[place], done, total });
  const status = trainingStatus({ ...state, resting });
  const next = plan.days.find((d) => d.dayIndex === nextDay);
  const start = () => {
    setFailed(false);
    router.navigate('/workout');
  };

  /** Schaltet das 5-Minuten-Mini um. Eingeschaltet geht es gleich los. */
  const switchMini = async () => {
    try {
      await arrangeToday(() => ({ mini: !mini }));
      setFailed(false);
    } catch (e) {
      console.warn('Die Änderung konnte nicht gespeichert werden.', e);
      return setFailed(true);
    }
    if (!mini) start();
  };

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={[s.content, small && s.contentSmall, { paddingTop: insets.top + 8, paddingBottom: moment === 'none' ? insets.bottom + 16 : 16 }]}>
        <View style={s.greeting}>
          <View style={s.flex}>
            <Text style={s.small}>{longDate(today)}</Text>
            <Text style={s.title} accessibilityRole="header">{lastTrained === null && !state.begun ? 'Willkommen!' : 'Hallo!'}</Text>
          </View>
          <IconKey label="Profil" icon="person" onPress={() => router.navigate('/profile')} />
          <IconKey label="Einstellungen" icon="settings" onPress={() => router.navigate('/settings')} />
        </View>
        <UpdateCard />
        <Pressable accessibilityRole="button" accessibilityLabel={['Training', status, detail].filter(Boolean).join(', ')} onPress={() => router.navigate('/training')}
          style={({ pressed }) => [s.training, pressed && { opacity: 0.6 }]}>
          <View style={s.flex}>
            <Text style={s.trainingTitle}>Training</Text>
            <Text style={s.status}>{status}</Text>
            {detail && <Text style={s.detail}>{detail}</Text>}
          </View>
          {!Object.values(pain).some(Boolean) && <Taro mood={moodFor(resting ? 'restDay' : moment === 'done' ? 'finished' : 'start')} height={small ? 88 : 112} />}
        </Pressable>
        <WeekStrip open={sheet === 'goal'} onOpen={(open) => setSheet(open ? 'goal' : null)} />
        <View style={s.tiles}>
          <ModuleTile label="Fortschritt" icon="trending-up" status={progressStatus(lastTrained, today)} onPress={() => router.navigate('/progress')} />
          {needs && <ModuleTile label="Ernährung" icon="nutrition" status={nutritionStatus(needs)} onPress={() => router.navigate('/nutrition')} />}
        </View>
      </ScrollView>

      {moment !== 'none' && (
        // Beim Zurückkommen und nach einem Wechsel sperrt der neue Schlüssel die Tasten gegen den zweiten Tipp auf die Taste davor.
        <View key={`${focused}-${sheet}-${moment}-${mini}`} style={[s.action, { paddingBottom: insets.bottom + 8 }]}>
          {failed && <Text style={[s.nextUp, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
          {(moment === 'done' || moment === 'walked') && (
            <View style={s.praise}>
              <Text style={s.praiseTitle}>{moment === 'done' ? 'Geschafft für heute!' : 'Gut gemacht!'}</Text>
              {next && <Text style={s.nextUp}>Als Nächstes: {next.name}</Text>}
            </View>
          )}
          {moment === 'rest' && <BigButton label="Bewegung eintragen" onPress={() => setSheet('activity')} />}
          {resting && <BigButton kind="text" label="Trotzdem trainieren" onPress={start} />}
          {(moment === 'start' || moment === 'resume') && <BigButton label={startAction(state) ?? ''} onPress={start} />}
          {moment === 'start' && cardio === null && <BigButton kind="text" label={mini ? 'Zurück zum geplanten Training' : 'Nur 5 Minuten'} onPress={switchMini} />}
        </View>
      )}
      {sheet === 'activity' && <ActivitySheet onSave={addActivity} onClose={() => setSheet(null)} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: 16, gap: 20 },
  contentSmall: { gap: 12 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 32, lineHeight: 36 },
  training: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: R.surface, backgroundColor: C.surface },
  trainingTitle: { color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 34 },
  status: { color: C.ink, fontFamily: F.regular, fontSize: 18, lineHeight: 24 },
  detail: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  action: { paddingHorizontal: 16, paddingTop: 8 },
  praise: { alignItems: 'center', gap: 4, paddingVertical: 8 },
  praiseTitle: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  nextUp: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
});
