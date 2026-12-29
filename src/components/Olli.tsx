import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Mood } from '../lib/olli';
import { C } from '../lib/theme';

const WHITE = '#FFFFFF';
const HEAD = 'M60 94C60 56 86 38 120 38S180 56 180 94C180 124 156 140 120 140S60 124 60 94Z';

/** Dauer eines Atemzugs in ms und wie weit sich Olli dabei hebt. */
const BREATH: Record<Mood, { ms: number; lift: number }> = {
  ready: { ms: 1600, lift: 0.025 }, ask: { ms: 1600, lift: 0.025 }, think: { ms: 1100, lift: 0.03 }, run: { ms: 420, lift: 0.04 },
  sleep: { ms: 2600, lift: 0.05 }, calm: { ms: 2600, lift: 0.04 }, strain: { ms: 420, lift: 0.03 }, cheer: { ms: 1300, lift: 0.03 },
};

const Line = ({ d, color = C.ink, width = 5 }: { d: string; color?: string; width?: number }) => (
  <Path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
);
const Arm = ({ d }: { d: string }) => <Line d={d} color={C.furDark} width={21} />;

/** Klotz, die Kugelhantel. Andere Otter haben einen Lieblingsstein, Olli hat Klotz. */
const Klotz = ({ transform }: { transform: string }) => (
  <G transform={transform}>
    <Path d="M68 78L57 38Q54 18 76 18H124Q146 18 143 38L132 78" stroke={C.ink} strokeWidth={20} fill="none" />
    <Path d="M36 107C36 76 63 57 100 57S164 76 164 107C164 131 151 149 137 157H63C49 149 36 131 36 107Z" fill={C.ink} />
    <Circle cx={75} cy={102} r={10} fill={WHITE} />
    <Circle cx={125} cy={102} r={10} fill={WHITE} />
    <Line d="M87 121q13 13 26 0" color={WHITE} width={7} />
  </G>
);

function Eyes({ mood, closed }: { mood: Mood; closed: boolean }) {
  if (mood === 'sleep' || mood === 'calm') return <Line d="M82 88q10 8 20 0M138 88q10 8 20 0" />;
  if (mood === 'cheer') return <Line d="M82 91q10 -13 20 0M138 91q10 -13 20 0" />;
  if (mood === 'strain') return <Line d="M83 79l15 8l-15 8M157 79l-15 8l15 8" />;
  if (closed) return <Line d="M83 87h18M139 87h18" />;
  // Beim Nachdenken schaut Olli nach oben, bei einer Frage zur Seite.
  const [dx, dy] = mood === 'think' ? [3, -4] : mood === 'ask' ? [4, 0] : [0, 1];
  return (
    <G>
      {[92, 148].map((x) => (
        <G key={x}>
          <Circle cx={x} cy={86} r={11.5} fill={WHITE} />
          <Circle cx={x + dx} cy={86 + dy} r={7.5} fill={C.ink} />
          <Circle cx={x + dx + 2.5} cy={83 + dy} r={2.4} fill={WHITE} />
        </G>
      ))}
    </G>
  );
}

function Mouth({ mood }: { mood: Mood }) {
  if (mood === 'cheer' || mood === 'run') {
    return (
      <G>
        <Path d="M103 111h34q-2 19 -17 19t-17 -19z" fill={C.ink} />
        <Path d="M111 125q9 -7 18 0q-4 5 -9 5t-9 -5z" fill={C.tongue} />
      </G>
    );
  }
  if (mood === 'strain') {
    return (
      <G>
        <Rect x={104} y={112} width={32} height={13} rx={5} fill={WHITE} stroke={C.ink} strokeWidth={3.5} />
        <Line d="M115 113v11M125 113v11" width={2.5} />
      </G>
    );
  }
  if (mood === 'sleep' || mood === 'think') return <Ellipse cx={120} cy={118} rx={5} ry={mood === 'sleep' ? 6 : 4} fill={C.ink} />;
  return <Line d={mood === 'ask' ? 'M111 117q9 4 18 -3' : 'M120 107v5M106 113q7 8 14 0q7 8 14 0'} width={4} />;
}

const Head = ({ mood, closed = false }: { mood: Mood; closed?: boolean }) => (
  <G>
    <Circle cx={68} cy={62} r={15} fill={C.fur} />
    <Circle cx={172} cy={62} r={15} fill={C.fur} />
    <Circle cx={68} cy={62} r={7} fill={C.furDark} />
    <Circle cx={172} cy={62} r={7} fill={C.furDark} />
    <Path d={HEAD} fill={C.fur} />
    <Path d="M73 65Q120 47 167 65" stroke={C.highlight} strokeWidth={13} fill="none" />
    <Ellipse cx={103} cy={111} rx={25} ry={19} fill={C.belly} />
    <Ellipse cx={137} cy={111} rx={25} ry={19} fill={C.belly} />
    <Ellipse cx={120} cy={120} rx={25} ry={16} fill={C.belly} />
    <Eyes mood={mood} closed={closed} />
    <Mouth mood={mood} />
    <Path d="M106 96Q106 90 120 90T134 96Q134 101 127 105.5Q120 110 113 105.5Q106 101 106 96Z" fill={C.ink} />
    <Line d="M80 108L50 103M80 116L53 121M160 108L190 103M160 116L187 121" width={3} />
  </G>
);

const Tail = () => <Path d="M146 238C186 254 218 236 226 196C228 182 214 178 208 190C198 214 176 220 150 206Z" fill={C.furDark} />;
const Body = () => (
  <G>
    <Path d="M88 120C72 150 64 184 66 212C68 240 92 250 120 250S172 240 174 212C176 184 168 150 152 120Z" fill={C.fur} />
    <Ellipse cx={120} cy={198} rx={35} ry={44} fill={C.belly} />
  </G>
);

/** Treibt auf dem Rücken, mit Klotz auf dem Bauch. */
const Floating = () => (
  <G>
    <Line d="M192 168Q224 168 224 140" color={C.furDark} width={20} />
    <Path d="M66 154C96 116 184 120 210 152C214 182 190 194 140 194S70 188 66 154Z" fill={C.fur} />
    <Ellipse cx={150} cy={150} rx={46} ry={19} fill={C.belly} />
    <Ellipse cx={200} cy={134} rx={10} ry={19} fill={C.furDark} transform="rotate(20 200 134)" />
    <Klotz transform="translate(122 80) scale(0.32)" />
    <Arm d="M112 146Q124 128 138 136" />
    <G transform="translate(-36 66) scale(0.82) rotate(-10 120 88)"><Head mood="sleep" /></G>
    <Path d="M4 180q14.5 -11 29 0t29 0t29 0t29 0t29 0t29 0t29 0t29 0Q226 238 120 238Q14 238 4 180Z" fill={C.water} />
    <Line d="M40 206q10 -7 20 0t20 0M136 214q10 -7 20 0t20 0" color={C.ripple} />
    <Line d="M110 46h15l-15 18h15M142 14h20l-20 25h20" />
  </G>
);

const Running = ({ closed }: { closed: boolean }) => (
  <G>
    <G transform="translate(0 -12) rotate(9 120 150)">
      <Path d="M92 226C52 236 24 214 22 176C22 164 36 162 40 174C46 200 66 206 92 200Z" fill={C.furDark} />
      <Line d="M100 230Q78 252 50 244" color={C.furDark} width={22} />
      <Body />
      <Line d="M144 232Q176 226 174 250l12 2" color={C.furDark} width={22} />
      <Arm d="M82 154Q52 170 70 194" />
      <Arm d="M158 154Q184 178 202 152" />
      <Head mood="run" closed={closed} />
    </G>
    <Line d="M12 66h20M5 90h26M12 114h16" color={C.highlight} width={6} />
  </G>
);

const Sitting = () => (
  <G>
    <Tail />
    <Body />
    <Line d="M78 232Q92 256 140 246M162 232Q148 256 100 246" color={C.furDark} width={22} />
    <Arm d="M80 152Q48 180 58 216" />
    <Arm d="M160 152Q192 180 182 216" />
    <Head mood="calm" />
  </G>
);

type Standing = Exclude<Mood, 'sleep' | 'run' | 'calm'>;
const HANGING = 'M80 152Q52 172 62 200';
const ARMS: Record<Standing, [string, string]> = {
  ready: [HANGING, 'M160 153Q206 154 214 112'],
  strain: ['M82 156Q52 190 92 200', 'M158 156Q188 190 148 200'],
  cheer: ['M82 152Q40 142 34 96', 'M158 152Q200 142 206 96'],
  ask: [HANGING, 'M160 158Q204 184 144 137'],
  think: [HANGING, 'M160 158Q204 184 138 139'],
};

function Extras({ mood }: { mood: Standing }) {
  if (mood === 'strain') return <Path d="M200 60q-15 23 0 28q15 -5 0 -28M32 84q-11 17 0 21q11 -4 0 -21" fill={C.water} />;
  if (mood === 'cheer') return <Line d="M30 40l9 11M12 66l12 5M210 40l-9 11M228 66l-12 5" color={C.highlight} width={6} />;
  if (mood === 'think') return <G fill={C.ink}><Circle cx={192} cy={50} r={5} /><Circle cx={207} cy={34} r={7} /><Circle cx={226} cy={14} r={10} /></G>;
  if (mood === 'ask') {
    return (
      <G>
        <Line d="M196 34q2 -16 17 -14q15 3 9 17q-4 7 -11 9v8" width={7} />
        <Circle cx={211} cy={68} r={4.5} fill={C.ink} />
      </G>
    );
  }
  return null;
}

function Upright({ mood, closed }: { mood: Standing; closed: boolean }) {
  const [left, right] = ARMS[mood];
  // Die Pfote am Kinn liegt vor dem Kopf, sonst liegt der Kopf vorn.
  const atChin = mood === 'ask' || mood === 'think';
  return (
    <G>
      <Tail />
      <Ellipse cx={94} cy={250} rx={22} ry={10} fill={C.furDark} />
      <Ellipse cx={146} cy={250} rx={22} ry={10} fill={C.furDark} />
      <Body />
      {mood === 'strain' && <Klotz transform="translate(78 146) scale(0.42)" />}
      <Arm d={left} />
      {!atChin && <Arm d={right} />}
      <G transform={mood === 'ask' ? 'rotate(-8 120 130)' : mood === 'think' ? 'rotate(5 120 130)' : 'rotate(0)'}><Head mood={mood} closed={closed} /></G>
      {atChin && <Arm d={right} />}
      <Extras mood={mood} />
    </G>
  );
}

function Figure({ mood, closed }: { mood: Mood; closed: boolean }) {
  if (mood === 'sleep') return <Floating />;
  if (mood === 'run') return <Running closed={closed} />;
  if (mood === 'calm') return <Sitting />;
  return <Upright mood={mood} closed={closed} />;
}

/** Olli, der Otter. Reine Zierde, deshalb für Screenreader unsichtbar. */
export function Olli({ mood, height }: { mood: Mood; height: number }) {
  const reduced = useReducedMotion();
  // Besuchte Tabs bleiben im Hintergrund bestehen. Dort soll sich nichts bewegen.
  const calm = !useIsFocused() || reduced;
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
    return () => {
      clearTimeout(timer);
      setClosed(false);
    };
  }, [calm]);

  const { lift } = BREATH[mood];
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: hop.get() }, { scaleY: 1 + lift * breath.get() }] }));

  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
      <Animated.View style={[{ width: (height * 240) / 264, height, transformOrigin: 'bottom' }, style]}>
        <Svg width="100%" height="100%" viewBox="0 0 240 264"><Figure mood={mood} closed={closed && !calm} /></Svg>
      </Animated.View>
    </View>
  );
}

/** Nur Ollis Kopf, ohne Bewegung. Für kleine Flächen wie Antworttasten. */
export const OlliHead = ({ mood, height }: { mood: Mood; height: number }) => (
  <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
    <Svg width={(height * 152) / 116} height={height} viewBox="44 31 152 116"><Head mood={mood} /></Svg>
  </View>
);

/** Kleiner Otterkopf für einen Wochentag, mit Haken, wenn trainiert wurde. */
export const DayOtter = ({ size, trained }: { size: number; trained: boolean }) => {
  const color = trained ? C.accent : C.ghost;
  return (
    <Svg width={size} height={size} viewBox="46 15 148 148">
      <Circle cx={68} cy={62} r={15} fill={color} />
      <Circle cx={172} cy={62} r={15} fill={color} />
      <Path d={HEAD} fill={color} />
      <Line d="M66 106L51 103M66 117L54 120M174 106L189 103M174 117L186 120" color={color} />
      {trained && <Line d="M94 90l19 19l35 -38" color={C.onAccent} width={13} />}
    </Svg>
  );
};
