import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Mood } from '../lib/klotz';
import { C } from '../lib/theme';

const WHITE = '#FFFFFF';
const HANDLE = 'M68 78L57 38Q54 18 76 18H124Q146 18 143 38L132 78';
const BODY = 'M36 107C36 76 63 57 100 57S164 76 164 107C164 131 151 149 137 157H63C49 149 36 131 36 107Z';

/** Dauer eines Atemzugs in ms und wie weit sich Klotz dabei hebt. */
const BREATH: Record<Mood, { ms: number; lift: number }> = {
  ready: { ms: 1600, lift: 0.025 }, ask: { ms: 1600, lift: 0.025 }, think: { ms: 1100, lift: 0.03 },
  sleep: { ms: 2600, lift: 0.05 }, strain: { ms: 420, lift: 0.03 }, cheer: { ms: 1300, lift: 0.03 },
};

function Eyes({ mood, closed }: { mood: Mood; closed: boolean }) {
  const line = (d: string) => <Path d={d} stroke={WHITE} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
  if (mood === 'sleep') return line('M66 102q9 8 18 0M116 102q9 8 18 0');
  if (mood === 'cheer') return line('M66 104q9 -12 18 0M116 104q9 -12 18 0');
  if (mood === 'strain') return line('M67 94l14 8l-14 8M133 94l-14 8l14 8');
  if (closed) return line('M68 102h14M118 102h14');
  // Beim Nachdenken schaut Klotz nach oben, bei einer Frage zur Seite.
  const [dx, dy] = mood === 'think' ? [3, -4] : mood === 'ask' ? [3, 0] : [0, 1];
  return (
    <G>
      <Circle cx={75} cy={102} r={10} fill={WHITE} />
      <Circle cx={125} cy={102} r={10} fill={WHITE} />
      <Circle cx={75 + dx} cy={102 + dy} r={5} fill={C.ink} />
      <Circle cx={125 + dx} cy={102 + dy} r={5} fill={C.ink} />
    </G>
  );
}

function Mouth({ mood }: { mood: Mood }) {
  if (mood === 'cheer') return <Path d="M84 116h32q-2 20 -16 20t-16 -20z" fill={WHITE} />;
  if (mood === 'strain') {
    return (
      <G>
        <Rect x={84} y={120} width={32} height={13} rx={5} fill={WHITE} />
        <Path d="M94 120v13M106 120v13" stroke={C.ink} strokeWidth={2.5} />
      </G>
    );
  }
  if (mood === 'sleep' || mood === 'think') return <Ellipse cx={100} cy={124} rx={5} ry={mood === 'sleep' ? 6 : 4} fill={WHITE} />;
  return <Path d={mood === 'ask' ? 'M91 124q9 5 18 -2' : 'M87 119q13 13 26 0'} stroke={WHITE} strokeWidth={5} strokeLinecap="round" fill="none" />;
}

function Extras({ mood }: { mood: Mood }) {
  if (mood === 'strain') return <Path d="M174 48q-13 20 0 24q13 -4 0 -24M22 66q-10 15 0 18q10 -3 0 -18" fill={C.sweat} />;
  if (mood === 'sleep') {
    return <Path d="M160 52h14l-14 16h14M178 16h18l-18 22h18" stroke={C.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
  }
  if (mood === 'cheer') {
    return (
      <G>
        <Path d="M42 104Q18 92 16 62M158 104Q182 92 184 62" stroke={C.ink} strokeWidth={11} strokeLinecap="round" fill="none" />
        <Path d="M34 24l8 10M12 36l2 8M166 24l-8 10M188 36l-2 8" stroke={C.highlight} strokeWidth={5} strokeLinecap="round" />
      </G>
    );
  }
  if (mood === 'think') return <G fill={C.ink}><Circle cx={158} cy={52} r={4} /><Circle cx={172} cy={38} r={6} /><Circle cx={188} cy={18} r={9} /></G>;
  return null;
}

/** Klotz, die Kugelhantel. Reine Zierde, deshalb für Screenreader unsichtbar. Mit `still` bewegt er sich nicht. */
export function Klotz({ mood, height, still = false }: { mood: Mood; height: number; still?: boolean }) {
  const reduced = useReducedMotion();
  // Besuchte Tabs bleiben im Hintergrund bestehen. Dort soll sich nichts bewegen.
  const calm = !useIsFocused() || reduced || still;
  const breath = useSharedValue(0);
  const hop = useSharedValue(0);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (calm) return;
    breath.set(withRepeat(withTiming(1, { duration: BREATH[mood].ms, easing: Easing.inOut(Easing.quad) }), -1, true));
    if (mood === 'cheer') {
      const jump = (by: number) => [withTiming(-height * by, { duration: 200, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) })];
      hop.set(withDelay(150, withSequence(...jump(0.14), ...jump(0.07))));
    }
    return () => {
      cancelAnimation(breath);
      cancelAnimation(hop);
      breath.set(0);
      hop.set(0);
    };
  }, [calm, mood, height, breath, hop]);

  useEffect(() => {
    if (calm) return;
    let timer: ReturnType<typeof setTimeout>;
    const open = () => { setClosed(false); timer = setTimeout(blink, 2500 + Math.random() * 2500); };
    const blink = () => { setClosed(true); timer = setTimeout(open, 130); };
    timer = setTimeout(blink, 2000);
    return () => clearTimeout(timer);
  }, [calm]);

  const { lift } = BREATH[mood];
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: hop.get() }, { scaleY: 1 + lift * breath.get() }] }));

  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
      <Animated.View style={[{ width: height * 1.25, height, transformOrigin: 'bottom' }, style]}>
        <Svg width="100%" height="100%" viewBox="0 0 200 160">
          <Path d={HANDLE} stroke={C.ink} strokeWidth={20} fill="none" />
          <Path d={BODY} fill={C.ink} />
          <Eyes mood={mood} closed={closed && !calm} />
          <Mouth mood={mood} />
          <Extras mood={mood} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Kleine Kugelhantel für einen Wochentag, mit Haken, wenn trainiert wurde. */
export const DayBell = ({ size, trained }: { size: number; trained: boolean }) => {
  const color = trained ? C.accent : C.ghost;
  return (
    <Svg width={size} height={size} viewBox="25 7 150 150">
      <Path d={HANDLE} stroke={color} strokeWidth={20} fill="none" />
      <Path d={BODY} fill={color} />
      {trained && <Path d="M76 108l17 17l32 -34" stroke={C.onAccent} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
    </Svg>
  );
};
