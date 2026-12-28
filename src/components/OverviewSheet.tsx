import { StyleSheet, Text } from 'react-native';
import type { LoggedSet, Plan, PlanDay, PlanExercise } from '../db/types';
import { dayLabel } from '../lib/labels';
import { C, F } from '../lib/theme';
import { exerciseDone } from '../lib/workout';
import { Sheet } from './Sheet';
import { BigRow, IconAction } from './ui';

/** Alle Übungen von heute zum Hinspringen und die Wahl des Trainingstags. */
export function OverviewSheet({ plan, day, sets, current, onExercise, onAddSet, onDay, onClose }: {
  plan: Plan; day: PlanDay; sets: LoggedSet[]; current?: PlanExercise;
  onExercise: (item: PlanExercise) => void; onAddSet: (item: PlanExercise) => void; onDay: (dayIndex: number) => void; onClose: () => void;
}) {
  const others = plan.days.filter((d) => d.dayIndex !== day.dayIndex);
  return (
    <Sheet caption="Übersicht" title={day.name} onBack={onClose} onClose={onClose}>
      {day.exercises.map((e) => (
        <BigRow key={`${e.id}-${e.exercise.id}`} label={e.exercise.name} done={exerciseDone(e, sets)} selected={e === current} onPress={() => onExercise(e)} />
      ))}
      {current && !current.replaced && <IconAction label={`Noch ein Satz ${current.exercise.name}`} icon="add" onPress={() => onAddSet(current)} />}
      {others.length > 0 && <Text style={s.section}>Anderes Training</Text>}
      {others.map((d) => <BigRow key={d.dayIndex} label={dayLabel(d)} onPress={() => onDay(d.dayIndex)} />)}
    </Sheet>
  );
}

const s = StyleSheet.create({
  section: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, paddingTop: 8 },
});
