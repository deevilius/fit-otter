import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatKg, parseNumber } from '../lib/format';
import { C, F, R } from '../lib/theme';

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[s.chip, selected && s.chipOn]}>
      <Text style={[s.action, selected && { color: C.ice }]}>{label}</Text>
    </Pressable>
  );
}

export function Button({ label, onPress, kind = 'primary', disabled = false, compact = false, accessibilityLabel }: {
  label: string; onPress: () => void; kind?: 'primary' | 'text'; disabled?: boolean; compact?: boolean; accessibilityLabel?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [kind === 'primary' ? s.primary : s.text, compact && s.compact, disabled && s.disabled, pressed && s.pressed]}>
      <Text style={[kind === 'primary' ? s.primaryText : s.action, compact && s.compactText]}>{label}</Text>
    </Pressable>
  );
}

export function IconAction({ label, icon, onPress }: { label: string; icon: ComponentProps<typeof Ionicons>['name']; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.iconAction, pressed && s.pressed]}>
      <Ionicons name={icon} size={20} color={C.ink} />
      <Text style={s.action}>{label}</Text>
    </Pressable>
  );
}

/** Kräftiger Haken wie im Entwurf. Die Ionicons-Variante ist zu dünn. */
export const Check = ({ size, color }: { size: number; color: string }) => (
  <View style={{
    width: size * 0.45, height: size * 0.85, marginTop: -size * 0.2, borderColor: color,
    borderRightWidth: size * 0.17, borderBottomWidth: size * 0.17, borderRadius: size * 0.05, transform: [{ rotate: '42deg' }],
  }} />
);

/** Großes Zahlenfeld mit Minus und Plus. Tippen auf die Zahl öffnet die Zifferntastatur. */
export function NumberWell({ label, value, onChange, step, min = 0, valid }: {
  label: string; value: string; onChange: (text: string) => void; step: number; min?: number; valid: boolean;
}) {
  const change = (delta: number) => onChange(formatKg(Math.max(min, (parseNumber(value) ?? min) + delta)));
  return (
    <View style={s.well}>
      <Text style={s.wellLabel}>{label}</Text>
      <TextInput style={[s.wellValue, !valid && { color: C.problem }]} value={value} onChangeText={onChange} inputMode="decimal"
        selectTextOnFocus maxLength={6} maxFontSizeMultiplier={1.1} accessibilityLabel={label} />
      <View style={s.keys}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} verringern`} onPress={() => change(-step)}
          style={({ pressed }) => [s.key, pressed && s.pressed]}>
          <Ionicons name="remove" size={28} color={C.ink} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} erhöhen`} onPress={() => change(step)}
          style={({ pressed }) => [s.key, pressed && s.pressed]}>
          <Ionicons name="add" size={28} color={C.ink} />
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  action: { color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.4 },
  chip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: R.control, borderWidth: 1, borderColor: C.rule },
  chipOn: { backgroundColor: C.well },
  primary: { minHeight: 64, paddingHorizontal: 16, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ice },
  primaryText: { color: C.ground, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  compact: { flex: 1, minHeight: 48 },
  compactText: { fontSize: 16, lineHeight: 22 },
  text: { minHeight: 48, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  iconAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  well: { flex: 1, minWidth: 0, alignItems: 'center', backgroundColor: C.well, borderRadius: R.control, padding: 6 },
  wellLabel: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 18 },
  wellValue: { width: '100%', height: 64, padding: 0, color: C.ink, fontFamily: F.number, fontSize: 56, textAlign: 'center', fontVariant: ['tabular-nums'], includeFontPadding: false },
  keys: { flexDirection: 'row', gap: 6, alignSelf: 'stretch' },
  key: { flex: 1, height: 56, borderRadius: R.key, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
});
