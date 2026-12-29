import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Choices, Section } from '../components/Choices';
import { Chip, ScreenHeader } from '../components/ui';
import type { Joint } from '../db/types';
import { formatKg, pastDay } from '../lib/format';
import { EVERYDAY, EXPERIENCE, GOAL, JOINT, SEX } from '../lib/labels';
import { birthYears, HEIGHT_CM, readWithin, WEIGHT_KG } from '../lib/profile';
import { C, F, R } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';

const entries = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

export default function ProfileScreen() {
  const { profile, bodyWeights, today, saveProfile, saveBodyWeight } = useAppStore();
  const insets = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);
  const save = (task: Promise<void>) => {
    task.then(() => setFailed(false), (e) => {
      console.warn('Das Profil konnte nicht gespeichert werden.', e);
      setFailed(true);
    });
  };
  /** Ein zweiter Tipp nimmt die Angabe zurück. */
  const choose = <K extends 'goal' | 'experience' | 'sex' | 'everyday'>(key: K) => ({
    selected: (value: string) => profile[key] === value,
    onPress: (value: NonNullable<(typeof profile)[K]>) => save(saveProfile({ [key]: profile[key] === value ? null : value })),
  });
  const joints = profile.joints ?? [];
  const toggle = (joint: Joint) => save(saveProfile({ joints: joints.includes(joint) ? joints.filter((j) => j !== joint) : [...joints, joint] }));
  const weight = bodyWeights.at(-1);

  return (
    <KeyboardAvoidingView behavior="padding" style={s.screen}>
      <ScreenHeader title="Profil" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 24 }]}>
        <Text style={s.intro}>Alles ist freiwillig und wird sofort gespeichert. Ziel, Erfahrung und Beschwerden gelten für den nächsten Plan, dein jetziger ändert sich nicht.</Text>
        {failed && <Text style={[s.intro, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
        <Section title="Ziel"><Choices options={entries(GOAL)} {...choose('goal')} /></Section>
        <Section title="Erfahrung mit Krafttraining"><Choices options={entries(EXPERIENCE)} {...choose('experience')} /></Section>
        <Section title="Beschwerden">
          <View style={s.chips}>
            <Chip label="Keine" selected={profile.joints?.length === 0} onPress={() => save(saveProfile({ joints: profile.joints?.length === 0 ? null : [] }))} />
            {entries(JOINT).map(({ value, label }) => <Chip key={value} label={label} selected={joints.includes(value)} onPress={() => toggle(value)} />)}
          </View>
        </Section>
        <Section title="Körper" support="Für die Richtwerte unter Ernährung.">
          <NumberField label="Größe" unit="cm" range={HEIGHT_CM} initial={profile.heightCm} onSave={(heightCm) => save(saveProfile({ heightCm }))} />
          <NumberField label="Gewicht" unit="kg" range={WEIGHT_KG} initial={weight?.kg ?? null} onSave={(kg) => { if (kg !== null) save(saveBodyWeight(kg)); }}
            note={weight && weight.date < today ? `Zuletzt eingetragen ${pastDay(weight.date, today)}` : undefined} />
          <NumberField label="Geburtsjahr" range={birthYears(today)} whole initial={profile.birthYear} onSave={(birthYear) => save(saveProfile({ birthYear }))} />
        </Section>
        <Section title="Geschlecht" support="Der Energiebedarf wird für Frauen und Männer verschieden berechnet."><Choices options={entries(SEX)} {...choose('sex')} /></Section>
        <Section title="Alltag ohne Training"><Choices options={entries(EVERYDAY)} {...choose('everyday')} /></Section>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Zahlenfeld, das jeden gültigen Wert sofort speichert. Leer heißt: keine Angabe. */
function NumberField({ label, unit, range, whole = false, initial, note, onSave }: {
  label: string; unit?: string; range: { min: number; max: number }; whole?: boolean; initial: number | null; note?: string; onSave: (value: number | null) => void;
}) {
  const [text, setText] = useState(initial === null ? '' : formatKg(initial));
  const [editing, setEditing] = useState(false);
  const read = (input: string) => {
    const value = readWithin(input, range);
    return value !== null && whole && !Number.isInteger(value) ? null : value;
  };
  const wrong = text.trim() !== '' && read(text) === null;
  const change = (next: string) => {
    setText(next);
    const value = read(next);
    if (value !== null || next.trim() === '') onSave(value);
  };
  return (
    <View style={s.field}>
      <View style={s.fieldRow}>
        <Text style={s.label}>{label}</Text>
        <TextInput style={s.input} value={text} onChangeText={change} onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
          inputMode={whole ? 'numeric' : 'decimal'} selectTextOnFocus maxLength={5} accessibilityLabel={unit ? `${label} in ${unit}` : label} />
        <Text style={s.unit}>{unit}</Text>
      </View>
      {wrong && !editing ? <Text style={[s.note, { color: C.problem }]}>Nicht gespeichert. Möglich sind {range.min} bis {range.max}.</Text>
        : note && <Text style={s.note}>{note}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  content: { paddingHorizontal: 16, gap: 16 },
  intro: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  field: { gap: 4 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1, minWidth: 0, color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  input: {
    width: 112, minHeight: 56, paddingHorizontal: 12, borderRadius: R.control, backgroundColor: C.well, color: C.ink, fontFamily: F.semi, fontSize: 22,
    textAlign: 'center', fontVariant: ['tabular-nums'],
  },
  unit: { width: 28, color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22 },
  note: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
});
