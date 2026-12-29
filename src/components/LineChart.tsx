import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { fullDate, formatKg, shortDate } from '../lib/format';
import { nearest, placePoints, type Point } from '../lib/progress';
import { C, F } from '../lib/theme';

const HEIGHT = 120;
/** Platz für Punkt und Rand. */
const PAD = 10;

/** Verlauf eines Werts. Tippen zeigt den nächstgelegenen Tag, sonst steht oben der letzte. */
export function LineChart({ points, unit }: { points: Point[]; unit: string }) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (points.length === 0) return null;
  const at = picked !== null && picked < points.length ? picked : points.length - 1;
  const text = (p: Point) => `${formatKg(p.value)} ${unit}`;
  const head = (
    <View style={s.head}>
      <Text style={s.value}>{text(points[at])}</Text>
      <Text style={s.small}>{fullDate(points[at].date)}</Text>
    </View>
  );
  if (points.length === 1) return head;

  const inner = Math.max(0, width - 2 * PAD);
  const places = placePoints(points);
  const spots = places.map(({ x, y }) => ({ x: PAD + x * inner, y: PAD + (1 - y) * (HEIGHT - 2 * PAD) }));
  const values = points.map((p) => p.value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const pick = (x: number) => { if (inner > 0) setPicked(nearest(places, (x - PAD) / inner)); };
  return (
    <View style={s.chart}>
      {head}
      <View accessible accessibilityRole="image" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessibilityLabel={`Verlauf mit ${points.length} Tagen, von ${text(points[0])} am ${fullDate(points[0].date)} bis ${text(points.at(-1)!)} am ${fullDate(points.at(-1)!.date)}`}
        onStartShouldSetResponder={() => true} onResponderRelease={(e) => pick(e.nativeEvent.locationX)}>
        <View style={s.untouchable}>
          <Svg width={width} height={HEIGHT}>
            {(low === high ? [HEIGHT / 2] : [PAD, HEIGHT - PAD]).map((y) => <Line key={y} x1={0} x2={width} y1={y} y2={y} stroke={C.rule} strokeWidth={1} />)}
            <Polyline points={spots.map(({ x, y }) => `${x},${y}`).join(' ')} stroke={C.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
            <Circle cx={spots[at].x} cy={spots[at].y} r={6} fill={C.accent} stroke={C.surface} strokeWidth={2} />
          </Svg>
        </View>
      </View>
      <View style={s.axis}>
        <Text style={s.small}>{shortDate(points[0].date)}</Text>
        <Text style={s.small}>{low === high ? `immer ${formatKg(low)}` : `${formatKg(low)} bis ${formatKg(high)}`} {unit}</Text>
        <Text style={s.small}>{shortDate(points.at(-1)!.date)}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  chart: { gap: 8 },
  untouchable: { pointerEvents: 'none' },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  value: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
});
