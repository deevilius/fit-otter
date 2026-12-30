import type { Activity, CardioPlace, Equipment, Everyday, Experience, Goal, Joint, MuscleGroup, Place, Sex, Venue, Why } from '../db/types';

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
/** Was geschont wird, etwa „schont die Hüfte“. */
export const SPARES: Record<Joint, string> = {
  shoulder: 'die Schulter', elbow: 'den Ellenbogen', wrist: 'das Handgelenk', lower_back: 'den unteren Rücken', hip: 'die Hüfte', knee: 'das Knie', ankle: 'das Sprunggelenk',
};
export const GOAL: Record<Goal, string> = { muscle: 'Muskeln aufbauen', strength: 'Stärker werden', fitness: 'Fit werden und abnehmen' };
export const WHY: Record<Why, string> = {
  stairs: 'Treppen ohne Schnaufen', back: 'Rücken stärken', stronger: 'Kräftiger werden', lose: 'Abnehmen', start: 'Einfach anfangen',
};
export const VENUE: Record<Venue, string> = { home: 'Zu Hause', gym: 'Im Fitnessstudio', both: 'Mal so, mal so' };
export const EXPERIENCE: Record<Experience, string> = {
  beginner: 'Ich fange gerade an', returning: 'Ich steige wieder ein', advanced: 'Ich trainiere regelmäßig',
};
export const SEX: Record<Sex, string> = { female: 'Weiblich', male: 'Männlich', unspecified: 'Keine Angabe' };
export const EVERYDAY: Record<Everyday, string> = { sitting: 'Meist im Sitzen', mixed: 'Mal sitzen, mal gehen', standing: 'Viel auf den Beinen' };
export const PLACE: Record<Place | CardioPlace, string> = {
  gym: 'Fitnessstudio', dumbbells: 'Zu Hause mit Kurzhanteln', none: 'Zu Hause ohne Geräte', home: 'Zu Hause', outside: 'Draußen',
};
export const ACTIVITY: Record<Activity, string> = {
  treadmill: 'Laufband', rower: 'Rudergerät', elliptical: 'Crosstrainer', gym_bike: 'Fahrrad', home_bike: 'Heimtrainer',
  running: 'Joggen', cycling: 'Radfahren', walking: 'Spazieren',
};
export const MINI_NAME = '5-Minuten-Mini';
