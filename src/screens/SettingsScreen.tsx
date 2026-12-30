import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Choices, Section } from '../components/Choices';
import { ReminderSection } from '../components/ReminderChoice';
import { ScreenHeader } from '../components/ui';
import { UpdateSection } from '../components/UpdateSection';
import { C, F } from '../lib/theme';
import { REST_CHOICES } from '../lib/workout';
import { useAppStore } from '../store/useAppStore';
import { say } from '../voice/speaker';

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
        <VoiceSection />
        <ReminderSection />
        {!updateFirst && <UpdateSection />}
      </ScrollView>
    </View>
  );
}

/** Ansagen im Training. Ohne deutsche Stimme steht hier, woher man eine bekommt. */
function VoiceSection() {
  const { voice, voiceFound, setVoice, checkVoice } = useAppStore();
  useEffect(() => { void checkVoice(); }, [checkVoice]);
  const choose = async (on: boolean) => {
    await setVoice(on);
    if (on && voiceFound === true) await say('Hallo! So klinge ich im Training.');
  };
  return (
    <Section title="Stimme im Training" support="Nennt Übung und Merksatz, zählt beim Halten mit und meldet das Ende der Pause.">
      <Choices options={[{ value: 'on', label: 'An' }, { value: 'off', label: 'Aus' }]} selected={(v) => (v === 'on') === voice}
        onPress={(v) => { choose(v === 'on').catch((e) => console.warn('Die Stimme konnte nicht umgeschaltet werden.', e)); }} />
      {voice && voiceFound === 'broken' && <Text style={s.text}>Die Sprachausgabe antwortet nicht. Schließ Fitaroo ganz und öffne es noch einmal.</Text>}
      {voice && voiceFound === false && (
        <Text style={s.text}>Auf diesem Gerät fehlt eine deutsche Stimme, deshalb bleibt es still. Auf dem Handy lädst du sie in den Android-Einstellungen unter „Sprachausgabe“.</Text>
      )}
    </Section>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  content: { paddingHorizontal: 16, gap: 16 },
  text: { color: C.ink, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
});
