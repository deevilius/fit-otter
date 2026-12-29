import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { journeyNote } from '../lib/journey';
import { C, F, R } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';
import { useGuardedPress } from './ui';

/** Nach dem Training: wie weit Taro damit gekommen ist. Führt zur Weltreise. */
export function JourneyNote() {
  const { title, text } = journeyNote(useAppStore((st) => st.journey));
  // Der Abschluss erscheint direkt nach „Wie war’s?“. Ein Doppeltipp dort soll hier nichts öffnen.
  const open = useGuardedPress(() => router.navigate('/journey'));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title} ${text}. Weltreise öffnen`} onPress={open}
      style={({ pressed }) => [s.card, pressed && { opacity: 0.6 }]}>
      <Ionicons name="earth" size={28} color={C.accent} />
      <View style={s.flex}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.text}>{text}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={C.muted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  flex: { flex: 1, minWidth: 0 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  text: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22 },
});
