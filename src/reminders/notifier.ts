import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { REMIND_HOUR, type Reminder } from '../lib/reminders';

/** Kann die App hier erinnern? Im Browser nicht. */
export const canRemind = true;

const CHANNEL = 'wochenziel';

// Wer die App gerade offen hat, braucht keine Erinnerung.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Erlaubt das Handy Benachrichtigungen? */
export const isAllowed = async (): Promise<boolean> => (await Notifications.getPermissionsAsync()).granted;

/** Fragt um Erlaubnis, falls sie noch fehlt. */
export async function askPermission(): Promise<boolean> {
  await createChannel();
  return await isAllowed() || (await Notifications.requestPermissionsAsync()).granted;
}

/** Android fragt erst nach Erlaubnis, wenn es einen Kanal gibt. */
async function createChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Wochenziel', importance: AndroidImportance.DEFAULT });
}

/** Ersetzt alle geplanten Erinnerungen und räumt schon gezeigte weg. */
export async function replaceReminders(reminders: Reminder[]): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
  if (reminders.length === 0) return;
  await createChannel();
  for (const { date, title, body } of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(`${date}T${REMIND_HOUR}:00:00`), channelId: CHANNEL },
    });
  }
}
