import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Choices, Section } from '../components/Choices';
import { ReminderSection } from '../components/ReminderChoice';
import { ScreenHeader } from '../components/ui';
import { UpdateSection } from '../components/UpdateSection';
import { C, F } from '../lib/theme';
import { REST_CHOICES } from '../lib/workout';
import { useAppStore } from '../store/useAppStore';

export default function SettingsScreen() {
  const restSeconds = useAppStore((st) => st.restSeconds);
  const setRestSeconds = useAppStore((st) => st.setRestSeconds);
  // Mit einem offenen Update kommt man vom Hinweis auf der Startseite. Beim Suchen hier soll dagegen nichts verspringen.
  const [updateFirst] = useState(() => useAppStore.getState().update !== null);
  const insets = useSafeAreaInsets();
  return (
    <View style={s.screen}>
      <ScreenHeader title="Einstellungen" />
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 24 }]}>
        {updateFirst && <UpdateSection />}
        <Section title="Pause nach einem Satz" support="Gilt ab der nächsten Pause.">
          <Choices options={REST_CHOICES.map((value) => ({ value, label: `${value} Sekunden` }))} selected={(v) => v === restSeconds} onPress={setRestSeconds} />
        </Section>
        <ReminderSection />
        {!updateFirst && <UpdateSection />}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  content: { paddingHorizontal: 16, gap: 16 },
  text: { color: C.ink, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
});
