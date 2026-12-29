import Constants, { ExecutionEnvironment } from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { downloadFile } from '../files/download';
import { apkName, apkUrl, BadAnswer, isOldModel, parseUpdate, UPDATE_URL, type AppUpdate } from '../lib/update';

const TIMEOUT_MS = 10_000;

/** versionCode der installierten App. Null, wenn sie sich hier nicht selbst aktualisieren kann (iOS, Expo Go). */
export const installedCode: number | null =
  Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
    ? Constants.expoConfig?.android?.versionCode ?? null
    : null;

// Im Cache darf Android die APK bei Platzmangel selbst löschen, und ins Backup kommt sie nicht.
const apkFile = (update: AppUpdate) => new File(Paths.cache, apkName(update.version));

/** Fragt nach der neuesten veröffentlichten Version. */
export async function fetchLatest(): Promise<AppUpdate> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let text: string | null;
  try {
    const response = await fetch(UPDATE_URL, { signal: controller.signal });
    text = response.ok ? await response.text() : null;
  } catch (e) {
    console.warn('Die Suche nach einem Update ist fehlgeschlagen.', e);
    throw new Error('Die Suche hat nicht geklappt. Prüfe die Internetverbindung und versuch es noch einmal.');
  } finally {
    clearTimeout(timer);
  }
  const update = text === null ? null : parseUpdate(text);
  if (!update) throw new BadAnswer();
  return update;
}

/** Der endgültige Name entsteht erst nach der Prüfung, deshalb genügt hier die Größe. */
export function isDownloaded(update: AppUpdate): boolean {
  const file = apkFile(update);
  return file.exists && file.size === update.size;
}

export async function downloadUpdate(update: AppUpdate, onProgress: (share: number) => void, signal: AbortSignal): Promise<void> {
  const old = apkFile(update);
  if (old.exists) old.delete();
  await downloadFile({
    url: apkUrl(update.version),
    folder: Paths.cache,
    fileName: apkName(update.version),
    bytes: update.size,
    noSpace: 'Auf dem Gerät ist zu wenig Speicher für das Update frei.',
    onProgress,
    signal,
    verify: async (file) => {
      if (file.size !== update.size || await file.digest('SHA-256') !== update.sha256) {
        throw new Error('Die geladene Datei ist beschädigt. Such noch einmal nach dem Update und lade es neu.');
      }
    },
  });
}

/** Öffnet den Installationsdialog von Android. Ob dort installiert oder abgebrochen wird, erfährt die App nicht. */
export async function installUpdate(update: AppUpdate): Promise<void> {
  try {
    await apkFile(update).preview({ mimeType: 'application/vnd.android.package-archive' });
  } catch (e) {
    console.warn('Der Installationsdialog ließ sich nicht öffnen.', e);
    throw new Error('Die Installation ließ sich nicht öffnen. Du kannst das Update auch über die Webseite von Fitaroo installieren.');
  }
}

/** Bis 0.4.0 konnte man ein Sprachmodell laden. Es belegt 1,1 GB, und niemand braucht es mehr. */
function removeOldModel(): void {
  try {
    for (const file of Paths.document.list()) {
      if (file instanceof File && isOldModel(file.name)) file.delete();
    }
  } catch (e) {
    console.warn('Das alte Sprachmodell konnte nicht gelöscht werden.', e);
  }
}

/** Löscht das alte Sprachmodell, geladene APKs und Reste, bis auf die des offenen Updates. */
export function cleanUp(update: AppUpdate | null): void {
  if (installedCode === null) return;
  removeOldModel();
  try {
    for (const file of Paths.cache.list()) {
      if (file instanceof File && /^fitaroo-.*\.apk(\..*\.part)?$/.test(file.name) && file.name !== (update && apkName(update.version))) file.delete();
    }
  } catch (e) {
    console.warn('Alte Updates konnten nicht gelöscht werden.', e);
  }
}
