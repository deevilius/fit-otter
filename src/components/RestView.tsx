import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatClock } from '../lib/format';
import { C, F } from '../lib/theme';
import { restLeft } from '../lib/workout';
import { BigButton } from './ui';

/** Große Pausenuhr. Läuft sie ab, geht es von selbst weiter. */
export function RestView({ endsAt, next, failed, onExtend, onDone, onUndo }: {
  endsAt: number; next: string; failed: boolean; onExtend: () => void; onDone: () => void; onUndo: () => Promise<void>;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const left = restLeft(endsAt, now);
  const over = left === 0;
  useEffect(() => { if (over) onDone(); }, [over, onDone]);

  return (
    <>
      <ScrollView style={s.flex} contentContainerStyle={s.content}>
        <Text style={s.title} accessibilityRole="header">Pause</Text>
        <Text style={s.clock} maxFontSizeMultiplier={1.1} accessibilityRole="timer">{formatClock(left)}</Text>
        <View>
          <Text style={s.support}>Gleich</Text>
          <Text style={s.next}>{next}</Text>
        </View>
        {failed && <Text style={[s.support, { color: C.problem }]}>Das hat nicht geklappt. Versuch es noch einmal.</Text>}
      </ScrollView>
      <View style={s.footer}>
        <View style={s.row}>
          <BigButton kind="text" label="Rückgängig" onPress={onUndo} />
          <BigButton kind="text" label="+ 30 Sekunden" onPress={onExtend} />
        </View>
        <BigButton label="Weiter" onPress={onDone} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 12 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 34 },
  clock: { color: C.ice, fontFamily: F.number, fontSize: 112, lineHeight: 120, fontVariant: ['tabular-nums'] },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  next: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  footer: { paddingHorizontal: 16, gap: 4 },
});
