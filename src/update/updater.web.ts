import type { AppUpdate } from '../lib/update';

// Die Web-Version ist immer aktuell.
export const installedCode: number | null = null;

const unsupported = async (): Promise<never> => { throw new Error('Updates gibt es nur in der Android-App.'); };

export const fetchLatest: () => Promise<AppUpdate> = unsupported;
export const downloadUpdate: (update: AppUpdate, onProgress: (share: number) => void, signal: AbortSignal) => Promise<void> = unsupported;
export const installUpdate: (update: AppUpdate) => Promise<void> = unsupported;
export const isDownloaded = (_update: AppUpdate): boolean => false;
export const cleanUp = (_update: AppUpdate | null): void => {};
