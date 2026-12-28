import { StyleSheet, Text, View } from 'react-native';
import { formatClock } from '../lib/format';
import { C, F } from '../lib/theme';

/** Große Uhr. Fredoka hat verschieden breite Ziffern, feste Breiten halten sie ruhig. */
export function Clock({ seconds }: { seconds: number }) {
  const text = formatClock(seconds);
  const long = text.length > 5; // ab 100 Minuten
  return (
    <View style={s.clock} accessible accessibilityRole="timer" accessibilityLabel={text}>
      {[...text].map((char, i) => (
        <Text key={i} style={[s.digit, long && s.digitLong, char === ':' && (long ? s.colonLong : s.colon)]} maxFontSizeMultiplier={1.1}>{char}</Text>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  clock: { flexDirection: 'row' },
  digit: { width: 68, color: C.ink, fontFamily: F.semi, fontSize: 104, lineHeight: 116, textAlign: 'center' },
  digitLong: { width: 54, fontSize: 80 },
  colon: { width: 34 },
  colonLong: { width: 28 },
});
