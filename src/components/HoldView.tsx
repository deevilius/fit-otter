import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Guide } from '../content/exercises';
import { introFigure } from '../lib/taro';
import { C, F } from '../lib/theme';
import { holdLine } from '../lib/voice';
import { holdAt } from '../lib/workout';
import { Clock } from './Clock';
import { Figure } from './Figure';
import { KeepAwake } from './Sheet';
import { useAnnounce } from './VoiceKey';
import { BigButton, useUsableHeight } from './ui';

/** Uhr für Halteübungen: kurz in Position gehen, dann zählt sie hoch. */
export function HoldView({ name, guide, target: [min, max], failed, onDone, onCancel }: {
  name: string; guide: Guide; target: [number, number]; failed: boolean; onDone: (seconds: number) => Promise<void>; onCancel: () => void;
}) {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  // Nach „Fertig“ bleibt die Zeit stehen, auch wenn das Speichern misslingt.
  const [stopped, setStopped] = useState<number | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, []);
  const { ready, seconds } = holdAt(startedAt, stopped ?? now);
  useAnnounce(stopped === null ? holdLine({ ready, seconds }, [min, max]) : null);
  const figure = introFigure(useUsableHeight());

  const finish = async () => {
    const at = stopped ?? Date.now();
    setStopped(at);
    await onDone(Math.max(1, holdAt(startedAt, at).seconds));
  };

  return (
    <>
      <KeepAwake tag="halten" />
      <View style={s.content}>
        <Text style={s.title} accessibilityRole="header">{ready > 0 ? 'Geh in Position' : name}</Text>
        <Figure move={guide.move} label={`Figur macht vor: ${name}`} height={figure} />
        <Clock seconds={ready > 0 ? ready : seconds} />
        <Text style={s.support}>
          {ready > 0 ? guide.cue : seconds >= max ? 'Stark, das reicht!' : seconds >= min ? 'Ziel geschafft. Alles Weitere ist Bonus.' : `Ziel: ${min === max ? min : `${min} bis ${max}`} Sekunden`}
        </Text>
        {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      </View>
      <View style={s.footer}>
        {ready > 0 ? <BigButton key="abbrechen" kind="text" label="Abbrechen" onPress={onCancel} /> : <BigButton key="fertig" label="Fertig" onPress={finish} />}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 12 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 34, textAlign: 'center' },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 18, lineHeight: 24, textAlign: 'center' },
  footer: { minHeight: 80, justifyContent: 'flex-end', paddingHorizontal: 16 },
});
