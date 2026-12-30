import { describe, expect, it } from 'vitest';
import { afterRest, hasGermanVoice, holdLine, introLine, setLine } from '../src/lib/voice';

describe('Ansagen', () => {
  it('nennt Übung und Merksatz nur beim ersten Satz', () => {
    expect(setLine('Liegestütz', 1, 'Mach dich steif wie ein Brett.', false)).toBe('Liegestütz. Mach dich steif wie ein Brett.');
    expect(setLine('Bankdrücken', 1, undefined, false)).toBe('Bankdrücken.');
    expect(setLine('Liegestütz', 2, 'Mach dich steif wie ein Brett.', false)).toBe('Liegestütz, Satz 2.');
    expect(afterRest(setLine('Liegestütz', 2, 'Mach dich steif wie ein Brett.', true))).toBe('Weiter geht’s. Satz 2.');
    expect(introLine('Kniebeuge')).toBe('Neu für dich: Kniebeuge.');
  });

  it('sagt beim Halten Start, Zehner, Ziel und Ende', () => {
    const at = (seconds: number, target: [number, number] = [20, 40]) => holdLine({ ready: 0, seconds }, target);
    expect(holdLine({ ready: 3, seconds: 0 }, [20, 40])).toBe('Geh in Position.');
    expect([0, 1, 10, 20, 30, 40, 50].map((s) => at(s))).toEqual(['Los.', null, '10 Sekunden.', 'Ziel geschafft.', '30 Sekunden.', 'Stark, das reicht!', null]);
    expect(at(10, [12, 20])).toBeNull();
    expect(at(20, [20, 20])).toBe('Stark, das reicht!');
  });

  it('zählt nur deutsche Stimmen, die auf dem Handy liegen', () => {
    expect(hasGermanVoice([{ identifier: 'de-de-x-nfh-local', language: 'de-DE' }])).toBe(true);
    expect(hasGermanVoice([{ identifier: 'Katja', language: 'de' }])).toBe(true);
    expect(hasGermanVoice([{ identifier: 'de-de-x-nfh-network', language: 'de-DE' }, { identifier: 'en-us-x-local', language: 'en-US' }])).toBe(false);
    expect(hasGermanVoice([])).toBe(false);
  });
});
