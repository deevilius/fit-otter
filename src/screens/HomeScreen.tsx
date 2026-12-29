import { Redirect, router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Taro } from '../components/Taro';
import { ModuleTile } from '../components/ui';
import { UpdateCard } from '../components/UpdateCard';
import { longDate } from '../lib/format';
import { journeyStatus } from '../lib/journey';
import { moodFor } from '../lib/taro';
import { nutritionStatus, profileStatus, progressStatus, trainingStatus } from '../lib/modules';
import { C, F } from '../lib/theme';
import { useAppStore, useNeeds, useTodayState } from '../store/useAppStore';

export default function HomeScreen() {
  const { onboarded, postponed, today, lastTrained, pain, profile, restSeconds, journey } = useAppStore();
  const insets = useSafeAreaInsets();
  const state = useTodayState();
  const needs = useNeeds();
  if (!onboarded && !postponed) return <Redirect href="/onboarding" />;
  if (!state) return null;
  const { resting, begun, finished } = state;
  const firstTime = lastTrained === null && !begun;

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <View style={s.greeting}>
        <View style={s.flex}>
          <Text style={s.small}>{longDate(today)}</Text>
          <Text style={s.title} accessibilityRole="header">{firstTime ? 'Willkommen!' : 'Hallo!'}</Text>
        </View>
        {!Object.values(pain).some(Boolean) && <Taro mood={moodFor(resting ? 'restDay' : finished ? 'finished' : 'start')} height={104} />}
      </View>
      <UpdateCard />
      <ModuleTile large label="Training" icon="barbell" status={trainingStatus(state)} onPress={() => router.navigate('/training')} />
      <ModuleTile wide label="Weltreise" icon="earth" status={journeyStatus(journey)} onPress={() => router.navigate('/journey')} />
      <View style={s.tiles}>
        <ModuleTile label="Fortschritt" icon="trending-up" status={progressStatus(lastTrained, today)} onPress={() => router.navigate('/progress')} />
        {needs && <ModuleTile label="Ernährung" icon="nutrition" status={nutritionStatus(needs)} onPress={() => router.navigate('/nutrition')} />}
        <ModuleTile label="Profil" icon="person" status={profileStatus(profile)} onPress={() => router.navigate('/profile')} />
        <ModuleTile label="Einstellungen" icon="settings" status={`Pause ${restSeconds} Sekunden`} onPress={() => router.navigate('/settings')} />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: 16, gap: 16 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 32, lineHeight: 36 },
});
