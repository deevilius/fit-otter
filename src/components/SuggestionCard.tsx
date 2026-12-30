import { StyleSheet, Text, View } from 'react-native';
import type { Exercise, Suggestion } from '../db/types';
import { formatKg } from '../lib/format';
import { stepFrom, targetText } from '../lib/ladders';
import { C, F, R } from '../lib/theme';
import { useStorePart } from '../store/useAppStore';
import { Button } from './ui';

function changeText({ change, exerciseId }: Suggestion, exercises: Exercise[]): string {
  if (change.type === 'adjust_weight') return `${formatKg(change.fromKg)} → ${formatKg(change.toKg)} kg`;
  if (change.type === 'adjust_volume') return targetText(exerciseId, change);
  const { targetWeightKg: kg } = change.targets;
  return `${exercises.find((e) => e.id === change.toExerciseId)?.name}${kg > 0 ? `, ${formatKg(kg)} kg` : ''}`;
}

const TITLE = { adjust_weight: 'Neues Gewicht', adjust_volume: 'Neues Ziel', swap_exercise: 'Tauschen gegen' };
const titleOf = ({ change, exerciseId }: Suggestion) => (change.type !== 'swap_exercise' ? TITLE[change.type]
  : change.toExerciseId === stepFrom(exerciseId, 1) ? 'Nächste Stufe' : change.toExerciseId === stepFrom(exerciseId, -1) ? 'Eine Stufe leichter' : TITLE.swap_exercise);

export function SuggestionCard({ suggestion }: { suggestion: Suggestion }) {
  const { exercises, plan, decideSuggestion } = useStorePart('exercises', 'plan', 'decideSuggestion');
  const name = exercises.find((e) => e.id === suggestion.exerciseId)?.name;

  return (
    <View style={s.card}>
      <View>
        <Text style={s.name}>{name}</Text>
        <Text style={s.small}>{plan?.days.find((d) => d.dayIndex === suggestion.dayIndex)?.name}</Text>
      </View>
      <View>
        <Text style={s.small}>{titleOf(suggestion)}</Text>
        <Text style={suggestion.change.type === 'swap_exercise' ? s.swap : s.change}>{changeText(suggestion, exercises)}</Text>
      </View>
      <Text style={s.reason}>{suggestion.reason}</Text>
      <View style={s.actions}>
        <Button compact kind="text" label="Ablehnen" accessibilityLabel={`${name}: Vorschlag ablehnen`} onPress={() => decideSuggestion(suggestion.id, false)} />
        <Button compact label="Annehmen" accessibilityLabel={`${name}: Vorschlag annehmen`} onPress={() => decideSuggestion(suggestion.id, true)} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.surface, padding: 16, gap: 12 },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  change: { color: C.highlight, fontFamily: F.semi, fontSize: 26, lineHeight: 32 },
  swap: { color: C.highlight, fontFamily: F.semi, fontSize: 18, lineHeight: 26 },
  reason: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  actions: { flexDirection: 'row', gap: 8 },
});
