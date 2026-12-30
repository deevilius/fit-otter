import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { showHint } from '../lib/update';
import { C, F, R } from '../lib/theme';
import { useStorePart } from '../store/useAppStore';
import { Button } from './ui';

/** Hinweis auf eine neue Version. Geladen wird sie in den Einstellungen. */
export function UpdateCard() {
  const { update, updateCheck, updateDismissed, dismissUpdate } = useStorePart('update', 'updateCheck', 'updateDismissed', 'dismissUpdate');
  if (!update || !showHint(update, updateCheck, updateDismissed)) return null;
  return (
    <View style={s.card}>
      <Text style={s.title}>Version {update.version} ist da</Text>
      <View style={s.actions}>
        <Button compact kind="text" label="Später" accessibilityLabel="Update später" onPress={dismissUpdate} />
        <Button compact label="Ansehen" accessibilityLabel="Update ansehen" onPress={() => router.navigate('/settings')} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.surface, padding: 16, gap: 12 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  actions: { flexDirection: 'row', gap: 8 },
});
