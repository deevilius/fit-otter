export interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

/** Führt eine Anfrage aus. Die Antwort ist JSON nach `schema`. */
export type Complete = (messages: ChatMessage[], schema: object, maxTokens: number) => Promise<string>;

export interface ModelInfo {
  url: string;
  fileName: string;
  bytes: number;
}

// Qwen3 1.7B, Apache 2.0. Dieselbe Datei läuft auf dem Handy und in der Web-Version.
export const MODEL: ModelInfo = {
  url: 'https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q4_K_M.gguf',
  fileName: 'Qwen3-1.7B-Q4_K_M.gguf',
  bytes: 1_107_409_472,
};

export type ModelStatus = 'unsupported' | 'missing' | 'ready';

export interface LoadedModel {
  complete: Complete;
  /** Gibt den Arbeitsspeicher frei und bricht eine laufende Anfrage ab. */
  close: () => Promise<void>;
}
