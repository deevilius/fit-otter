import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { longDate, weekOf } from '../lib/format';
import { C, F, R } from '../lib/theme';
import { weekGoal } from '../lib/week';
import { useStorePart } from '../store/useAppStore';
import { DayTaro } from './Taro';
import { GoalSheet } from './TodaySheets';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** Stand des Wochenziels und die sieben Tage. Ein Tipp auf die Zeile ändert das Ziel. Der Bildschirm kennt `open`, damit er seine Tasten nach dem Schließen sperrt. */
export function WeekStrip({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
  const { plan, today, trainedDates, setWeekGoal } = useStorePart('plan', 'today', 'trainedDates', 'setWeekGoal');
  if (!plan) return null;
  const week = weekGoal(plan, trainedDates);
  return (
    <View>
      <Pressable accessibilityRole="button" onPress={() => onOpen(true)} accessibilityLabel={`Diese Woche: ${week.done} von ${week.goal} Tagen. Wochenziel ändern`}
        style={({ pressed }) => [s.goal, pressed && s.pressed]}>
        <Text style={s.label}>{week.reached ? 'Wochenziel geschafft!' : 'Diese Woche'}</Text>
        <Text style={s.count}>{week.done} von {week.goal}</Text>
        <Ionicons name="chevron-forward" size={20} color={C.muted} />
      </Pressable>
      <View style={s.dates}>
        {weekOf(today).map((date, i) => {
          const trained = trainedDates.includes(date);
          const isToday = date === today;
          return (
            <View key={date} style={s.date} accessible accessibilityLabel={`${longDate(date)}${isToday ? ', heute' : ''}${trained ? ', trainiert' : ''}`}>
              <DayTaro size={44} trained={trained} />
              <View style={[s.weekday, isToday && s.weekdayToday]}>
                <Text style={[s.weekdayText, isToday && { color: C.onAccent }]}>{WEEKDAYS[i]}</Text>
              </View>
            </View>
          );
        })}
      </View>
      {open && <GoalSheet goal={plan.targetDaysPerWeek} onPick={setWeekGoal} onClose={() => onOpen(false)} />}
    </View>
  );
}

const s = StyleSheet.create({
  pressed: { opacity: 0.6 },
  goal: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1, minWidth: 0, color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  count: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  dates: { flexDirection: 'row', gap: 8, paddingTop: 8 },
  date: { flex: 1, alignItems: 'center', gap: 4 },
  weekday: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: R.pill },
  weekdayToday: { backgroundColor: C.accent },
  weekdayText: { color: C.ink, fontFamily: F.semi, fontSize: 14, lineHeight: 18 },
});
