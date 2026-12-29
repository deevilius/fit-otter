import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { Activity, Joint, Place } from '../db/types';
import { parseNumber } from '../lib/format';
import { ACTIVITY, JOINT, PLACE } from '../lib/labels';
import { C, F } from '../lib/theme';
import { MIN_ACTIVITY_MINUTES, validActivityMinutes, WEEK_GOALS } from '../lib/week';
import { Choices } from './Choices';
import { Sheet } from './Sheet';
import { BigRow, BigStepper, Button, IconAction } from './ui';

const Failed = () => <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>;

/** Führt `task` aus und schließt danach. Bleibt bei einem Fehler offen. Ein doppelter Tipp speichert nur einmal. */
function useSave(onDone: () => void) {
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const save = async (task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
      onDone();
    } catch (e) {
      console.warn('Das konnte nicht gespeichert werden.', e);
      setFailed(true);
      busy.current = false;
    }
  };
  return { failed, save };
}

/** Wo heute trainiert wird. */
export function PlaceSheet({ place, onPick, onClose }: { place: Place; onPick: (place: Place) => Promise<void>; onClose: () => void }) {
  const { failed, save } = useSave(onClose);
  return (
    <Sheet caption="Nur heute" title="Wo trainierst du heute?" onBack={onClose} onClose={onClose}>
      <Text style={s.support}>Jede Übung wird gegen eine passende für diesen Ort getauscht. Gibt es keine, fällt sie heute weg. Dein Plan bleibt, wie er ist.</Text>
      {failed && <Failed />}
      {(['gym', 'dumbbells', 'none'] as const).map((p) => <BigRow key={p} label={PLACE[p]} selected={p === place} onPress={() => save(() => onPick(p))} />)}
    </Sheet>
  );
}

/** Was heute zwickt. Jeder Tipp passt das Training sofort an. */
export function JointsSheet({ joints, failed, onToggle, onOther, onClose }: {
  joints: Joint[]; failed: boolean; onToggle: (joint: Joint) => void; onOther: () => void; onClose: () => void;
}) {
  return (
    <Sheet caption="Nur heute" title="Wo zwickt es?" onBack={onClose} onClose={onClose} footer={<Button label="Fertig" onPress={onClose} />}>
      <Text style={s.support}>Übungen, die diese Stelle belasten, werden sofort getauscht oder weggelassen.</Text>
      {failed && <Failed />}
      {(Object.keys(JOINT) as Joint[]).map((j) => (
        <BigRow key={j} label={JOINT[j]} selected={joints.includes(j)} onPress={() => onToggle(j)} />
      ))}
      <Text style={s.support}>
        Kläre Schmerzen, die bleiben, bitte ärztlich ab. Bei Druck oder Schmerz in der Brust, Atemnot oder Schwindel trainiere heute nicht.
        Ist es stark oder plötzlich, ruf die 112 an.
      </Text>
      <IconAction label="Etwas anderes beschreiben" icon="chatbubble-outline" onPress={onOther} />
    </Sheet>
  );
}

const ACTIVITIES: Activity[] = ['walking', 'cycling', 'running', 'treadmill', 'elliptical', 'rower', 'home_bike'];

/** Bewegung neben dem Plan eintragen. */
export function ActivitySheet({ onSave, onClose }: { onSave: (activity: Activity, minutes: number) => Promise<void>; onClose: () => void }) {
  const [activity, setActivity] = useState<Activity>('walking');
  const [text, setText] = useState('30');
  const { failed, save } = useSave(onClose);
  const minutes = parseNumber(text);
  const valid = validActivityMinutes(minutes);
  return (
    <Sheet caption="Heute" title="Was hast du gemacht?" onBack={onClose} onClose={onClose}
      footer={<Button label="Eintragen" disabled={!valid} onPress={() => { if (valid) void save(() => onSave(activity, minutes)); }} />}>
      <Choices options={ACTIVITIES.map((value) => ({ value, label: ACTIVITY[value] }))} selected={(a) => a === activity} onPress={setActivity} />
      <BigStepper name="Dauer" unit="Minuten" value={text} onChange={setText} step={5} min={MIN_ACTIVITY_MINUTES} valid={valid} />
      <Text style={[s.support, !valid && { color: C.problem }]}>Ab {MIN_ACTIVITY_MINUTES} Minuten zählt es für dein Wochenziel.</Text>
      {failed && <Failed />}
    </Sheet>
  );
}

export function GoalSheet({ goal, onPick, onClose }: { goal: number; onPick: (days: number) => Promise<void>; onClose: () => void }) {
  const { failed, save } = useSave(onClose);
  return (
    <Sheet caption="Wochenziel" title="An wie vielen Tagen möchtest du dich bewegen?" onBack={onClose} onClose={onClose}>
      <Text style={s.support}>Welche Tage das sind, ist egal. Krafttraining, Mini und Spaziergang zählen gleich viel.</Text>
      {failed && <Failed />}
      {[...new Set([...WEEK_GOALS, goal])].map((n) => <BigRow key={n} label={n === 1 ? '1 Tag pro Woche' : `${n} Tage pro Woche`} selected={n === goal} onPress={() => save(() => onPick(n))} />)}
    </Sheet>
  );
}

const s = StyleSheet.create({
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
});
