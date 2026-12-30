import { StyleSheet, Text } from 'react-native';
import type { Exercise, LoggedSet, Plan, PlanDay, PlanExercise } from '../db/types';
import { C, F } from '../lib/theme';
import { exerciseDone } from '../lib/workout';
import { ExerciseThumb } from './ExerciseThumb';
import { Sheet } from './Sheet';
import { BigRow, IconAction, LinkRow } from './ui';

/** Alle Übungen von heute zum Hinspringen und die Wahl des Trainingstags. */
export function OverviewSheet({ plan, day, sets, current, swapped, together, onExercise, onAddSet, onDay, onClose }: {
  plan: Plan; day: PlanDay; sets: LoggedSet[]; current?: PlanExercise;
  /** Heute getauschte Zeilen und die Übung, die dort stand. */
  swapped?: Map<number, Exercise>;
  /** Führt zum Code für das andere Handy. `support` sagt, warum gerade. */
  together?: { support: string; onPress: () => void };
  onExercise: (item: PlanExercise) => void; onAddSet: (item: PlanExercise) => void; onDay: (dayIndex: number) => void; onClose: () => void;
}) {
  const others = plan.days.filter((d) => d.dayIndex !== day.dayIndex && d.name !== day.name);
  return (
    <Sheet caption="Übersicht" title={day.name} onBack={onClose} onClose={onClose}>
      {day.exercises.map((e) => (
        <BigRow key={`${e.id}-${e.exercise.id}`} picture={<ExerciseThumb id={e.exercise.id} />} label={e.exercise.name} note={swapped?.has(e.id) ? `Heute statt ${swapped.get(e.id)!.name}` : undefined} done={exerciseDone(e, sets)} selected={e === current} onPress={() => onExercise(e)} />
      ))}
      {current && !current.replaced && <IconAction label={`Noch ein Satz ${current.exercise.name}`} icon="add" onPress={() => onAddSet(current)} />}
      {together && <LinkRow icon="people-outline" label="Zusammen trainieren" support={together.support} onPress={together.onPress} />}
      {others.length > 0 && <Text style={s.section}>Anderes Training</Text>}
      {others.map((d) => <BigRow key={d.dayIndex} label={d.name} onPress={() => onDay(d.dayIndex)} />)}
    </Sheet>
  );
}

const s = StyleSheet.create({
  section: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, paddingTop: 8 },
});
