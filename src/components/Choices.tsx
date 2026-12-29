import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F, R } from '../lib/theme';
import { Chip } from './ui';

/** Karte mit Überschrift für Profil und Einstellungen. */
export function Section({ title, support, children }: { title: string; support?: string; children?: ReactNode }) {
  return (
    <View style={s.card}>
      <Text style={s.title} accessibilityRole="header">{title}</Text>
      {support && <Text style={s.support}>{support}</Text>}
      {children}
    </View>
  );
}

/** Auswahl aus wenigen Möglichkeiten. */
export function Choices<T extends string | number>({ options, selected, onPress }: {
  options: { value: T; label: string }[]; selected: (value: T) => boolean; onPress: (value: T) => void;
}) {
  return (
    <View style={s.chips}>
      {options.map(({ value, label }) => <Chip key={value} label={label} selected={selected(value)} onPress={() => onPress(value)} />)}
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: 12, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
