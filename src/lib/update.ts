/** Beschreibung der neuesten Version. Das Release legt sie als `update.json` neben die Webseite (`scripts/changelog.mjs`). */
export interface AppUpdate {
  version: string;
  versionCode: number;
  /** JJJJ-MM-TT */
  date: string;
  /** Größe der APK in Byte. */
  size: number;
  sha256: string;
  /** Einträge aus dem Changelog als Markdown-Liste. */
  notes: string;
}

export const UPDATE_URL = 'https://deevilius.github.io/fitaroo/update.json';

export const apkName = (version: string) => `fitaroo-${version}.apk`;

// Die Adresse entsteht hier und kommt nicht aus update.json. So lädt die App nur aus den eigenen Releases.
export const apkUrl = (version: string) => `https://github.com/deevilius/fitaroo/releases/download/v${version}/${apkName(version)}`;

const matches = (value: unknown, pattern: RegExp): value is string => typeof value === 'string' && pattern.test(value);
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;

/** Der Server hat geantwortet, aber nicht mit brauchbaren Angaben. Ein neuer Versuch am selben Tag lohnt sich nicht. */
export class BadAnswer extends Error {
  constructor() {
    super('Die Angaben zur neuesten Version sind nicht lesbar. Versuch es später noch einmal.');
  }
}

/** Liest `update.json`. Ist etwas darin unerwartet, null. */
export function parseUpdate(json: string): AppUpdate | null {
  let data: Partial<Record<keyof AppUpdate, unknown>> | null;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { version, versionCode, date, size, sha256, notes } = data;
  if (!matches(version, /^\d+\.\d+\.\d+$/) || !matches(date, /^\d{4}-\d{2}-\d{2}$/) || !matches(sha256, /^[0-9a-f]{64}$/)) return null;
  if (!isCount(versionCode) || !isCount(size) || typeof notes !== 'string') return null;
  return { version, versionCode, date, size, sha256, notes };
}

/** Das Update, falls es neuer als die installierte App ist. Android vergleicht ebenfalls den versionCode. */
export const newerUpdate = (update: AppUpdate | null, installedCode: number): AppUpdate | null =>
  update && update.versionCode > installedCode ? update : null;

/** Von selbst sucht die App höchstens einmal am Tag. */
export const shouldCheck = (enabled: boolean, checkedOn: string | null, today: string) => enabled && checkedOn !== today;

/** Hinweis auf der Startseite. „Später“ gilt nur für diese Version, die nächste meldet sich wieder. */
export const showHint = (update: AppUpdate, enabled: boolean, dismissedCode: number | null) =>
  enabled && update.versionCode > (dismissedCode ?? 0);

/** Einzelne Einträge der Neuerungen. */
export const noteEntries = (notes: string) => notes.split(/^- /m).map((entry) => entry.trim()).filter(Boolean);

/** Das Sprachmodell aus Versionen bis 0.4.0, auch unvollständig geladen. */
export const isOldModel = (name: string) => /^Qwen3-1\.7B-Q4_K_M\.gguf(\.\d+\.part)?$/.test(name);
