import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Plan, PlanDay } from '../db/types';
import { parseNumber } from '../lib/format';
import { WEEKDAY } from '../lib/labels';
import { C, F, R } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';
import { Sheet } from './Sheet';
import { BigRow, Button, NumberWell } from './ui';

/** Legt ein Training auf einen anderen Wochentag und ändert an Ausdauertagen die Dauer. */
export function DaySheet({ plan, day, onClose }: { plan: Plan; day: PlanDay; onClose: () => void }) {
  const { moveDay, setCardioMinutes } = useAppStore();
  const [text, setText] = useState(String(day.cardio?.minutes ?? ''));
  const [failed, setFailed] = useState(false);
  const minutes = parseNumber(text);
  const valid = !day.cardio || (minutes !== null && Number.isInteger(minutes) && minutes > 0 && minutes <= 600);

  const save = async (weekday: number | null) => {
    try {
      if (valid && day.cardio && minutes !== null && minutes !== day.cardio.minutes) await setCardioMinutes(day.dayIndex, minutes);
      if (weekday !== null && weekday !== day.weekday) await moveDay(day.dayIndex, weekday);
      onClose();
    } catch (e) {
      console.warn('Der Tag konnte nicht geändert werden.', e);
      setFailed(true);
    }
  };

  return (
    <Sheet caption="Trainingsplan" title={day.name} onBack={onClose} onClose={onClose}
      footer={day.cardio ? <Button label="Speichern" disabled={!valid} onPress={() => save(null)} /> : undefined}>
      {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      {day.cardio && <View style={s.well}><NumberWell label="Minuten" value={text} onChange={setText} step={5} min={5} valid={valid} /></View>}
      {!valid && <Text style={[s.support, { color: C.problem }]}>Bitte 1 bis 600 Minuten eingeben.</Text>}
      <Text style={s.section}>Auf welchen Tag legen?</Text>
      <Text style={s.support}>Ist an dem Tag schon etwas geplant, tauschen beide.</Text>
      {WEEKDAY.map((name, weekday) => {
        const there = plan.days.find((d) => d.weekday === weekday);
        return <BigRow key={name} label={`${name}: ${there?.name ?? 'frei'}`} selected={weekday === day.weekday} onPress={() => save(weekday)} />;
      })}
    </Sheet>
  );
}

const s = StyleSheet.create({
  well: { flexDirection: 'row', padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  section: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
});
