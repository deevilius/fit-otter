import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { GUIDES } from '../content/exercises';
import type { Exercise, Joint, PlanDay, PlanExercise } from '../db/types';
import { choicesFor, placeToday, setupOf } from '../lib/daySetup';
import { EQUIPMENT, JOINT, MUSCLE, PLACE } from '../lib/labels';
import { C, F, R } from '../lib/theme';
import { useStorePart } from '../store/useAppStore';
import { ExerciseThumb } from './ExerciseThumb';
import { Sheet } from './Sheet';
import { BigRow } from './ui';

/** Tauscht eine Übung nur heute gegen eine selbst ausgesuchte. */
export function SwapSheet({ planned, item, onSwapped, onClose }: {
  planned: PlanDay; item: PlanExercise; onSwapped?: (exerciseId: string) => void; onClose: () => void;
}) {
  const { plan, exercises, changes, profile, pain, chooseToday } = useStorePart('plan', 'exercises', 'changes', 'profile', 'pain', 'chooseToday');
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  if (!plan) return null;

  const place = placeToday(plan, planned.dayIndex, changes);
  const joints = [...new Set([
    ...profile.joints ?? [], ...setupOf(changes).joints, ...Object.values(pain).filter((j): j is Joint => !!j), ...changes.flatMap((c) => (c.type === 'spare' ? c.joints : [])),
  ])];
  const { matching, others } = choicesFor({ planned, changes, exercises, place, joints }, item);

  const pick = async (to: Exercise) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await chooseToday(item.id, to.id);
      onSwapped?.(to.id);
      onClose();
    } catch (e) {
      console.warn('Die Übung konnte nicht getauscht werden.', e);
      setFailed(true);
      busy.current = false;
    }
  };
  const row = (e: Exercise) => (
    <BigRow key={e.id} picture={<ExerciseThumb id={e.id} />} label={e.name} note={[MUSCLE[e.muscleGroup], EQUIPMENT[e.equipment], !GUIDES[e.id] && 'ohne Anleitung'].filter(Boolean).join(' · ')} onPress={() => pick(e)} />
  );

  return (
    <Sheet caption="Nur heute" title={`${item.exercise.name} tauschen`} onBack={onClose} onClose={onClose}>
      <Text style={s.support}>
        Dein Plan bleibt, wie er ist. Zur Auswahl steht, was hier geht: {PLACE[place]}.
        {joints.length > 0 && ` Was deine Beschwerden belastet, fehlt (${joints.map((j) => JOINT[j]).join(', ')}).`}
      </Text>
      {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      {matching.length > 0 && <Text style={s.section}>Passender Ersatz</Text>}
      {matching.map(row)}
      {others.length > 0 && <Text style={s.section}>Andere Übungen</Text>}
      {others.map(row)}
      {matching.length + others.length === 0 && <Text style={s.support}>Dafür gibt es heute keine andere Übung.</Text>}
    </Sheet>
  );
}

export const SwapKey = ({ name, onPress }: { name: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={`${name} tauschen`} onPress={onPress} style={({ pressed }) => [s.key, pressed && { opacity: 0.6 }]}>
    <Ionicons name="swap-horizontal" size={26} color={C.ink} />
  </Pressable>
);

const s = StyleSheet.create({
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  section: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, paddingTop: 8 },
  key: { width: 48, height: 48, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
});
