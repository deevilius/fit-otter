import { File, Paths } from 'expo-file-system';
import { initLlama } from 'llama.rn';
import { TurboModuleRegistry } from 'react-native';
import { MODEL, type LoadedModel, type ModelStatus } from './types';

// Der Dokumentenordner wird vom System nicht aufgeräumt.
const modelFile = () => new File(Paths.document, MODEL.fileName);

export async function getModelStatus(): Promise<ModelStatus> {
  // In Expo Go fehlt der native Teil von llama.rn.
  if (!TurboModuleRegistry.get('RNLlama')) return 'unsupported';
  return modelFile().exists ? 'ready' : 'missing';
}

export async function downloadModel(onProgress: (share: number) => void, signal: AbortSignal): Promise<void> {
  // Erst die vollständige Datei bekommt den endgültigen Namen.
  const part = new File(Paths.document, `${MODEL.fileName}.part`);
  if (part.exists) part.delete();
  if (Paths.availableDiskSpace < MODEL.bytes * 1.1) throw new Error('Auf dem Gerät ist zu wenig Speicher frei. Die KI braucht 1,1 GB.');
  let expected = -1;
  const task = File.createDownloadTask(MODEL.url, part, {
    signal,
    onProgress: ({ bytesWritten, totalBytes }) => {
      expected = totalBytes;
      onProgress(bytesWritten / (totalBytes > 0 ? totalBytes : MODEL.bytes));
    },
  });
  try {
    await task.downloadAsync();
    if (!part.exists || (expected > 0 && part.size !== expected)) throw new Error('Der Download ist unvollständig.');
    part.rename(MODEL.fileName);
  } catch (e) {
    if (part.exists) part.delete();
    throw e;
  } finally {
    task.release();
  }
}

export async function deleteModel(): Promise<void> {
  const file = modelFile();
  if (file.exists) file.delete();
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
