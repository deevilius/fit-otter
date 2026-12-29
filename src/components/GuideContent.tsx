import * as Linking from 'expo-linking';
import { StyleSheet, Text, View } from 'react-native';
import type { Guide } from '../content/exercises';
import { C, F, R } from '../lib/theme';
import { Figure } from './Figure';
import { Sheet } from './Sheet';
import { Button } from './ui';

/** Figur, drei Schritte und der häufigste Fehler. */
export function GuideContent({ name, guide, height }: { name: string; guide: Guide; height: number }) {
  const { steps, mistake, source } = guide;
  return (
    <>
      <View style={s.stage}><Figure move={guide.move} label={`Figur macht vor: ${name}`} height={height} /></View>
      <View style={s.card}>
        {steps.map((step, i) => (
          <View key={step} style={s.step}>
            <Text style={s.number} maxFontSizeMultiplier={1.2}>{i + 1}</Text>
            <Text style={s.text}>{step}</Text>
          </View>
        ))}
      </View>
      <View style={s.card}>
        <Text style={s.label}>Häufigster Fehler</Text>
        <Text style={s.text}>{mistake}</Text>
      </View>
      <View style={s.source}>
        <Button compact kind="text" label={`Quelle: ${source.name}${source.related ? ' (ähnliche Übung)' : ''}`}
          onPress={() => { Linking.openURL(source.url).catch(() => {}); }} />
      </View>
    </>
  );
}

/** Die Anleitung zum Nachlesen während des Trainings. */
export const GuideSheet = ({ name, guide, onClose }: { name: string; guide: Guide; onClose: () => void }) => (
  <Sheet caption="Wie geht das?" title={name} onBack={onClose} onClose={onClose}>
    <GuideContent name={name} guide={guide} height={230} />
    <Text style={s.cue}>{guide.cue}</Text>
  </Sheet>
);

const s = StyleSheet.create({
  stage: { alignItems: 'center' },
  card: { gap: 12, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  step: { flexDirection: 'row', gap: 12 },
  number: { width: 28, height: 28, borderRadius: 14, overflow: 'hidden', backgroundColor: C.accent, color: C.onAccent, fontFamily: F.semi, fontSize: 16, lineHeight: 28, textAlign: 'center' },
  text: { flex: 1, color: C.ink, fontFamily: F.regular, fontSize: 17, lineHeight: 24 },
  label: { color: C.muted, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  cue: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  source: { alignItems: 'center' },
});
