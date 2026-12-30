import { ARMS } from './arms';
import { BACK } from './back';
import { CALVES } from './calves';
import { CORE } from './core';
import { GYM } from './gym';
import { HIP } from './hip';
import { LEGS } from './legs';
import { MACHINES } from './machines';
import { PUSH } from './push';
import type { Guide } from './types';

/** Anleitungen je Übung. Jede Übung im Katalog hat eine. */
export const GUIDES: Record<string, Guide | undefined> = { ...PUSH, ...LEGS, ...HIP, ...BACK, ...CORE, ...ARMS, ...CALVES, ...MACHINES, ...GYM };
export type { Guide } from './types';
