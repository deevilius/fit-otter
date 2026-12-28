import type { Db, Equipment, Exercise, MuscleGroup } from '../types';

export interface ExerciseRow {
  id: string;
  name: string;
  muscle_group: string;
  secondary_muscles: string;
  equipment: string;
  joint_stress: string;
  alternatives: string;
  avg_duration_min: number;
}

export const toExercise = (r: ExerciseRow): Exercise => ({
  id: r.id,
  name: r.name,
  muscleGroup: r.muscle_group as MuscleGroup,
  secondaryMuscles: JSON.parse(r.secondary_muscles),
  equipment: r.equipment as Equipment,
  jointStress: JSON.parse(r.joint_stress),
  alternatives: JSON.parse(r.alternatives),
  avgDurationMin: r.avg_duration_min,
});

export async function getExercises(db: Db): Promise<Exercise[]> {
  return (await db.getAllAsync<ExerciseRow>('SELECT * FROM exercises ORDER BY name', [])).map(toExercise);
}
