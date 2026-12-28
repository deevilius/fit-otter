import { expect, it } from 'vitest';
import { C } from '../src/lib/theme';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

const everywhere = [C.ground, C.rest, C.cheer, C.surface, C.well];
const pairs: [string, string, string[]][] = [
  ['ink', C.ink, everywhere],
  ['muted', C.muted, everywhere],
  ['problem', C.problem, everywhere],
  ['onAccent', C.onAccent, [C.accent]],
  ['highlight', C.highlight, [C.surface]],
];

it.each(pairs)('Schriftfarbe %s ist auf jedem ihrer Gründe lesbar (4,5:1)', (_name, text, grounds) => {
  for (const ground of grounds) expect(contrast(text, ground)).toBeGreaterThanOrEqual(4.5);
});
