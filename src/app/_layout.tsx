import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { PublicSans_400Regular } from '@expo-google-fonts/public-sans/400Regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/ui';
import { C, F } from '../lib/theme';
import { useStorePart } from '../store/useAppStore';

export default function Layout() {
  const { status, error, init, refreshDate } = useStorePart('status', 'error', 'init', 'refreshDate');
  const [fontsLoaded, fontError] = useFonts({ Fredoka_600SemiBold, PublicSans_400Regular });

  useEffect(() => {
    init();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') refreshDate(); });
    return () => sub.remove();
  }, [init, refreshDate]);

  if (status !== 'ready' || !(fontsLoaded || fontError)) {
    return (
      <View style={s.center}>
        <StatusBar style="dark" />
        {status !== 'error' ? <ActivityIndicator color={C.accent} size="large" /> : (
          <>
            <Text style={s.text}>Die Trainingsdaten konnten nicht geladen werden.</Text>
            <Text style={s.detail}>{error}</Text>
            <Button label="Erneut versuchen" onPress={init} />
          </>
        )}
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.ground } }} />
    </>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: C.ground, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  text: { color: C.ink, fontFamily: F.semi, fontSize: 18, textAlign: 'center' },
  detail: { color: C.muted, fontFamily: F.regular, fontSize: 14, textAlign: 'center' },
});
