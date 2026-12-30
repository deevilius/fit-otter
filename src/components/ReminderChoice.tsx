import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { canRemind } from '../reminders/notifier';
import { REMIND_HOUR } from '../lib/reminders';
import { C, F } from '../lib/theme';
import { useStorePart } from '../store/useAppStore';
import { Choices, Section } from './Choices';
import { Button } from './ui';

export const REMIND_TEXT = `Nur wenn es für dein Wochenziel knapp wird, höchstens einmal am Tag, gegen ${REMIND_HOUR} Uhr.`;

/** Erinnerungen in den Einstellungen. */
export function ReminderSection() {
  const { remind, remindAllowed, setRemind } = useStorePart('remind', 'remindAllowed', 'setRemind');
  const [failed, setFailed] = useState(false);
  if (!canRemind) return null;
  const choose = async (on: boolean) => {
    try {
      await setRemind(on);
      setFailed(false);
    } catch (e) {
      console.warn('Die Erinnerung konnte nicht umgestellt werden.', e);
      setFailed(true);
    }
  };
  return (
    <Section title="Ans Wochenziel erinnern" support={REMIND_TEXT}>
      <Choices options={[{ value: 'on', label: 'An' }, { value: 'off', label: 'Aus' }]} selected={(v) => (v === 'on') === !!remind} onPress={(v) => void choose(v === 'on')} />
      {remind && remindAllowed === false && (
        <View>
          <Text style={s.problem} accessibilityLiveRegion="polite">Dein Handy erlaubt Fitaroo keine Benachrichtigungen. Solange kommt keine Erinnerung.</Text>
          <Button kind="text" label="Einstellungen des Handys öffnen" onPress={() => { Linking.openSettings().catch(() => setFailed(true)); }} />
        </View>
      )}
      {failed && <Text style={s.problem} accessibilityLiveRegion="polite">Das hat nicht geklappt. Versuch es noch einmal.</Text>}
    </Section>
  );
}

const s = StyleSheet.create({
  problem: { color: C.problem, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
});
