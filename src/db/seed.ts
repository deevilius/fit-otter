import type { Db, Equipment, Exercise, Joint, MuscleGroup } from './types';

const ex = (
  id: string, name: string, muscleGroup: MuscleGroup, secondaryMuscles: MuscleGroup[], equipment: Equipment,
  jointStress: Joint[], alternatives: string[], avgDurationMin: number,
): Exercise => ({ id, name, muscleGroup, secondaryMuscles, equipment, jointStress, alternatives, avgDurationMin });

export const EXERCISES: Exercise[] = [
  ex('bench_press', 'Bankdrücken', 'chest', ['triceps', 'shoulders'], 'barbell', ['shoulder', 'elbow', 'wrist'], ['db_bench_press', 'chest_press_machine', 'push_up'], 12),
  ex('db_bench_press', 'Kurzhantel-Bankdrücken', 'chest', ['triceps', 'shoulders'], 'dumbbell', ['shoulder', 'elbow'], ['bench_press', 'chest_press_machine', 'push_up'], 10),
  ex('incline_db_press', 'Schrägbankdrücken (Kurzhantel)', 'chest', ['shoulders', 'triceps'], 'dumbbell', ['shoulder', 'elbow'], ['db_bench_press', 'chest_press_machine'], 10),
  ex('chest_press_machine', 'Brustpresse (Maschine)', 'chest', ['triceps'], 'machine', ['shoulder', 'elbow'], ['db_bench_press', 'cable_fly', 'push_up'], 8),
  ex('cable_fly', 'Fliegende am Kabelzug', 'chest', [], 'cable', ['shoulder'], ['chest_press_machine', 'db_bench_press'], 8),
  ex('push_up', 'Liegestütze', 'chest', ['triceps', 'core'], 'bodyweight', ['shoulder', 'elbow', 'wrist'], ['chest_press_machine', 'db_bench_press'], 6),
  ex('lat_pulldown', 'Latzug', 'back', ['biceps'], 'cable', ['shoulder', 'elbow'], ['pull_up', 'seated_row'], 8),
  ex('pull_up', 'Klimmzüge', 'back', ['biceps', 'core'], 'bodyweight', ['shoulder', 'elbow'], ['lat_pulldown', 'seated_row'], 9),
  ex('seated_row', 'Rudern am Kabelzug', 'back', ['biceps'], 'cable', ['elbow'], ['row_machine', 'db_row', 'barbell_row'], 8),
  ex('row_machine', 'Rudermaschine mit Brustpolster', 'back', ['biceps'], 'machine', ['elbow'], ['seated_row', 'db_row'], 8),
  ex('db_row', 'Einarmiges Kurzhantelrudern', 'back', ['biceps'], 'dumbbell', ['elbow'], ['row_machine', 'seated_row'], 9),
  ex('barbell_row', 'Langhantelrudern', 'back', ['biceps', 'hamstrings'], 'barbell', ['lower_back', 'elbow'], ['row_machine', 'db_row', 'seated_row'], 10),
  ex('overhead_press', 'Schulterdrücken (Langhantel)', 'shoulders', ['triceps', 'core'], 'barbell', ['shoulder', 'elbow', 'wrist', 'lower_back'], ['db_shoulder_press', 'shoulder_press_machine', 'lateral_raise'], 10),
  ex('db_shoulder_press', 'Schulterdrücken (Kurzhantel)', 'shoulders', ['triceps'], 'dumbbell', ['shoulder', 'elbow'], ['shoulder_press_machine', 'lateral_raise'], 9),
  ex('shoulder_press_machine', 'Schulterpresse (Maschine)', 'shoulders', ['triceps'], 'machine', ['shoulder', 'elbow'], ['db_shoulder_press', 'lateral_raise'], 8),
  ex('lateral_raise', 'Seitheben', 'shoulders', [], 'dumbbell', ['shoulder'], ['face_pull', 'shoulder_press_machine'], 7),
  ex('face_pull', 'Face Pulls', 'shoulders', ['back'], 'cable', [], ['lateral_raise', 'row_machine'], 7),
  ex('squat', 'Kniebeuge', 'quads', ['glutes', 'core'], 'barbell', ['knee', 'hip', 'lower_back'], ['leg_press', 'goblet_squat', 'leg_extension'], 14),
  ex('goblet_squat', 'Goblet Squat', 'quads', ['glutes', 'core'], 'dumbbell', ['knee', 'hip'], ['leg_press', 'squat'], 9),
  ex('leg_press', 'Beinpresse', 'quads', ['glutes'], 'machine', ['knee', 'hip'], ['goblet_squat', 'squat', 'leg_extension'], 10),
  ex('leg_extension', 'Beinstrecker', 'quads', [], 'machine', ['knee'], ['leg_press', 'goblet_squat'], 7),
  ex('deadlift', 'Kreuzheben', 'hamstrings', ['back', 'glutes'], 'barbell', ['lower_back', 'hip'], ['romanian_deadlift', 'hip_thrust', 'leg_curl'], 14),
  ex('romanian_deadlift', 'Rumänisches Kreuzheben', 'hamstrings', ['glutes', 'back'], 'barbell', ['lower_back', 'hip'], ['leg_curl', 'hip_thrust'], 11),
  ex('leg_curl', 'Beinbeuger', 'hamstrings', [], 'machine', ['knee'], ['romanian_deadlift', 'hip_thrust'], 7),
  ex('hip_thrust', 'Hip Thrust', 'glutes', ['hamstrings'], 'barbell', ['hip'], ['leg_press', 'romanian_deadlift'], 10),
  ex('calf_raise', 'Wadenheben (Maschine)', 'calves', [], 'machine', ['ankle'], ['calf_raise_bw'], 6),
  ex('calf_raise_bw', 'Wadenheben ohne Gerät', 'calves', [], 'bodyweight', ['ankle'], ['calf_raise'], 5),
  ex('biceps_curl', 'Bizepscurls (Kurzhantel)', 'biceps', [], 'dumbbell', ['elbow', 'wrist'], ['cable_curl'], 7),
  ex('cable_curl', 'Bizepscurls am Kabelzug', 'biceps', [], 'cable', ['elbow'], ['biceps_curl'], 7),
  ex('triceps_pushdown', 'Trizepsdrücken am Kabelzug', 'triceps', [], 'cable', ['elbow'], ['overhead_triceps'], 7),
  ex('overhead_triceps', 'Trizepsstrecken über Kopf', 'triceps', [], 'dumbbell', ['elbow', 'shoulder'], ['triceps_pushdown'], 7),
  ex('crunch_machine', 'Bauchmaschine', 'core', [], 'machine', [], ['cable_crunch', 'leg_raise'], 6),
  ex('cable_crunch', 'Crunches am Kabelzug', 'core', [], 'cable', [], ['crunch_machine', 'leg_raise'], 6),
  ex('bw_squat', 'Kniebeuge ohne Gerät', 'quads', ['glutes'], 'bodyweight', ['knee', 'hip'], ['lunge', 'goblet_squat', 'leg_press'], 6),
  ex('lunge', 'Ausfallschritte', 'quads', ['glutes', 'hamstrings'], 'dumbbell', ['knee', 'hip'], ['goblet_squat', 'bw_squat', 'leg_press'], 9),
  ex('db_rdl', 'Rumänisches Kreuzheben (Kurzhantel)', 'hamstrings', ['glutes', 'back'], 'dumbbell', ['lower_back', 'hip'], ['romanian_deadlift', 'leg_curl', 'leg_curl_slide'], 9),
  ex('leg_curl_slide', 'Beinbeuger mit Handtuch am Boden', 'hamstrings', ['glutes', 'core'], 'bodyweight', ['knee'], ['leg_curl', 'glute_bridge'], 6),
  ex('glute_bridge', 'Beckenheben', 'glutes', ['hamstrings'], 'bodyweight', [], ['hip_thrust', 'leg_curl_slide'], 6),
  ex('pike_push_up', 'Pike-Liegestütze', 'shoulders', ['triceps'], 'bodyweight', ['shoulder', 'elbow', 'wrist'], ['db_shoulder_press', 'shoulder_press_machine'], 6),
  ex('superman', 'Rückenstrecker am Boden', 'back', ['glutes'], 'bodyweight', ['lower_back'], ['row_machine', 'lat_pulldown'], 5),
  ex('narrow_push_up', 'Enge Liegestütze', 'triceps', ['chest'], 'bodyweight', ['elbow', 'wrist', 'shoulder'], ['triceps_pushdown', 'overhead_triceps'], 6),
  ex('crunch', 'Crunches', 'core', [], 'bodyweight', [], ['crunch_machine', 'leg_raise'], 5),
  ex('wall_push_up', 'Liegestütze an der Wand', 'chest', ['triceps'], 'bodyweight', ['shoulder', 'elbow', 'wrist'], ['chest_press_machine', 'db_bench_press'], 5),
  ex('table_push_up', 'Liegestütze am Tisch', 'chest', ['triceps', 'core'], 'bodyweight', ['shoulder', 'elbow', 'wrist'], ['chest_press_machine', 'db_bench_press'], 5),
  ex('knee_push_up', 'Liegestütze auf den Knien', 'chest', ['triceps', 'core'], 'bodyweight', ['shoulder', 'elbow', 'wrist'], ['chest_press_machine', 'db_bench_press'], 6),
  ex('sit_to_stand_arms', 'Aufstehen vom Stuhl mit Hilfe der Arme', 'quads', ['glutes'], 'bodyweight', ['knee', 'hip'], ['leg_press', 'goblet_squat'], 5),
  ex('sit_to_stand', 'Aufstehen vom Stuhl', 'quads', ['glutes'], 'bodyweight', ['knee', 'hip'], ['leg_press', 'goblet_squat'], 5),
  ex('reverse_lunge', 'Ausfallschritt rückwärts', 'quads', ['glutes', 'hamstrings'], 'bodyweight', ['knee', 'hip'], ['goblet_squat', 'leg_press'], 7),
  ex('hip_hinge', 'Hüftbeuge an der Wand', 'hamstrings', ['glutes', 'back'], 'bodyweight', ['lower_back', 'hip'], ['db_rdl', 'leg_curl'], 5),
  ex('single_leg_bridge', 'Beckenheben auf einem Bein', 'glutes', ['hamstrings', 'core'], 'bodyweight', [], ['hip_thrust', 'leg_curl_slide'], 7),
  ex('prone_arm_raise', 'Arme heben in Bauchlage', 'back', ['shoulders'], 'bodyweight', ['shoulder'], ['superman', 'bird_dog'], 5),
  ex('bird_dog', 'Vierfüßler diagonal', 'back', ['core', 'glutes'], 'bodyweight', ['wrist', 'knee'], ['superman', 'prone_arm_raise'], 6),
  ex('dead_bug_easy', 'Fersen tippen in Rückenlage', 'core', [], 'bodyweight', [], ['crunch', 'crunch_machine'], 5),
  ex('dead_bug', 'Käfer in Rückenlage', 'core', [], 'bodyweight', [], ['crunch', 'crunch_machine'], 6),
  ex('knee_plank', 'Unterarmstütz auf den Knien', 'core', ['shoulders'], 'bodyweight', ['shoulder'], ['dead_bug_easy', 'crunch'], 5),
  ex('plank', 'Unterarmstütz', 'core', ['shoulders'], 'bodyweight', ['shoulder'], ['dead_bug', 'crunch'], 5),
  ex('leg_raise', 'Beinheben', 'core', [], 'bodyweight', ['hip', 'lower_back'], ['crunch_machine', 'cable_crunch'], 6),
];

/** Aktualisiert bei jedem Start den Übungskatalog. Pläne und Trainings bleiben unberührt. */
export async function seed(db: Db): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const e of EXERCISES) {
      await db.runAsync(
        `INSERT INTO exercises (id, name, muscle_group, secondary_muscles, equipment, joint_stress, alternatives, avg_duration_min)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, muscle_group = excluded.muscle_group,
           secondary_muscles = excluded.secondary_muscles, equipment = excluded.equipment,
           joint_stress = excluded.joint_stress, alternatives = excluded.alternatives,
           avg_duration_min = excluded.avg_duration_min`,
        [e.id, e.name, e.muscleGroup, JSON.stringify(e.secondaryMuscles), e.equipment,
          JSON.stringify(e.jointStress), JSON.stringify(e.alternatives), e.avgDurationMin],
      );
    }
  });
}
