/** Lokales Datum als YYYY-MM-DD. toISOString() wäre UTC und nachts einen Tag daneben. */
export function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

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
