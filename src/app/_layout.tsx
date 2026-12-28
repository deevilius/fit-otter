import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/ui';
import { C } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';

export default function Layout() {
  const { status, error, init, refreshDate } = useAppStore();

  useEffect(() => {
    init();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') refreshDate(); });
    return () => sub.remove();
  }, [init, refreshDate]);

  if (status !== 'ready') {
    return (
      <View style={s.center}>
        <StatusBar style="light" />
        {status === 'loading' ? <ActivityIndicator color={C.accent} size="large" /> : (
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
      <StatusBar style="light" />
      <Tabs screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line },
        tabBarHideOnKeyboard: true,
      }}>
        <Tabs.Screen name="index" options={{ title: 'Heute', tabBarIcon: ({ color, size }) => <Ionicons name="barbell" color={color as string} size={size} /> }} />
        <Tabs.Screen name="plan" options={{ title: 'Plan', tabBarIcon: ({ color, size }) => <Ionicons name="list" color={color as string} size={size} /> }} />
      </Tabs>
    </>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  text: { color: C.text, fontSize: 18, textAlign: 'center' },
  detail: { color: C.muted, fontSize: 14, textAlign: 'center' },
});
