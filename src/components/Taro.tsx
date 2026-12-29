import { useIsFocused } from 'expo-router';
import { createContext, useContext, useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { OutfitId } from '../content/journey';
import type { Mood } from '../lib/taro';
import { C } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';
import { Outfit } from './Outfit';

/** Was Taro gerade trägt. So muss nicht jede Haltung das Outfit weiterreichen. */
const Wearing = createContext<OutfitId | null>(null);

const WHITE = '#FFFFFF';
const HEAD = 'M72 86C72 60 92 46 120 46S168 60 168 86C168 103 158 110 152 122C147 140 136 149 120 149S93 140 88 122C82 110 72 103 72 86Z';
const EAR = 'M0 0C-19 -14 -22 -52 -5 -72C14 -56 22 -20 17 0Z';
const EAR_INSIDE = 'M1 -6C-9 -18 -11 -44 -4 -57C7 -44 11 -20 9 -6Z';

/** Neigung des linken und rechten Ohrs in Grad: aufrecht ist wach, angelegt ist Anstrengung, hängend ist Pause. */
const EARS: Record<Mood, [number, number]> = {
  ready: [-8, -8], ask: [-6, -34], think: [-26, 2], run: [-46, -46], sleep: [-44, -50], calm: [-20, -20], strain: [-38, -38], cheer: [-2, -2],
};

/** Dauer eines Atemzugs in ms und wie weit sich Taro dabei hebt. */
const BREATH: Record<Mood, { ms: number; lift: number }> = {
  ready: { ms: 1600, lift: 0.025 }, ask: { ms: 1600, lift: 0.025 }, think: { ms: 1100, lift: 0.03 }, run: { ms: 420, lift: 0.04 },
  sleep: { ms: 2600, lift: 0.05 }, calm: { ms: 2600, lift: 0.04 }, strain: { ms: 420, lift: 0.03 }, cheer: { ms: 1300, lift: 0.03 },
};

const Line = ({ d, color = C.ink, width = 5 }: { d: string; color?: string; width?: number }) => (
  <Path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
);
const Arm = ({ d }: { d: string }) => <Line d={d} color={C.furDark} width={17} />;
const Shadow = ({ cx, cy, rx }: { cx: number; cy: number; rx: number }) => <Ellipse cx={cx} cy={cy} rx={rx} ry={6} fill={C.track} />;

/** Klotz, die Kugelhantel. Er reist in Taros Beutel mit. */
const Klotz = ({ transform, asleep = false }: { transform: string; asleep?: boolean }) => (
  <G transform={transform}>
    <Path d="M68 78L57 38Q54 18 76 18H124Q146 18 143 38L132 78" stroke={C.ink} strokeWidth={20} fill="none" />
    <Path d="M36 107C36 76 63 57 100 57S164 76 164 107C164 131 151 149 137 157H63C49 149 36 131 36 107Z" fill={C.ink} />
    {asleep ? <Line d="M64 102q11 8 22 0M114 102q11 8 22 0" color={WHITE} width={7} /> : (
      <G>
        <Circle cx={75} cy={102} r={10} fill={WHITE} />
        <Circle cx={125} cy={102} r={10} fill={WHITE} />
      </G>
    )}
    <Line d="M87 121q13 13 26 0" color={WHITE} width={7} />
  </G>
);

const Ears = ({ tilt: [left, right], fill, inside }: { tilt: [number, number]; fill: string; inside?: string }) => (
  <G>
    {[`translate(88 66) rotate(${left})`, `translate(152 66) scale(-1 1) rotate(${right})`].map((transform) => (
      <G key={transform} transform={transform}>
        <Path d={EAR} fill={fill} />
        {inside && <Path d={EAR_INSIDE} fill={inside} />}
      </G>
    ))}
  </G>
);

function Eyes({ mood, closed }: { mood: Mood; closed: boolean }) {
  if (mood === 'sleep' || mood === 'calm') return <Line d="M84 90q9 8 18 0M138 90q9 8 18 0" />;
  if (mood === 'cheer') return <Line d="M83 93q10 -13 20 0M137 93q10 -13 20 0" />;
  if (mood === 'strain') return <Line d="M84 82l15 8l-15 8M156 82l-15 8l15 8" />;
  if (closed) return <Line d="M84 90h18M138 90h18" />;
  // Beim Nachdenken schaut Taro nach oben, bei einer Frage zur Seite.
  const [dx, dy] = mood === 'think' ? [3, -4] : mood === 'ask' ? [4, 0] : [0, 1];
  return (
    <G>
      {[93, 147].map((x) => (
        <G key={x}>
          <Circle cx={x} cy={89} r={11.5} fill={WHITE} />
          <Circle cx={x + dx} cy={89 + dy} r={7.5} fill={C.ink} />
          <Circle cx={x + dx + 2.5} cy={86 + dy} r={2.4} fill={WHITE} />
        </G>
      ))}
    </G>
  );
}

function Mouth({ mood }: { mood: Mood }) {
  if (mood === 'cheer' || mood === 'run') {
    return (
      <G>
        <Path d="M106 126h28q-1 16 -14 16t-14 -16z" fill={C.ink} />
        <Path d="M112 138q8 -7 16 0q-3 4 -8 4t-8 -4z" fill={C.tongue} />
      </G>
    );
  }
  if (mood === 'strain') {
    return (
      <G>
        <Rect x={105} y={127} width={30} height={11} rx={5} fill={WHITE} stroke={C.ink} strokeWidth={3.5} />
        <Line d="M115 128v9M125 128v9" width={2.5} />
      </G>
    );
  }
  if (mood === 'sleep' || mood === 'think') return <Ellipse cx={120} cy={133} rx={4.5} ry={mood === 'sleep' ? 5.5 : 4} fill={C.ink} />;
  return <Line d={mood === 'ask' ? 'M112 132q9 4 17 -3' : 'M120 120v6M107 127q6.5 8 13 0q6.5 8 13 0'} width={4} />;
}

const Dressed = () => {
  const outfit = useContext(Wearing);
  return outfit && <Outfit id={outfit} />;
};

const Head = ({ mood, closed = false }: { mood: Mood; closed?: boolean }) => (
  <G>
    <Ears tilt={EARS[mood]} fill={C.fur} inside={C.pouch} />
    <Path d={HEAD} fill={C.fur} />
    <Path d="M82 60Q120 44 158 60L166 74Q120 57 74 74Z" fill={C.highlight} />
    <Path d="M90 122C92 107 104 102 120 102S148 107 150 122C148 138 137 145 120 145S92 138 90 122Z" fill={C.belly} />
    <Eyes mood={mood} closed={closed} />
    <Mouth mood={mood} />
    <Path d="M103 109Q103 101 120 101T137 109Q137 115 129 119.5Q120 124 111 119.5Q103 115 103 109Z" fill={C.ink} />
    <Dressed />
  </G>
);

const Tail = () => <Path d="M146 206C182 220 204 206 214 172C218 160 234 163 233 177C230 224 200 252 150 250Z" fill={C.furDark} />;
const Body = ({ klotz = true }: { klotz?: boolean }) => (
  <G>
    <Path d="M100 138C90 158 62 184 62 216C62 240 88 250 120 250S178 240 178 216C178 184 150 158 140 138Z" fill={C.fur} />
    <Ellipse cx={120} cy={196} rx={36} ry={46} fill={C.belly} />
    {klotz && <Klotz transform="translate(86 143) scale(0.34)" />}
    <Path d="M82 196Q120 211 158 196V216Q157 244 120 244Q83 244 82 216Z" fill={C.pouch} />
    <Line d="M82 196Q120 211 158 196" color={C.furDark} />
  </G>
);

/** Schläft auf der Seite, Klotz vor dem Bauch. */
const Lying = () => (
  <G transform="translate(20 24) scale(0.91)">
    <Shadow cx={122} cy={252} rx={108} />
    <Path d="M184 214C214 206 236 222 230 240C226 254 208 252 176 250Z" fill={C.furDark} />
    <Path d="M70 208C92 158 150 150 188 178C214 198 214 236 190 246C160 254 100 252 78 246C62 240 62 222 70 208Z" fill={C.fur} />
    <Ellipse cx={134} cy={222} rx={40} ry={24} fill={C.belly} />
    <Circle cx={178} cy={214} r={33} fill={C.fur} />
    <Line d="M136 244H190" color={C.furDark} width={20} />
    <Klotz transform="translate(98 176) scale(0.44)" asleep />
    <Arm d="M58 238Q76 246 98 240" />
    <G transform="translate(-40 84) scale(0.88) rotate(-8 120 100)"><Head mood="sleep" /></G>
    <Line d="M152 78h15l-15 18h15M184 36h20l-20 25h20" />
  </G>
);

const Hopping = ({ closed }: { closed: boolean }) => (
  <G>
    <Shadow cx={118} cy={257} rx={56} />
    <G transform="translate(4 -26) rotate(10 120 150)">
      <Path d="M84 236C44 244 14 226 6 192C3 178 19 172 25 185C36 210 60 212 92 204Z" fill={C.furDark} />
      <Line d="M92 232Q74 252 44 246" color={C.furDark} width={21} />
      <Body />
      <Line d="M150 232Q176 226 184 246l18 1" color={C.furDark} width={21} />
      <Arm d="M94 158Q66 166 72 190" />
      <Arm d="M146 158Q172 180 192 158" />
      <Head mood="run" closed={closed} />
    </G>
    <Line d="M22 66h22M8 92h28M20 118h16" color={C.highlight} width={6} />
  </G>
);

const Sitting = () => (
  <G>
    <Tail />
    <Body />
    <Line d="M76 236Q92 256 142 246M164 236Q148 256 98 246" color={C.furDark} width={21} />
    <Arm d="M93 158Q56 182 62 216" />
    <Arm d="M147 158Q184 182 178 216" />
    <Head mood="calm" />
  </G>
);

type Standing = Exclude<Mood, 'sleep' | 'run' | 'calm'>;
const HANGING = 'M92 160Q66 172 70 196';
const ARMS: Record<Standing, [string, string]> = {
  ready: [HANGING, 'M148 158Q196 160 202 120'],
  strain: ['M94 158Q34 122 84 50', 'M146 158Q206 122 156 50'],
  cheer: ['M93 158Q50 146 42 104', 'M147 158Q190 146 198 104'],
  ask: [HANGING, 'M148 160Q190 180 142 145'],
  think: [HANGING, 'M148 160Q190 180 138 148'],
};
const HEAD_AT: Record<Standing, string> = {
  ready: 'rotate(0)', cheer: 'rotate(0)', strain: 'translate(0 14)', ask: 'rotate(-7 120 140)', think: 'rotate(5 120 140)',
};

function Extras({ mood }: { mood: Standing }) {
  if (mood === 'strain') return <Path d="M212 96q-15 23 0 28q15 -5 0 -28M28 100q-11 17 0 21q11 -4 0 -21" fill={C.highlight} />;
  if (mood === 'cheer') return <Line d="M26 62l10 10M10 90l13 4M214 62l-10 10M230 90l-13 4" color={C.highlight} width={6} />;
  if (mood === 'think') return <G fill={C.ink}><Circle cx={190} cy={58} r={5} /><Circle cx={204} cy={41} r={7} /><Circle cx={223} cy={21} r={10} /></G>;
  if (mood === 'ask') {
    return (
      <G>
        <Line d="M204 40q2 -16 17 -14q15 3 9 17q-4 7 -11 9v8" width={7} />
        <Circle cx={219} cy={74} r={4.5} fill={C.ink} />
      </G>
    );
  }
  return null;
}

function Upright({ mood, closed }: { mood: Standing; closed: boolean }) {
  const [left, right] = ARMS[mood];
  // Die Pfote am Kinn und die Arme an der Hantel liegen vor dem Kopf, sonst liegt der Kopf vorn.
  const atChin = mood === 'ask' || mood === 'think';
  const lifting = mood === 'strain';
  return (
    <G>
      {mood === 'cheer' && <Shadow cx={120} cy={258} rx={52} />}
      <G transform={mood === 'cheer' ? 'translate(0 -16)' : 'translate(0 0)'}>
        <Tail />
        <Ellipse cx={84} cy={250} rx={31} ry={11} fill={C.furDark} />
        <Ellipse cx={156} cy={250} rx={31} ry={11} fill={C.furDark} />
        <Body klotz={!lifting} />
        {!lifting && <Arm d={left} />}
        {!lifting && !atChin && <Arm d={right} />}
        <G transform={HEAD_AT[mood]}><Head mood={mood} closed={closed} /></G>
        {lifting && <Klotz transform="translate(66 -8) scale(0.54)" />}
        {lifting && <Arm d={left} />}
        {(lifting || atChin) && <Arm d={right} />}
      </G>
      <Extras mood={mood} />
    </G>
  );
}

function Figure({ mood, closed }: { mood: Mood; closed: boolean }) {
  if (mood === 'sleep') return <Lying />;
  if (mood === 'run') return <Hopping closed={closed} />;
  if (mood === 'calm') return <Sitting />;
  return <Upright mood={mood} closed={closed} />;
}

/** Taro, das Känguru. Reine Zierde, deshalb für Screenreader unsichtbar. */
export function Taro({ mood, height }: { mood: Mood; height: number }) {
  const outfit = useAppStore((st) => st.journey.outfit);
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
      <Animated.View style={[{ width: (height * 240) / 288, height, transformOrigin: 'bottom' }, style]}>
        <Svg width="100%" height="100%" viewBox="0 -24 240 288"><Wearing.Provider value={outfit}><Figure mood={mood} closed={closed && !calm} /></Wearing.Provider></Svg>
      </Animated.View>
    </View>
  );
}

/** Nur Taros Kopf, ohne Bewegung. Für kleine Flächen wie Antworttasten. `outfit` zeigt ihn zum Anprobieren. */
export const TaroHead = ({ mood, height, outfit }: { mood: Mood; height: number; outfit?: OutfitId | null }) => (
  <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
    <Svg width={(height * 176) / 164} height={height} viewBox={outfit !== undefined ? '10 -22 220 224' : '32 -12 176 164'}><Wearing.Provider value={outfit ?? null}><Head mood={mood} /></Wearing.Provider></Svg>
  </View>
);

/** Kleiner Kängurukopf für einen Wochentag, mit Haken, wenn trainiert wurde. */
export const DayTaro = ({ size, trained }: { size: number; trained: boolean }) => {
  const color = trained ? C.accent : C.ghost;
  return (
    <Svg width={size} height={size} viewBox="38 -12 164 164">
      <Ears tilt={EARS.ready} fill={color} />
      <Path d={HEAD} fill={color} />
      {trained && <Line d="M97 92l17 17l30 -33" color={C.onAccent} width={13} />}
    </Svg>
  );
};
