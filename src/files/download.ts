import { File, Paths, type Directory } from 'expo-file-system';

/** Teil-Datei des laufenden Downloads je Zieldatei. */
const loading = new Map<string, string>();

/** Räumt Reste abgebrochener Downloads weg, auch wenn die App dabei beendet wurde. */
export function removeParts(folder: Directory, fileName: string) {
  try {
    for (const file of folder.list()) {
      if (file instanceof File && file.name.startsWith(fileName) && file.name.endsWith('.part') && file.name !== loading.get(fileName)) file.delete();
    }
  } catch (e) {
    console.warn('Reste eines Downloads konnten nicht gelöscht werden.', e);
  }
}

/** Lädt eine große Datei. Erst vollständig und geprüft bekommt sie den endgültigen Namen. */
export async function downloadFile({ url, folder, fileName, bytes, noSpace, onProgress, signal, verify }: {
  url: string;
  folder: Directory;
  fileName: string;
  /** Erwartete Größe für Speicherplatz und Fortschritt. */
  bytes: number;
  /** Meldung bei zu wenig freiem Speicher. */
  noSpace: string;
  onProgress: (share: number) => void;
  signal: AbortSignal;
  /** Prüft die geladene Datei und wirft, wenn sie nicht stimmt. */
  verify?: (file: File) => Promise<void>;
}): Promise<void> {
  // Jeder Lauf hat seine eigene Teil-Datei, damit das Aufräumen des vorigen sie nicht trifft.
  const partName = `${fileName}.${Date.now()}.part`;
  const part = new File(folder, partName);
  removeParts(folder, fileName);
  if (Paths.availableDiskSpace < bytes * 1.1) throw new Error(noSpace);
  let expected = -1;
  const task = File.createDownloadTask(url, part, {
    signal,
    onProgress: ({ bytesWritten, totalBytes }) => {
      expected = totalBytes;
      onProgress(bytesWritten / (totalBytes > 0 ? totalBytes : bytes));
    },
  });
  // Nach einem Abbruch meldet sich der Download auf Android manchmal gar nicht mehr.
  const aborted = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Der Download wurde abgebrochen.')), { once: true });
  });
  loading.set(fileName, partName);
  try {
    await Promise.race([task.downloadAsync(), aborted]);
    if (!part.exists || (expected > 0 && part.size !== expected)) throw new Error('Der Download ist unvollständig.');
    if (verify) await Promise.race([verify(part), aborted]);
    part.rename(fileName);
  } catch (e) {
    if (part.exists) part.delete();
    throw e;
  } finally {
    if (loading.get(fileName) === partName) loading.delete(fileName);
    if (!signal.aborted) task.release();
  }
}
