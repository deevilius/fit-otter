import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '../lib/theme';
import type { Effort } from '../lib/workout';
import { BigButton } from './ui';

/** Fragt einmal je Übung nach der Anstrengung. */
export function EffortView({ name, failed, onAnswer, onSkip }: {
  name: string; failed: boolean; onAnswer: (effort: Effort) => Promise<void>; onSkip: () => void;
}) {
  return (
    <View style={s.screen}>
      <View style={s.head}>
        <Text style={s.support}>{name} ist fertig!</Text>
        <Text style={s.title} accessibilityRole="header">Wie war’s?</Text>
        {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      </View>
      <BigButton kind="plain" label="Leicht" onPress={() => onAnswer('easy')} />
      <BigButton kind="plain" label="Genau richtig" onPress={() => onAnswer('right')} />
      <BigButton kind="plain" label="Schwer" onPress={() => onAnswer('hard')} />
      <BigButton kind="text" label="Überspringen" onPress={onSkip} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  head: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 32, lineHeight: 40, textAlign: 'center' },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 18, lineHeight: 24, textAlign: 'center' },
});
