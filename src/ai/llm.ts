import { File, Paths } from 'expo-file-system';
import { initLlama } from 'llama.rn';
import { TurboModuleRegistry } from 'react-native';
import { MODEL, type LoadedModel, type ModelStatus } from './types';

// Der Dokumentenordner wird vom System nicht aufgeräumt.
const modelFile = () => new File(Paths.document, MODEL.fileName);

/** Teil-Datei des laufenden Downloads. */
let loading: string | null = null;

/** Räumt Reste abgebrochener Downloads weg, auch wenn die App dabei beendet wurde. */
function removeParts() {
  try {
    for (const file of Paths.document.list()) {
      if (file instanceof File && file.name.startsWith(MODEL.fileName) && file.name.endsWith('.part') && file.name !== loading) file.delete();
    }
  } catch (e) {
    console.warn('Reste eines Downloads konnten nicht gelöscht werden.', e);
  }
}

export async function getModelStatus(): Promise<ModelStatus> {
  // In Expo Go fehlt der native Teil von llama.rn.
  if (!TurboModuleRegistry.get('RNLlama')) return 'unsupported';
  removeParts();
  return modelFile().exists ? 'ready' : 'missing';
}

export async function downloadModel(onProgress: (share: number) => void, signal: AbortSignal): Promise<void> {
  // Erst die vollständige Datei bekommt den endgültigen Namen.
  // Jeder Lauf hat seine eigene Teil-Datei, damit das Aufräumen des vorigen sie nicht trifft.
  const partName = `${MODEL.fileName}.${Date.now()}.part`;
  const part = new File(Paths.document, partName);
  removeParts();
  if (Paths.availableDiskSpace < MODEL.bytes * 1.1) throw new Error('Auf dem Gerät ist zu wenig Speicher frei. Die KI braucht 1,1 GB.');
  let expected = -1;
  const task = File.createDownloadTask(MODEL.url, part, {
    signal,
    onProgress: ({ bytesWritten, totalBytes }) => {
      expected = totalBytes;
      onProgress(bytesWritten / (totalBytes > 0 ? totalBytes : MODEL.bytes));
    },
  });
  // Nach einem Abbruch meldet sich der Download auf Android manchmal gar nicht mehr.
  const aborted = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Der Download wurde abgebrochen.')), { once: true });
  });
  loading = partName;
  try {
    await Promise.race([task.downloadAsync(), aborted]);
    if (!part.exists || (expected > 0 && part.size !== expected)) throw new Error('Der Download ist unvollständig.');
    part.rename(MODEL.fileName);
  } catch (e) {
    if (part.exists) part.delete();
    throw e;
  } finally {
    if (loading === partName) loading = null;
    if (!signal.aborted) task.release();
  }
}

export async function deleteModel(): Promise<void> {
  const file = modelFile();
  if (file.exists) file.delete();
  removeParts();
}

export async function openModel(): Promise<LoadedModel> {
  const context = await initLlama({ model: modelFile().uri, n_ctx: 2048 });
  return {
    complete: async (messages, schema, maxTokens) => {
      const result = await context.completion({
        messages,
        n_predict: maxTokens,
        temperature: 0,
        enable_thinking: false,
        response_format: { type: 'json_schema', json_schema: { strict: true, schema } },
      });
      return result.content || result.text;
    },
    close: async () => {
      await context.stopCompletion();
      await context.release();
    },
  };
}
