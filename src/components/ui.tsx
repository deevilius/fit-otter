import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, type ComponentProps } from 'react';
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

/** So lange reagiert eine große Taste nach dem Erscheinen nicht, in ms. */
const GUARD_MS = 600;

/**
 * Sperrt eine Taste kurz nach dem Erscheinen und während des Speicherns. Im Training wechselt nach jedem Tipp die Ansicht,
 * und ein doppelter Tipp soll nicht die Taste treffen, die dort gerade erst erscheint.
 */
export function useGuardedPress(onPress: () => void | Promise<void>) {
  const readyAt = useRef(Infinity);
  const busy = useRef(false);
  useEffect(() => { readyAt.current = Date.now() + GUARD_MS; }, []);
  return async () => {
    if (busy.current || Date.now() < readyAt.current) return;
    busy.current = true;
    try {
      await onPress();
    } finally {
      busy.current = false;
    }
  };
}

/** Große Taste fürs Training, gegen Doppeltipps gesperrt. */
export function BigButton({ label, onPress, kind = 'primary', disabled = false }: {
  label: string; onPress: () => void | Promise<void>; kind?: 'primary' | 'plain' | 'text'; disabled?: boolean;
}) {
  const press = useGuardedPress(onPress);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={press}
      style={({ pressed }) => [kind === 'text' ? s.text : s.big, kind === 'plain' && s.bigPlain, disabled && s.disabled, pressed && s.pressed]}>
      <Text style={kind === 'text' ? s.action : [s.bigText, kind === 'plain' && { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** Zeile zum Antippen in einer Auswahl, mit Haken für Erledigtes. */
export function BigRow({ label, onPress, selected = false, done = false }: { label: string; onPress: () => void; selected?: boolean; done?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={done ? `${label}, erledigt` : label} accessibilityState={{ selected }} onPress={onPress}
      style={({ pressed }) => [s.bigRow, selected && s.bigRowOn, pressed && s.pressed]}>
      <Text style={[s.bigRowText, selected && { color: C.ice }]}>{label}</Text>
      {done && <Check size={24} color={C.ice} />}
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

const stepped = (value: string, delta: number, min: number) => formatKg(Math.max(min, (parseNumber(value) ?? min) + delta));

/** Zahl zwischen zwei sehr großen Tasten. Tippen auf die Zahl öffnet die Zifferntastatur. */
export function BigStepper({ name, unit, value, onChange, step, min = 0, valid, compact = false }: {
  name: string; unit: string; value: string; onChange: (text: string) => void; step: number; min?: number; valid: boolean; compact?: boolean;
}) {
  const key = (icon: 'remove' | 'add', label: string, delta: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name} ${label}`} onPress={() => onChange(stepped(value, delta, min))}
      style={({ pressed }) => [s.bigKey, compact && { height: 72 }, pressed && s.pressed]}>
      <Ionicons name={icon} size={40} color={C.ink} />
    </Pressable>
  );
  return (
    <View style={s.stepper}>
      {key('remove', 'verringern', -step)}
      <View style={s.stepperValue}>
        <TextInput style={[s.stepperNumber, !valid && { color: C.problem }]} value={value} onChangeText={onChange} inputMode="decimal"
          selectTextOnFocus maxLength={6} maxFontSizeMultiplier={1.1} accessibilityLabel={name} />
        <Text style={s.stepperUnit} maxFontSizeMultiplier={1.1}>{unit}</Text>
      </View>
      {key('add', 'erhöhen', step)}
    </View>
  );
}

/** Großes Zahlenfeld mit Minus und Plus. Tippen auf die Zahl öffnet die Zifferntastatur. */
export function NumberWell({ label, value, onChange, step, min = 0, valid }: {
  label: string; value: string; onChange: (text: string) => void; step: number; min?: number; valid: boolean;
}) {
  const change = (delta: number) => onChange(stepped(value, delta, min));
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
  big: { minHeight: 96, paddingHorizontal: 16, borderRadius: R.surface, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ice },
  bigPlain: { backgroundColor: C.well },
  bigText: { color: C.ground, fontFamily: F.semi, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  bigRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderRadius: R.control, borderWidth: 2, borderColor: C.surface, backgroundColor: C.surface },
  bigRowOn: { borderColor: C.ice },
  bigRowText: { flex: 1, minWidth: 0, color: C.ink, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bigKey: { width: 88, height: 88, borderRadius: R.surface, alignItems: 'center', justifyContent: 'center', backgroundColor: C.well },
  stepperValue: { flex: 1, minWidth: 0, alignItems: 'center' },
  stepperNumber: { width: '100%', height: 60, padding: 0, color: C.ink, fontFamily: F.number, fontSize: 52, textAlign: 'center', fontVariant: ['tabular-nums'], includeFontPadding: false },
  stepperUnit: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22 },
  iconAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  well: { flex: 1, minWidth: 0, alignItems: 'center', backgroundColor: C.well, borderRadius: R.control, padding: 6 },
  wellLabel: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 18 },
  wellValue: { width: '100%', height: 64, padding: 0, color: C.ink, fontFamily: F.number, fontSize: 56, textAlign: 'center', fontVariant: ['tabular-nums'], includeFontPadding: false },
  keys: { flexDirection: 'row', gap: 6, alignSelf: 'stretch' },
  key: { flex: 1, height: 56, borderRadius: R.key, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
});
