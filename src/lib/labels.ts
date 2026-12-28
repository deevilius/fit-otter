import type { Equipment, Joint, MuscleGroup } from '../db/types';

export const MUSCLE: Record<MuscleGroup, string> = {
  chest: 'Brust', back: 'Rücken', shoulders: 'Schultern', biceps: 'Bizeps', triceps: 'Trizeps', quads: 'Oberschenkel vorn',
  hamstrings: 'Oberschenkel hinten', glutes: 'Gesäß', calves: 'Waden', core: 'Bauch',
};
export const EQUIPMENT: Record<Equipment, string> = {
  barbell: 'Langhantel', dumbbell: 'Kurzhantel', machine: 'Maschine', cable: 'Kabelzug', bodyweight: 'Körpergewicht',
};
export const JOINT: Record<Joint, string> = {
  shoulder: 'Schulter', elbow: 'Ellenbogen', wrist: 'Handgelenk', lower_back: 'Unterer Rücken', hip: 'Hüfte', knee: 'Knie', ankle: 'Sprunggelenk',
};
