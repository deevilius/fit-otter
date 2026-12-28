/** Lokales Datum als YYYY-MM-DD. toISOString() wäre UTC und nachts einen Tag daneben. */
export function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const parseDate = (iso: string) => new Date(`${iso}T12:00:00`);

export function dayBefore(iso: string): string {
  const d = parseDate(iso);
  return localDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12));
}

/** Montag bis Sonntag der Woche, in der `iso` liegt. */
export function weekOf(iso: string): string[] {
  const day = parseDate(iso);
  const monday = day.getDate() - ((day.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, i) => localDate(new Date(day.getFullYear(), day.getMonth(), monday + i, 12)));
}

export const longDate = (iso: string): string =>
  parseDate(iso).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

/** "gestern", "am Montag" oder "am 3.12." für ein Datum vor `today`. */
export function pastDay(iso: string, today: string): string {
  const days = Math.round((parseDate(today).getTime() - parseDate(iso).getTime()) / 86_400_000);
  if (days === 1) return 'gestern';
  return `am ${days < 7 ? parseDate(iso).toLocaleDateString('de-DE', { weekday: 'long' }) : shortDate(iso)}`;
}

/** 72 wird zu "1:12". */
export const formatClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export const formatKg = (kg: number): string => String(Math.round(kg * 100) / 100).replace('.', ',');

/** Liest "22,5" oder "22.5". Ungültiges und Negatives ergibt null. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : null;
}

export const shortDate = (iso: string): string => {
  const [, m, d] = iso.split('-');
  return `${Number(d)}.${Number(m)}.`;
};
