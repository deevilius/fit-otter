import { File, Paths } from 'expo-file-system';
import { initLlama } from 'llama.rn';
import { TurboModuleRegistry } from 'react-native';
import { downloadFile, removeParts } from '../files/download';
import { MODEL, type LoadedModel, type ModelStatus } from './types';

// Der Dokumentenordner wird vom System nicht aufgeräumt.
const modelFile = () => new File(Paths.document, MODEL.fileName);

const removeModelParts = () => removeParts(Paths.document, MODEL.fileName);

export async function getModelStatus(): Promise<ModelStatus> {
  // In Expo Go fehlt der native Teil von llama.rn.
  if (!TurboModuleRegistry.get('RNLlama')) return 'unsupported';
  removeModelParts();
  return modelFile().exists ? 'ready' : 'missing';
}

export async function downloadModel(onProgress: (share: number) => void, signal: AbortSignal): Promise<void> {
  await downloadFile({
    url: MODEL.url,
    folder: Paths.document,
    fileName: MODEL.fileName,
    bytes: MODEL.bytes,
    noSpace: 'Auf dem Gerät ist zu wenig Speicher frei. Die KI braucht 1,1 GB.',
    onProgress,
    signal,
  });
}

export async function deleteModel(): Promise<void> {
  const file = modelFile();
  if (file.exists) file.delete();
  removeModelParts();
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
