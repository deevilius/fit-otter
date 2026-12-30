import Svg, { Path } from 'react-native-svg';
import { toQR } from 'toqr';
import { C } from '../lib/theme';

/** Heller Rand in Kästchen. Ohne ihn finden manche Kameras den Code nicht. */
const QUIET = 2;

/** QR-Code, dunkel auf Weiß. Gehört auf eine weiße Karte. */
export function QrCode({ text, maxSize, label }: { text: string; maxSize: number; label: string }) {
  const cells = toQR(text);
  const n = Math.sqrt(cells.length);
  let path = '';
  cells.forEach((on, i) => { if (on) path += `M${i % n} ${Math.floor(i / n)}h1v1h-1z`; });
  // Kleine Codes dürfen klein bleiben, ein ganzer Plan braucht den Platz.
  const size = Math.min(maxSize, n > 57 ? 360 : 260);
  return (
    <Svg width={size} height={size} viewBox={`${-QUIET} ${-QUIET} ${n + 2 * QUIET} ${n + 2 * QUIET}`} accessibilityRole="image" accessibilityLabel={label}>
      <Path d={path} fill={C.ink} />
    </Svg>
  );
}
