import type { Equipment, Joint, MuscleGroup } from '../db/types';
import type { Experience, Goal, Place } from './planRules';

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
export const GOAL: Record<Goal, string> = { muscle: 'Muskeln aufbauen', strength: 'Stärker werden', fitness: 'Fit werden und abnehmen' };
export const EXPERIENCE: Record<Experience, string> = {
  beginner: 'Ich fange gerade an', returning: 'Ich steige wieder ein', advanced: 'Ich trainiere regelmäßig',
};
export const PLACE: Record<Place, string> = { gym: 'Im Fitnessstudio', dumbbells: 'Zu Hause mit Kurzhanteln', none: 'Ohne Geräte' };
