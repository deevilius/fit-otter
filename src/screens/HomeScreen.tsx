import { Redirect, router, useIsFocused } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Taro } from '../components/Taro';
import { BigButton, ModuleTile } from '../components/ui';
import { UpdateCard } from '../components/UpdateCard';
import { longDate } from '../lib/format';
import { moodFor } from '../lib/taro';
import { nutritionStatus, profileStatus, progressStatus, startAction, trainingStatus } from '../lib/modules';
import { C, F } from '../lib/theme';
import { useNeeds, useTodayState, useStorePart } from '../store/useAppStore';

export default function HomeScreen() {
  const { onboarded, postponed, today, lastTrained, pain, profile, restSeconds } = useStorePart('onboarded', 'postponed', 'today', 'lastTrained', 'pain', 'profile', 'restSeconds');
  const insets = useSafeAreaInsets();
  const state = useTodayState();
  const needs = useNeeds();
  const focused = useIsFocused();
  if (!onboarded && !postponed) return <Redirect href="/onboarding" />;
  if (!state) return null;
  const { resting, begun, finished } = state;
  const firstTime = lastTrained === null && !begun;
  const action = startAction(state);

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={[s.content, { paddingTop: insets.top + 8, paddingBottom: action ? 16 : insets.bottom + 16 }]}>
        <View style={s.greeting}>
          <View style={s.flex}>
            <Text style={s.small}>{longDate(today)}</Text>
            <Text style={s.title} accessibilityRole="header">{firstTime ? 'Willkommen!' : 'Hallo!'}</Text>
          </View>
          {!Object.values(pain).some(Boolean) && <Taro mood={moodFor(resting ? 'restDay' : finished ? 'finished' : 'start')} height={104} />}
        </View>
        <UpdateCard />
        <ModuleTile large label="Training" icon="barbell" status={trainingStatus(state)} onPress={() => router.navigate('/training')} />
        <View style={s.tiles}>
          <ModuleTile label="Fortschritt" icon="trending-up" status={progressStatus(lastTrained, today)} onPress={() => router.navigate('/progress')} />
          {needs && <ModuleTile label="Ernährung" icon="nutrition" status={nutritionStatus(needs)} onPress={() => router.navigate('/nutrition')} />}
          <ModuleTile label="Profil" icon="person" status={profileStatus(profile)} onPress={() => router.navigate('/profile')} />
          <ModuleTile label="Einstellungen" icon="settings" status={`Pause ${restSeconds} Sekunden`} onPress={() => router.navigate('/settings')} />
        </View>
      </ScrollView>
      {action && (
        <View style={[s.action, { paddingBottom: insets.bottom + 16 }]}>
          {/* Beim Zurückkommen sperrt der neue Schlüssel die Taste gegen den zweiten Tipp auf die Taste davor. */}
          <BigButton key={String(focused)} label={action} onPress={() => router.navigate('/workout')} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: 16, gap: 16 },
  action: { paddingHorizontal: 16, paddingTop: 8 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 32, lineHeight: 36 },
});
