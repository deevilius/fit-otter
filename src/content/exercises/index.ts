import { ARMS } from './arms';
import { BACK } from './back';
import { CALVES } from './calves';
import { CORE } from './core';
import { HIP } from './hip';
import { LEGS } from './legs';
import { MACHINES } from './machines';
import { PUSH } from './push';
import type { Guide } from './types';

/** Anleitungen je Übung. Übungen ohne Eintrag sind noch nicht erklärt. */
export const GUIDES: Record<string, Guide | undefined> = { ...PUSH, ...LEGS, ...HIP, ...BACK, ...CORE, ...ARMS, ...CALVES, ...MACHINES };
export type { Guide } from './types';
