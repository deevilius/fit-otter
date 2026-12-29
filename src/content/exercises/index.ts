import { BACK } from './back';
import { CORE } from './core';
import { HIP } from './hip';
import { LEGS } from './legs';
import { PUSH } from './push';
import type { Guide } from './types';

/** Anleitungen je Übung. Übungen ohne Eintrag sind noch nicht erklärt. */
export const GUIDES: Record<string, Guide | undefined> = { ...PUSH, ...LEGS, ...HIP, ...BACK, ...CORE };
export type { Guide } from './types';
