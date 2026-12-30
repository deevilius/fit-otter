import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatKg, parseNumber } from '../lib/format';
import { C, F, R } from '../lib/theme';

/** Bildschirmhöhe ohne Status- und Navigationsleiste. */
export function useUsableHeight() {
  const { top, bottom } = useSafeAreaInsets();
  return useWindowDimensions().height - top - bottom;
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [s.chip, selected && s.chipOn, pressed && s.pressed]}>
      <Text style={[s.action, selected && { color: C.onAccent }]}>{label}</Text>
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
const GUARD_MS = 350;
/** Länger, wo ein versehentlicher Tipp etwas löscht oder eine Antwort einträgt, die man noch gar nicht gelesen hat. */
const CAREFUL_MS = 600;

/**
 * Sperrt eine Taste kurz nach dem Erscheinen und während des Speicherns. Im Training wechselt nach jedem Tipp die Ansicht,
 * und ein doppelter Tipp soll nicht die Taste treffen, die dort gerade erst erscheint.
 */
export function useGuardedPress(onPress: () => void | Promise<void>, careful = false) {
  const readyAt = useRef(Infinity);
  const busy = useRef(false);
  useEffect(() => { readyAt.current = Date.now() + (careful ? CAREFUL_MS : GUARD_MS); }, [careful]);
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
export function BigButton({ label, onPress, kind = 'primary', disabled = false, picture, careful }: {
  label: string; onPress: () => void | Promise<void>; kind?: 'primary' | 'plain' | 'text'; disabled?: boolean; picture?: ReactNode; careful?: boolean;
}) {
  const press = useGuardedPress(onPress, careful);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={press}
      style={({ pressed }) => [kind === 'text' ? s.text : s.big, kind === 'plain' && s.bigPlain, picture != null && s.bigPictured, disabled && s.disabled, pressed && s.pressed]}>
      {picture}
      <Text style={kind === 'text' ? s.action : [s.bigText, kind === 'plain' && { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** Karte mit Symbol, die zu etwas Weiterem führt. In einer `LinkGroup` ist sie mit `grouped` eine Zeile der gemeinsamen Karte. */
export function LinkRow({ icon, label, support, onPress, grouped = false }: {
  icon: ComponentProps<typeof Ionicons>['name']; label: string; support?: string; onPress: () => void; grouped?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.linkRow, grouped && s.linkGrouped, pressed && s.pressed]}>
      <Ionicons name={icon} size={22} color={C.accent} />
      <View style={s.rowText}>
        <Text style={s.action}>{label}</Text>
        {support && <Text style={s.caption}>{support}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={20} color={C.muted} />
    </Pressable>
  );
}

/** Mehrere `LinkRow` in einer Karte, für alles, was neben der Hauptsache steht. */
export const LinkGroup = ({ children }: { children: ReactNode }) => <View style={s.linkGroup}>{children}</View>;

/** Zeile zum Antippen in einer Auswahl, mit Haken für Erledigtes. `note` nennt, was daran geändert ist, `picture` steht davor. Bei `multi` lassen sich mehrere anhaken. */
export function BigRow({ label, note, onPress, selected = false, done = false, multi = false, picture }: { picture?: ReactNode; label: string; note?: string; onPress: () => void; selected?: boolean; done?: boolean; multi?: boolean }) {
  return (
    <Pressable accessibilityRole={multi ? 'checkbox' : 'button'} accessibilityLabel={[label, note, done && 'erledigt'].filter(Boolean).join(', ')} accessibilityState={multi ? { checked: selected } : { selected }} onPress={onPress}
      style={({ pressed }) => [s.bigRow, selected && s.bigRowOn, pressed && s.pressed]}>
      {picture}
      <View style={s.rowText}>
        <Text style={s.bigRowText}>{label}</Text>
        {note && <Text style={s.bigRowNote}>{note}</Text>}
      </View>
      {(done || (multi && selected)) && <Check size={24} color={C.accent} />}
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

/** Kopfzeile eines Bildschirms mit Zurück. Direkt geöffnet, etwa im Browser, geht es zurück zum Start. */
export function ScreenHeader({ title, caption, children }: { title: string; caption?: string; children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: top + 8 }]}>
      <BackKey />
      <View style={s.headerText}>
        {caption && <Text style={s.caption}>{caption}</Text>}
        <Text style={s.headerTitle} accessibilityRole="header">{title}</Text>
      </View>
      {children}
    </View>
  );
}

export const BackKey = () => (
  <Pressable accessibilityRole="button" accessibilityLabel="Zurück" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    style={({ pressed }) => [s.back, pressed && s.pressed]}>
    <Ionicons name="arrow-back" size={26} color={C.ink} />
  </Pressable>
);

/** Kachel der Startseite mit einer Zeile zum Stand des Moduls. */
export function ModuleTile({ label, status, icon, onPress }: {
  label: string; status: string; icon: ComponentProps<typeof Ionicons>['name']; onPress: () => void;
}) {
  const small = useUsableHeight() < 760;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${status}`} onPress={onPress}
      style={({ pressed }) => [s.tile, small && s.tileSmall, pressed && s.pressed]}>
      <Ionicons name={icon} size={28} color={C.accent} />
      <View>
        <Text style={s.tileTitle}>{label}</Text>
        <Text style={s.caption}>{status}</Text>
      </View>
    </Pressable>
  );
}

/** Kleine Taste mit Symbol für einen eigenen Bildschirm. */
export const IconKey = ({ label, icon, onPress }: { label: string; icon: ComponentProps<typeof Ionicons>['name']; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.back, pressed && s.pressed]}>
    <Ionicons name={icon} size={24} color={C.ink} />
  </Pressable>
);

/** Kräftiger Haken wie im Entwurf. Die Ionicons-Variante ist zu dünn. */
export const Check = ({ size, color }: { size: number; color: string }) => (
  <View style={{
    width: size * 0.45, height: size * 0.85, marginTop: -size * 0.2, borderColor: color,
    borderRightWidth: size * 0.17, borderBottomWidth: size * 0.17, borderRadius: size * 0.05, transform: [{ rotate: '42deg' }],
  }} />
);

/** Wartezeit bis zum Wiederholen beim Gedrückthalten und Abstand der Schritte danach, in ms. */
const HOLD_MS = 500;
const REPEAT_MS = 110;

/** Minus oder Plus. Ein Tipp ist ein Schritt, gedrückt halten läuft weiter. */
function StepKey({ label, icon, size, style, onStep }: { label: string; icon: 'remove' | 'add'; size: number; style: StyleProp<ViewStyle>; onStep: () => void }) {
  const step = useRef(onStep);
  useEffect(() => { step.current = onStep; });
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const stop = () => clearInterval(timer.current);
  useEffect(() => () => clearInterval(timer.current), []);
  const run = () => {
    stop();
    step.current();
    timer.current = setInterval(() => step.current(), REPEAT_MS);
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onStep} onLongPress={run} delayLongPress={HOLD_MS} onPressOut={stop}
      style={({ pressed }) => [style, pressed && s.pressed]}>
      <Ionicons name={icon} size={size} color={C.ink} />
    </Pressable>
  );
}

const stepped = (value: string, delta: number, min: number) => formatKg(Math.max(min, (parseNumber(value) ?? min) + delta));

/** Zahl zwischen zwei sehr großen Tasten. Tippen auf die Zahl öffnet die Zifferntastatur. */
export function BigStepper({ name, unit, value, onChange, step, min = 0, valid, compact = false, tight = false, placeholder }: {
  placeholder?: string; name: string; unit: string; value: string; onChange: (text: string) => void;
  /** Schrittweite oder der nächste Wert nach oben und unten. */
  step: number | ((value: number, up: boolean) => number); min?: number; valid: boolean; compact?: boolean; tight?: boolean;
}) {
  const change = (up: boolean) => {
    const now = parseNumber(value) ?? min;
    onChange(formatKg(Math.max(min, typeof step === 'function' ? step(now, up) : now + (up ? step : -step))));
  };
  const key = (icon: 'remove' | 'add', label: string, up: boolean) => (
    <StepKey label={`${name} ${label}`} icon={icon} size={40} style={[s.bigKey, compact && { height: 72 }]} onStep={() => change(up)} />
  );
  return (
    <View style={s.stepper}>
      {key('remove', 'verringern', false)}
      <View style={s.stepperValue}>
        <TextInput style={[s.stepperNumber, tight && s.stepperTight, !valid && { color: C.problem }]} value={value} onChangeText={onChange} inputMode="decimal"
          selectTextOnFocus maxLength={6} maxFontSizeMultiplier={1.1} accessibilityLabel={name} placeholder={placeholder} placeholderTextColor={C.ghost} />
        <Text style={s.stepperUnit} maxFontSizeMultiplier={1.1}>{unit}</Text>
      </View>
      {key('add', 'erhöhen', true)}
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
        <StepKey label={`${label} verringern`} icon="remove" size={28} style={s.key} onStep={() => change(-step)} />
        <StepKey label={`${label} erhöhen`} icon="add" size={28} style={s.key} onStep={() => change(step)} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  headerText: { flex: 1, minWidth: 0 },
  headerTitle: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30 },
  caption: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  back: { width: 48, height: 48, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  tile: { flexGrow: 1, flexBasis: '40%', minHeight: 132, gap: 20, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  tileSmall: { minHeight: 104, gap: 8, paddingVertical: 12 },
  tileTitle: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  action: { color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.4 },
  chip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: R.control, borderWidth: 2, borderColor: C.outline, backgroundColor: C.surface },
  chipOn: { borderColor: C.accent, backgroundColor: C.accent },
  primary: { minHeight: 64, paddingHorizontal: 16, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent },
  primaryText: { color: C.onAccent, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  compact: { flex: 1, minHeight: 48 },
  compactText: { fontSize: 16, lineHeight: 22 },
  text: { minHeight: 48, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  big: { minHeight: 96, flexDirection: 'row', gap: 16, paddingHorizontal: 24, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent },
  bigPlain: { backgroundColor: C.surface },
  bigPictured: { justifyContent: 'flex-start', gap: 20 },
  bigText: { flexShrink: 1, color: C.onAccent, fontFamily: F.semi, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  bigRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderRadius: R.control, borderWidth: 3, borderColor: C.surface, backgroundColor: C.surface },
  bigRowOn: { borderColor: C.accent },
  bigRowNote: { color: C.highlight, fontFamily: F.semi, fontSize: 14, lineHeight: 20 },
  linkRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderRadius: R.surface, backgroundColor: C.surface },
  linkGroup: { gap: 1, borderRadius: R.surface, overflow: 'hidden', backgroundColor: C.rule },
  linkGrouped: { borderRadius: 0 },
  rowText: { flex: 1, minWidth: 0 },
  bigRowText: { color: C.ink, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bigKey: { width: 88, height: 88, borderRadius: R.surface, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  stepperValue: { flex: 1, minWidth: 0, alignItems: 'center' },
  stepperNumber: { width: '100%', height: 60, padding: 0, color: C.ink, fontFamily: F.semi, fontSize: 52, textAlign: 'center', fontVariant: ['tabular-nums'], includeFontPadding: false },
  stepperTight: { height: 48, fontSize: 44 },
  stepperUnit: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22 },
  iconAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  well: { flex: 1, minWidth: 0, alignItems: 'center', backgroundColor: C.well, borderRadius: R.control, padding: 6 },
  wellLabel: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 18 },
  wellValue: { width: '100%', height: 64, padding: 0, color: C.ink, fontFamily: F.semi, fontSize: 56, textAlign: 'center', fontVariant: ['tabular-nums'], includeFontPadding: false },
  keys: { flexDirection: 'row', gap: 6, alignSelf: 'stretch' },
  key: { flex: 1, height: 56, borderRadius: R.key, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
});
