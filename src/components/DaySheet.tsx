import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PlanDay } from '../db/types';
import { parseNumber } from '../lib/format';
import { C, F, R } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';
import { Sheet } from './Sheet';
import { Button, NumberWell } from './ui';

/** Ändert die Dauer eines Ausdauertags. */
export function DaySheet({ day, onClose }: { day: PlanDay; onClose: () => void }) {
  const setCardioMinutes = useAppStore((st) => st.setCardioMinutes);
  const [text, setText] = useState(String(day.cardio?.minutes ?? ''));
  const [failed, setFailed] = useState(false);
  const minutes = parseNumber(text);
  const valid = minutes !== null && Number.isInteger(minutes) && minutes > 0 && minutes <= 600;

  const save = async () => {
    if (!valid) return;
    try {
      await setCardioMinutes(day.dayIndex, minutes);
      onClose();
    } catch (e) {
      console.warn('Der Tag konnte nicht geändert werden.', e);
      setFailed(true);
    }
  };

  return (
    <Sheet caption="Trainingsplan" title={day.name} onBack={onClose} onClose={onClose} footer={<Button label="Speichern" disabled={!valid} onPress={save} />}>
      {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      <View style={s.well}><NumberWell label="Minuten" value={text} onChange={setText} step={5} min={5} valid={valid} /></View>
      {!valid && <Text style={[s.support, { color: C.problem }]}>Bitte 1 bis 600 Minuten eingeben.</Text>}
    </Sheet>
  );
}

const s = StyleSheet.create({
  well: { flexDirection: 'row', padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
});
