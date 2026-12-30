import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import { moodFor, restTaro } from '../lib/taro';
import { C, F } from '../lib/theme';
import { restLeft } from '../lib/workout';
import { Clock } from './Clock';
import { Taro } from './Taro';
import { BigButton, useUsableHeight } from './ui';

/** So lange vibriert das Handy am Ende der Pause. */
const BUZZ_MS = 500;
const BUZZ_WITHIN_MS = 2000;

/** Etwas früher als die Uhr, sonst räumt ihr Ende die Vibration weg, bevor sie beginnt. */
const BUZZ_EARLY_MS = 100;

/** Lässt das Handy am Ende der Pause kurz vibrieren, auch solange „Wie war’s?“ offen ist. */
export function RestBuzz({ endsAt }: { endsAt: number }) {
  useEffect(() => {
    const wait = endsAt - BUZZ_EARLY_MS - Date.now();
    if (wait <= 0) return;
    const timer = setTimeout(() => {
      // Wer erst viel später zurückkommt, merkt selbst, dass die Pause vorbei ist.
      if (Date.now() - endsAt < BUZZ_WITHIN_MS) Vibration.vibrate(BUZZ_MS);
    }, wait);
    return () => clearTimeout(timer);
  }, [endsAt]);
  return null;
}

/** Große Pausenuhr. Läuft sie ab, geht es von selbst weiter. */
export function RestView({ endsAt, next, pain, failed, onExtend, onDone, onUndo }: {
  /** Schmerz zu dieser Übung gemeldet, dann bleibt Taro weg. */
  pain: boolean;
  endsAt: number; next: string; failed: boolean; onExtend: () => void; onDone: () => void;
  /** Fehlt, wenn die Übung inzwischen getauscht ist: Der Satz ließe sich danach nicht neu eintragen. */
  onUndo?: () => Promise<void>;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const taro = restTaro(useUsableHeight());
  const left = restLeft(endsAt, now);
  const over = left === 0;
  useEffect(() => { if (over) onDone(); }, [over, onDone]);

  return (
    <>
      <ScrollView style={s.flex} contentContainerStyle={s.content}>
        <Text style={s.title} accessibilityRole="header">Kurz verschnaufen</Text>
        {taro > 0 && !pain && !failed && <Taro mood={moodFor('rest')} height={taro} />}
        <Clock seconds={left} />
        <View>
          <Text style={s.support}>Gleich</Text>
          <Text style={s.next}>{next}</Text>
        </View>
        {failed && <Text style={[s.support, { color: C.problem }]}>Das hat nicht geklappt. Versuch es noch einmal.</Text>}
      </ScrollView>
      <View style={s.footer}>
        <View style={s.row}>
          {onUndo && <BigButton kind="text" label="Rückgängig" onPress={onUndo} />}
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
  support: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  next: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  footer: { paddingHorizontal: 16, gap: 4 },
});
