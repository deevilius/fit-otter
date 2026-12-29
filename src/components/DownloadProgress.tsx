import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '../lib/theme';
import { KeepAwake } from './Sheet';
import { Button } from './ui';

/** Fortschritt eines Downloads mit Abbrechen. Hält den Bildschirm an, `tag` unterscheidet den Zweck. */
export function DownloadProgress({ share, tag, onCancel }: { share: number; tag: string; onCancel: () => void }) {
  const percent = Math.min(100, Math.floor(share * 100));
  return (
    <>
      <KeepAwake tag={tag} />
      <Text style={s.percent} accessibilityLiveRegion="polite">{percent} %</Text>
      <View style={s.track}><View style={[s.bar, { width: `${percent}%` }]} /></View>
      <Button kind="text" label="Abbrechen" onPress={onCancel} />
    </>
  );
}

const s = StyleSheet.create({
  percent: { color: C.ink, fontFamily: F.semi, fontSize: 32, lineHeight: 40, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.track },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.accent },
});
