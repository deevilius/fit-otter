import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { PublicSans_400Regular } from '@expo-google-fonts/public-sans/400Regular';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/ui';
import { C, F } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';

export default function Layout() {
  const insets = useSafeAreaInsets();
  const { status, error, init, refreshDate } = useAppStore();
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
      <Tabs screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: { height: 68 + insets.bottom, paddingTop: 6, backgroundColor: C.surface, borderTopWidth: 0 },
        tabBarLabelStyle: { fontFamily: F.semi, fontSize: 13, lineHeight: 18 },
        tabBarHideOnKeyboard: true,
      }}>
        <Tabs.Screen name="index" options={{ title: 'Start', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'home' : 'home-outline'} color={color as string} size={size} /> }} />
        <Tabs.Screen name="training" options={{ title: 'Training', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'barbell' : 'barbell-outline'} color={color as string} size={size} /> }} />
        <Tabs.Screen name="plan" options={{ title: 'Plan', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'clipboard' : 'clipboard-outline'} color={color as string} size={size} /> }} />
      </Tabs>
    </>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: C.ground, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  text: { color: C.ink, fontFamily: F.semi, fontSize: 18, textAlign: 'center' },
  detail: { color: C.muted, fontFamily: F.regular, fontSize: 14, textAlign: 'center' },
});
