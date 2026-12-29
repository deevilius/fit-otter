import type { Activity, CardioPlace, Equipment, Everyday, Experience, Goal, Joint, MuscleGroup, Place, Sex } from '../db/types';
import type { DayChoice } from './planRules';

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
export const SEX: Record<Sex, string> = { female: 'Weiblich', male: 'Männlich', unspecified: 'Keine Angabe' };
export const EVERYDAY: Record<Everyday, string> = { sitting: 'Meist im Sitzen', mixed: 'Mal sitzen, mal gehen', standing: 'Viel auf den Beinen' };
export const PLACE: Record<Place | CardioPlace, string> = {
  gym: 'Fitnessstudio', dumbbells: 'Zu Hause mit Kurzhanteln', none: 'Zu Hause ohne Geräte', home: 'Zu Hause', outside: 'Draußen',
};
export const ACTIVITY: Record<Activity, string> = {
  treadmill: 'Laufband', rower: 'Rudergerät', elliptical: 'Crosstrainer', gym_bike: 'Fahrrad', home_bike: 'Heimtrainer',
  running: 'Joggen', cycling: 'Radfahren', walking: 'Walken',
};
export const WEEKDAY = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
/** Name eines Trainingstags, wenn möglich mit Wochentag. */
export const dayLabel = (d: { weekday: number | null; name: string }) => (d.weekday === null ? d.name : `${WEEKDAY[d.weekday]}: ${d.name}`);

const cardio = (place: CardioPlace, ...activities: Activity[]) =>
  activities.map((activity) => ({ label: ACTIVITY[activity], choice: { kind: 'cardio', place, activity } as DayChoice }));
/** Auswahl für einen Wochentag, nach Ort gruppiert. */
export const DAY_OPTIONS: { place: string; options: { label: string; choice: DayChoice }[] }[] = [
  { place: 'Im Fitnessstudio', options: [{ label: 'Krafttraining', choice: { kind: 'strength', place: 'gym' } }, ...cardio('gym', 'treadmill', 'rower', 'elliptical', 'gym_bike')] },
  {
    place: 'Zu Hause',
    options: [
      { label: 'Kraft mit Kurzhanteln', choice: { kind: 'strength', place: 'dumbbells' } },
      { label: 'Kraft ohne Geräte', choice: { kind: 'strength', place: 'none' } },
      ...cardio('home', 'rower', 'home_bike'),
    ],
  },
  { place: 'Draußen', options: cardio('outside', 'running', 'cycling', 'walking') },
];
