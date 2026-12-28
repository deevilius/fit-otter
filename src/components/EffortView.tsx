import { StyleSheet, Text, View } from 'react-native';
import { EFFORT_MOOD, effortKlotz, moodFor } from '../lib/klotz';
import { C, F } from '../lib/theme';
import type { Effort } from '../lib/workout';
import { Klotz } from './Klotz';
import { BigButton, useUsableHeight } from './ui';

/** Fragt einmal je Übung nach der Anstrengung. */
export function EffortView({ name, pain, failed, onAnswer, onSkip }: {
  /** Schmerz zu dieser Übung gemeldet, dann bleibt Klotz weg. */
  pain: boolean;
  name: string; failed: boolean; onAnswer: (effort: Effort) => Promise<void>; onSkip: () => void;
}) {
  const klotz = effortKlotz(useUsableHeight());
  const face = (effort: Effort) => (pain ? undefined : <Klotz still mood={EFFORT_MOOD[effort]} height={56} />);
  return (
    <View style={s.screen}>
      <View style={s.head}>
        {klotz > 0 && !pain && !failed && <Klotz mood={moodFor('effort')} height={klotz} />}
        <Text style={s.support}>{name} ist fertig!</Text>
        <Text style={s.title} accessibilityRole="header">Wie war’s?</Text>
        {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      </View>
      <BigButton kind="plain" label="Leicht" picture={face('easy')} onPress={() => onAnswer('easy')} />
      <BigButton kind="plain" label="Genau richtig" picture={face('right')} onPress={() => onAnswer('right')} />
      <BigButton kind="plain" label="Schwer" picture={face('hard')} onPress={() => onAnswer('hard')} />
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
