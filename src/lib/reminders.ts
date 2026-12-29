import { daysBefore, weekOf } from './format';

/** Uhrzeit der Erinnerungen, volle Stunde. */
export const REMIND_HOUR = 17;
/** Nach so vielen Tagen ohne Training hören die Erinnerungen auf, und beim nächsten Mal geht es leichter los. */
export const QUIET_DAYS = 14;

export interface Reminder { date: string; title: string; body: string }

export interface ReminderInput {
  today: string;
  /** Aktuelle Stunde, 0 bis 23. */
  hour: number;
  goal: number;
  /** Tage dieser Woche mit Training oder Bewegung. */
  trainedDates: string[];
  lastTrained: string | null;
  planCreatedOn: string | null;
}

const TITLES = ['Hast du heute kurz Zeit?', 'Taro zieht schon die Schuhe an', 'Heute ein bisschen bewegen?'];

/**
 * Erinnerungen bis zum Ende der stillen Zeit, höchstens eine am Tag. Die App rechnet sie bei jeder Änderung neu, deshalb
 * gilt hier: Bis dahin passiert nichts mehr. Erinnert wird nur, wenn für das Wochenziel höchstens ein freier Tag übrig ist
 * und es noch zu schaffen ist.
 */
export function planReminders({ today, hour, goal, trainedDates, lastTrained, planCreatedOn }: ReminderInput): Reminder[] {
  const last = [lastTrained, planCreatedOn].reduce((a, b) => ((b ?? '') > (a ?? '') ? b : a), null) ?? today;
  const reminders: Reminder[] = [];
  for (let ahead = 0; ahead < QUIET_DAYS; ahead++) {
    const date = daysBefore(today, -ahead);
    if (daysBefore(date, QUIET_DAYS) >= last) break;
    if (trainedDates.includes(date) || (ahead === 0 && hour >= REMIND_HOUR)) continue;
    const week = weekOf(date);
    const missing = goal - trainedDates.filter((d) => week.includes(d)).length;
    const left = 7 - week.indexOf(date);
    if (missing <= 0 || left < missing || left > missing + 1) continue;
    reminders.push({
      date, title: TITLES[reminders.length % TITLES.length],
      body: `${missing === 1 ? 'Ein Tag fehlt noch für dein Wochenziel.' : `${missing} Tage fehlen noch für dein Wochenziel.`} Fünf Minuten zählen auch.`,
    });
  }
  return reminders;
}

/** War die Pause so lang, dass ein leichter Einstieg guttut? */
export const longBreak = (lastTrained: string | null, today: string) => lastTrained !== null && lastTrained <= daysBefore(today, QUIET_DAYS);
