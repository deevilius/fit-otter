import { parseNumber } from './format';

/** Erlaubte Werte. Alles außerhalb ist ein Tippfehler. */
export const HEIGHT_CM = { min: 100, max: 250 };
export const WEIGHT_KG = { min: 30, max: 300 };
export const birthYears = (today: string) => ({ min: 1900, max: Number(today.slice(0, 4)) });

/** Liest eine Zahl im erlaubten Bereich, sonst `null`. */
export function readWithin(text: string, { min, max }: { min: number; max: number }): number | null {
  const value = parseNumber(text);
  return value !== null && value >= min && value <= max ? value : null;
}
