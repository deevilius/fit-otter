import type { Reminder } from '../lib/reminders';

// Ein Browser zeigt nichts an, wenn die Seite zu ist.
export const canRemind: boolean = false;
export const isAllowed = async (): Promise<boolean> => false;
export const askPermission = async (): Promise<boolean> => false;
export const replaceReminders = async (_reminders: Reminder[]): Promise<void> => {};
