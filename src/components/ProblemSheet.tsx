import { StyleSheet, Text } from 'react-native';
import type { Joint } from '../db/types';
import { JOINT } from '../lib/labels';
import { C, F } from '../lib/theme';
import { Sheet } from './Sheet';
import { BigRow } from './ui';

/** Schmerz melden oder das Training für heute anpassen. */
export function ProblemSheet({ exerciseName, pain, adjusted, swap, onPain, onCoach, onReset, onClose }: {
  /** Übung, zu der Schmerz gemeldet wird. Fehlt sie, gibt es nur die Anpassung. */
  exerciseName?: string;
  pain: Joint | null;
  adjusted: boolean;
  onPain: (joint: Joint | null) => void;
  /** Fehlt, wenn es an diesem Tag nichts anzupassen gibt. */
  onCoach?: () => void;
  /** Übung, die gerade dran ist und sich tauschen lässt. */
  swap?: { name: string; onPress: () => void };
  onReset: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet caption="Problem?" title="Was ist los?" onBack={onClose} onClose={onClose}>
      {swap && <BigRow label="Übung tauschen" note={swap.name} onPress={swap.onPress} />}
      {onCoach && <BigRow label="Heute anpassen" onPress={onCoach} />}
      {onCoach && <Text style={s.support}>Wenig Zeit, müde, oder ein Gerät ist besetzt. Dein Plan bleibt, wie er ist.</Text>}
      {adjusted && <BigRow label="Anpassung zurücksetzen" onPress={onReset} />}
      {exerciseName && <Text style={s.section}>Schmerzen bei {exerciseName}</Text>}
      {exerciseName && (Object.keys(JOINT) as Joint[]).map((j) => (
        <BigRow key={j} label={JOINT[j]} selected={pain === j} onPress={() => onPain(pain === j ? null : j)} />
      ))}
    </Sheet>
  );
}

const s = StyleSheet.create({
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  section: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, paddingTop: 8 },
});
