import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fileOf, PIECES } from '../scripts/voice/pieces';
import { afterRest, holdLine, introLine, nameOf, setLine } from '../src/lib/voice';

describe('Ansagen', () => {
  it('nennt Übung und Merksatz nur beim ersten Satz', () => {
    expect(setLine('Liegestütz', 1, 'Mach dich steif wie ein Brett.', false)).toEqual(['Liegestütz.', 'Mach dich steif wie ein Brett.']);
    expect(setLine('Bankdrücken', 1, undefined, false)).toEqual(['Bankdrücken.']);
    expect(setLine('Liegestütz', 2, 'Mach dich steif wie ein Brett.', false)).toEqual(['Liegestütz.', 'Satz 2.']);
    expect(afterRest(setLine('Liegestütz', 2, 'Mach dich steif wie ein Brett.', true))).toEqual(['Weiter geht’s.', 'Satz 2.']);
    expect(introLine('Kniebeuge')).toEqual(['Neu für dich:', 'Kniebeuge.']);
  });

  it('sagt beim Halten Start, Zehner, Ziel und Ende', () => {
    const at = (seconds: number, target: [number, number] = [20, 40]) => holdLine({ ready: 0, seconds }, target);
    expect(holdLine({ ready: 3, seconds: 0 }, [20, 40])).toBe('Geh in Position.');
    expect([0, 1, 10, 20, 30, 40, 50].map((s) => at(s))).toEqual(['Los.', null, '10 Sekunden.', 'Ziel geschafft.', '30 Sekunden.', 'Stark, das reicht!', null]);
    expect(at(10, [12, 20])).toBeNull();
    expect(at(20, [20, 20])).toBe('Stark, das reicht!');
  });

  it('liest den Zusatz in Klammern ohne Klammern', () => {
    expect(nameOf('Schulterdrücken (Kurzhantel)')).toBe('Schulterdrücken, Kurzhantel.');
  });

  // Schlägt das fehl, fehlt eine Aufnahme: scripts/voice/generate.mjs, siehe docs/entwicklung.md.
  it('hat zu jedem Stück genau eine Tondatei', () => {
    const clips = [...readFileSync('src/voice/clips.ts', 'utf8').matchAll(/^ {2}(".*"): require\('\.\.\/\.\.\/(.*)'\),$/gm)]
      .map((m) => [JSON.parse(m[1]), m[2]]);
    expect(clips).toEqual(PIECES.map((p) => [p, `assets/voice/${fileOf(p)}.mp3`]));
    expect(clips.filter(([, file]) => !existsSync(file))).toEqual([]);
    expect(readdirSync('assets/voice')).toHaveLength(PIECES.length);
  });
});
