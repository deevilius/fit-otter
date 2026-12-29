import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ACTIVITY, DAY_OPTIONS, PLACE, WEEKDAY } from '../lib/labels';
import type { DayChoice, Week } from '../lib/planRules';
import { C, F, R } from '../lib/theme';
import { BigRow, useGuardedPress } from './ui';

const nameOf = (choice: DayChoice) => (choice.kind === 'strength' ? 'Krafttraining' : ACTIVITY[choice.activity]);

/** Die sieben Wochentage mit dem, was dort geplant ist. */
export function WeekRows({ week, onPick }: { week: Week; onPick: (weekday: number) => void }) {
  return (
    <View style={s.list}>
      {week.map((choice, weekday) => (
        <Pressable key={weekday} accessibilityRole="button" onPress={() => onPick(weekday)}
          accessibilityLabel={`${WEEKDAY[weekday]}: ${choice ? `${nameOf(choice)}, ${PLACE[choice.place]}` : 'Ruhetag'}`}
          style={({ pressed }) => [s.row, !choice && s.free, pressed && { opacity: 0.6 }]}>
          <Text style={s.weekday}>{WEEKDAY[weekday]}</Text>
          <View style={s.flex}>
            <Text style={choice ? s.name : s.small}>{choice ? nameOf(choice) : 'Ruhetag'}</Text>
            {choice && <Text style={s.small}>{PLACE[choice.place]}</Text>}
          </View>
          <Ionicons name={choice ? 'chevron-forward' : 'add'} size={20} color={C.muted} />
        </Pressable>
      ))}
    </View>
  );
}

/** Erscheint unter dem Finger, der gerade den Tag angetippt hat, deshalb die Sperre. */
const Option = ({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) =>
  <BigRow label={label} selected={selected} onPress={useGuardedPress(onPress)} />;

/** Alles, was sich für einen Wochentag wählen lässt. */
export function DayOptions({ value, onChoose }: { value: DayChoice | null; onChoose: (choice: DayChoice | null) => void }) {
  const isValue = (c: DayChoice) => value !== null && nameOf(c) === nameOf(value) && c.place === value.place;
  return (
    <>
      <Option label="Ruhetag" selected={value === null} onPress={() => onChoose(null)} />
      {DAY_OPTIONS.map(({ place, options }) => (
        <View key={place} style={s.list}>
          <Text style={s.section}>{place}</Text>
          {options.map(({ label, choice }) => <Option key={label} label={label} selected={isValue(choice)} onPress={() => onChoose(choice)} />)}
        </View>
      ))}
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  list: { gap: 8 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderRadius: R.control, backgroundColor: C.surface },
  free: { borderWidth: 2, borderColor: C.outline, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: 'transparent' },
  weekday: { width: 104, color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  section: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, paddingTop: 8 },
});
