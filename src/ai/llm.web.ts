import type { Wllama } from '@wllama/wllama';
import wasmUrl from '@wllama/wllama/esm/wasm/wllama.wasm';
import { MODEL, type LoadedModel, type ModelStatus } from './types';

async function createEngine(): Promise<Wllama> {
  const { Wllama, LoggerWithoutDebug } = await import('@wllama/wllama');
  const engine = new Wllama({ default: wasmUrl }, { allowOffline: true, suppressNativeLog: true, logger: LoggerWithoutDebug });
  engine.setCompat(null); // sonst lädt die Bibliothek für ältere Browser Code von einem fremden Server
  return engine;
}

export async function getModelStatus(): Promise<ModelStatus> {
  const models = await (await createEngine()).modelManager.getModels();
  return models.some((m) => m.url === MODEL.url) ? 'ready' : 'missing';
}

export async function downloadModel(onProgress: (share: number) => void, signal: AbortSignal): Promise<void> {
  const engine = await createEngine();
  await engine.modelManager.downloadModel(MODEL.url, { signal, progressCallback: ({ loaded, total }) => onProgress(loaded / total) });
}

export async function deleteModel(): Promise<void> {
  const models = await (await createEngine()).modelManager.getModels();
  await Promise.all(models.filter((m) => m.url === MODEL.url).map((m) => m.remove()));
}

async function load(gpu: boolean): Promise<Wllama> {
  const engine = await createEngine();
  try {
    await engine.loadModelFromUrl(MODEL.url, { n_ctx: 2048, ...(gpu ? {} : { n_gpu_layers: 0 }) });
    return engine;
  } catch (e) {
    await engine.exit().catch(() => {});
    throw e;
  }
}

export async function openModel(): Promise<LoadedModel> {
  const engine = await load(true).catch(() => load(false)); // ohne brauchbare Grafikkarte rechnet der Prozessor
  return {
    complete: async (messages, schema, maxTokens) => {
      const result = await engine.createChatCompletion({
        messages,
        max_tokens: maxTokens,
        temperature: 0,
        chat_template_kwargs: { enable_thinking: false },
        response_format: { type: 'json_schema', json_schema: { name: 'antwort', strict: true, schema: schema as Record<string, unknown> } },
      });
      return result.choices[0].message.content ?? '';
    },
    close: () => engine.exit(),
  };
}
