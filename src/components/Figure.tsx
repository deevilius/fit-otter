import { useIsFocused } from 'expo-router';
import { memo, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { along, direction, FLOOR, jointsOf, placed, poseAt, shape, type Block, type FigureMove, type Grip, type Joints, type Lever, type Point, type Shape } from '../lib/figure';
import { C } from '../lib/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Farben der zugewandten und der abgewandten Körperseite. */
const NEAR = { skin: C.pouch, shirt: C.cheer, trousers: C.highlight, stripe: C.cheer, shoe: C.problem };
const FAR = { skin: C.ghost, shirt: C.cheer, trousers: C.ink, stripe: C.ink, shoe: C.furDark };
type Look = typeof NEAR;
/** Zarte Kante, damit sich gleichfarbige Teile voneinander abheben. */
const EDGE = C.track;

// Jede Form hängt von (0, 0) nach unten, rechts ist vorn. Die Längen passen zu `BONE`.
const THIGH = shape('M-10 -2C-13 10 -9 30 -7.5 41C-7.5 50 7 50 7.5 41C9.5 28 11.5 12 10 -2C9 -11 -9 -11 -10 -2Z');
const THIGH_SEAM = shape('M0 2C0.5 14 0 28 0 39');
const SHANK = shape('M-7.4 0C-7.4 -9 7.4 -9 7.4 0C7.4 12 5.6 26 5 35L-5.2 35C-6.5 27 -11 13 -7.4 0Z');
const SHANK_SEAM = shape('M0 3C0 14 -0.4 24 -0.4 34');
const ANKLE = shape('M-3.6 32L3.4 32L3.8 43L-4 43Z');
const UPPER_ARM = shape('M-5.6 0C-5.8 10 -4.8 18 -4.3 27C-4.2 32 4.2 32 4.4 27C5.4 18 6 9 5.6 0C5 -6 -5 -6 -5.6 0Z');
const SLEEVE = shape('M-7.6 0C-8.2 6 -7.6 12 -7 16C-3 17.6 3 17.6 7 16C7.8 11 8.2 5 7.6 0C6.5 -8.5 -6.5 -8.5 -7.6 0Z');
const SLEEVE_HEM = shape('M-7.2 13.4C-3 15 3 15 7.3 13.4');
const FOREARM = shape('M-4.4 0C-4.4 -5 4.4 -5 4.4 0C5.8 8 3.8 18 3 27L-2.9 27C-3.8 18 -5.6 8 -4.4 0Z');
const NECK = shape('M-4.8 8C-5 14 -6 20 -8 25L6 25C4.4 20 4.2 15 4.6 9Z');
const TORSO = shape('M-3 -11C-11 -9 -14.5 0 -13.5 12C-12.5 24 -8.5 32 -10.5 49C-5 52 6 52 10 49C10 40 11.5 33 12.5 21C13.5 9 10 -7 4 -11C2 -9 -1 -9 -3 -11Z');
const TORSO_SHADE = shape('M-3 -11C-11 -9 -14.5 0 -13.5 12C-12.5 24 -8.5 32 -10.5 49L-5 50.4C-4 34 -8 22 -8.5 10C-8.8 2 -6 -6 -3 -11Z');
const COLLAR = shape('M-3.4 -11C-1 -8 2.4 -8 4.4 -11');
const PELVIS = shape('M-10 42C-13.5 50 -13.5 58 -8 61C-2 64 7 62 9.6 55L10 42Z');
const FACE = shape('M-9 -4C-10 -15 9 -16 11 -5C11.4 -3 10.8 -1.6 11.4 -0.4L14.4 3.6C14.6 5.2 12.2 5.2 11.6 5.8C12.4 6.8 11.8 7.6 11.8 8.4C11.8 12.6 7 14.6 2 13.4C-5 12 -9 4 -9 -4Z');
const HAIR = shape('M11 -6.6C10.6 -17 -5 -19.6 -11.6 -11C-15 -5 -13.4 5 -8.6 9C-7 7 -6.4 5 -6 3L-3.4 -3C-2.6 -5.4 -1 -5.6 0 -7.6C4 -6 7.6 -8 11 -6.6Z');
const EAR = shape('M-5.4 0C-5.6 -4 0 -4.4 0 -0.4C0 2.6 -2 5 -3.6 4.4C-5 4 -5.2 2 -5.4 0Z');
const EAR_FOLD = shape('M-3.8 0.4C-3.6 -1.8 -1.6 -1.6 -1.8 0.4');
const BROW = shape('M5.4 -4.6C7 -5.8 8.6 -5.8 9.8 -5');
const MOUTH = shape('M7.6 8.2C8.8 9.4 10.4 9.2 11.4 8.4');
// Punkte: sehr kurze Striche mit runden Enden.
const EYE = shape('M7.4 -1.1L7.4 -0.9');
const SHINE = shape('M7.9 -1.6L7.9 -1.5');
const CHEEK = shape('M5 5L5 5.1');
// Beim Schuh hängt die Sohle unten, die Zehen zeigen nach rechts.
const SHOE = shape('M-6.4 4C-7.4 -1 -6 -5.4 -4.4 -6.4L3.8 -6.4C5 -3.4 7.6 -2 10.4 -1.2C14.4 -0.4 17.2 1.4 17.2 4.6L-6.4 4.6Z');
const SOLE = shape('M-7 3.8L17.6 3.8C18.2 6 17.4 7.2 15.6 7.2L-5.4 7.2C-7.2 7.2 -7.4 5.6 -7 3.8Z');
const LACES = shape('M4 -2.2L6.4 -4.2M6.6 -0.8L8.8 -2.8');
const HANDS: Record<Grip['kind'], { hand: Shape; lines: Shape }> = {
  open: {
    hand: shape('M-3 -1.5L3 -1.5C5.4 1.4 7.4 4 6.8 6.4C6 8 4.2 6.4 3.6 5.2L2.8 11.4C2 14.2 -2 14.2 -2.6 11.4L-3.6 4Z'),
    lines: shape('M0.6 7L0.4 12.4'),
  },
  fist: {
    hand: shape('M-3 -1.5L3 -1.5C5.8 0 6.6 3 6.2 6C5.8 9.6 -4.6 9.8 -5 6C-5.4 3 -4.6 1 -3 -1.5Z'),
    lines: shape('M-2.4 4.4L-2.4 8.4M0.4 4.4L0.4 8.6M3.2 4.2L3.2 8.2'),
  },
  flat: {
    hand: shape('M-4.8 -2C-5 3 -4.8 8 -4.8 11.6C-4.6 14 -2 14 -1.8 11.6L-1 5.6C1.4 7.4 3.4 7 2.8 5C2.2 3.4 2.8 0 2.4 -2.4C1.6 -5.4 -4.2 -5.4 -4.8 -2Z'),
    lines: shape('M-3.4 5.6L-3.4 11'),
  },
};

// Dieselben Teile von vorn.
const FRONT = {
  torso: shape('M-7 -9C-13 -8 -19 -6 -20 1C-18 12 -13 22 -14 49C-6 52 6 52 14 49C13 22 18 12 20 1C19 -6 13 -8 7 -9C4 -5 -4 -5 -7 -9Z'),
  shade: shape('M-20 1C-18 12 -13 22 -14 49L-9 50.4C-9 26 -13 12 -15 -6C-18 -5 -19.6 -2 -20 1Z'),
  collar: shape('M-7 -9C-4 -4 4 -4 7 -9'),
  pelvis: shape('M-14 42C-16.5 50 -17.5 56 -16.5 62L16.5 62C17.5 56 16.5 50 14 42Z'),
  neck: shape('M-4.8 8L-6 21C-3 24 3 24 6 21L4.8 8Z'),
  face: shape('M-10.6 -4C-11 -16 11 -16 10.6 -4C10.6 6 6 13.6 0 13.6C-6 13.6 -10.6 6 -10.6 -4Z'),
  hair: shape('M-11.8 1C-15.4 -20 15.4 -20 11.8 1C11 -3 9.4 -6.6 6 -8C1 -5.6 -5 -5.6 -8.4 -7.4C-10.4 -5 -11.2 -2.4 -11.8 1Z'),
  ears: shape('M-10.4 -2C-14 -3.6 -14 4.4 -10 3.6ZM10.4 -2C14 -3.6 14 4.4 10 3.6Z'),
  brows: shape('M-6.6 -4.2C-5.4 -5.2 -3.8 -5.2 -2.8 -4.4M6.6 -4.2C5.4 -5.2 3.8 -5.2 2.8 -4.4'),
  eyes: shape('M-4.6 -0.6L-4.6 -0.4M4.6 -0.6L4.6 -0.4'),
  shine: shape('M-4.1 -1.1L-4.1 -1M5.1 -1.1L5.1 -1'),
  cheeks: shape('M-6.6 4.6L-6.6 4.7M6.6 4.6L6.6 4.7'),
  mouth: shape('M-3 7.2C-1.4 9 1.4 9 3 7.2'),
  // Hängt am Sprunggelenk nach unten.
  shoe: shape('M-4.6 -5.4C-6.6 -1 -7.8 2 -7 5L7 5C7.8 2 6.6 -1 4.6 -5.4Z'),
  sole: shape('M-7.4 4L7.4 4C7.8 6.4 7.2 7.2 6 7.2L-6 7.2C-7.2 7.2 -7.8 6.4 -7.4 4Z'),
};

type J = SharedValue<Joints>;
type Part = keyof Joints;

/** Eine Form am Gelenk `from`, die Richtung `to` zeigt. Mit `end` sitzt sie am Gelenk `to`. */
function Piece({ joints, form, from, to, end = false, turn = 0, fixed, shift = 0, color, line, width = 1, opacity = 1 }: {
  joints: J; form: Shape; from: Part; to: Part; end?: boolean;
  /** Zusätzliche Drehung in Grad. */
  turn?: number;
  /** Feste Richtung im Bild statt der des Knochens, etwa für eine Hand an der Wand. */
  fixed?: number;
  /** Versatz der abgewandten Seite. */
  shift?: number;
  color?: string; line?: string; width?: number; opacity?: number;
}) {
  const animatedProps = useAnimatedProps(() => {
    const j = joints.get();
    const down = fixed === undefined ? direction(j[from], j[to], turn) : along({ x: 0, y: 0 }, fixed, 1);
    const at = end ? j[to] : j[from];
    return { d: placed(form, { x: at.x + shift, y: at.y - shift * 0.3 }, down) };
  });
  return <AnimatedPath animatedProps={animatedProps} fill={color ?? 'none'} stroke={line} strokeWidth={line ? width : 0} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} />;
}

/** Ring um das Gelenk, auf das man achten soll. */
function Ring({ at }: { at: SharedValue<Point> }) {
  const animatedProps = useAnimatedProps(() => ({ cx: at.get().x, cy: at.get().y }));
  return <AnimatedCircle animatedProps={animatedProps} r={11} fill="none" stroke={C.tongue} strokeWidth={2.5} />;
}

/** Welche Gelenke zur zugewandten und zur abgewandten Seite gehören. */
const LEG = { near: { hip: 'hip', knee: 'knee', foot: 'foot', toe: 'toe' }, far: { hip: 'farHip', knee: 'farKnee', foot: 'farFoot', toe: 'farToe' } } as const;
const ARM = { near: { shoulder: 'shoulder', elbow: 'elbow', hand: 'hand' }, far: { shoulder: 'farShoulder', elbow: 'farElbow', hand: 'farHand' } } as const;

const Leg = ({ joints, side, look, shift = 0, front }: { joints: J; side: 'near' | 'far'; look: Look; shift?: number; front?: boolean }) => (
  <>
    <Piece joints={joints} form={ANKLE} from={LEG[side].knee} to={LEG[side].foot} shift={shift} color={look.skin} />
    <Piece joints={joints} form={front ? FRONT.sole : SOLE} from={LEG[side].foot} to={LEG[side].toe} turn={front ? 0 : 90} shift={shift} color={C.belly} line={EDGE} />
    <Piece joints={joints} form={front ? FRONT.shoe : SHOE} from={LEG[side].foot} to={LEG[side].toe} turn={front ? 0 : 90} shift={shift} color={look.shoe} />
    {!front && <Piece joints={joints} form={LACES} from={LEG[side].foot} to={LEG[side].toe} turn={90} shift={shift} line={C.belly} width={1.3} />}
    <Piece joints={joints} form={SHANK} from={LEG[side].knee} to={LEG[side].foot} shift={shift} color={look.trousers} />
    <Piece joints={joints} form={THIGH} from={LEG[side].hip} to={LEG[side].knee} shift={shift} color={look.trousers} />
    <Piece joints={joints} form={SHANK_SEAM} from={LEG[side].knee} to={LEG[side].foot} shift={shift} line={look.stripe} width={1.8} />
    <Piece joints={joints} form={THIGH_SEAM} from={LEG[side].hip} to={LEG[side].knee} shift={shift} line={look.stripe} width={1.8} />
  </>
);

function Arm({ joints, side, look, grip, shift = 0 }: { joints: J; side: 'near' | 'far'; look: Look; grip: Grip; shift?: number }) {
  const { hand, lines } = HANDS[grip.kind];
  const fixed = grip.kind === 'flat' ? grip.fingers : undefined;
  return (
    <>
      <Piece joints={joints} form={hand} from={ARM[side].elbow} to={ARM[side].hand} end fixed={fixed} shift={shift} color={look.skin} />
      <Piece joints={joints} form={lines} from={ARM[side].elbow} to={ARM[side].hand} end fixed={fixed} shift={shift} line={C.furDark} width={0.8} />
      <Piece joints={joints} form={UPPER_ARM} from={ARM[side].shoulder} to={ARM[side].elbow} shift={shift} color={look.skin} />
      <Piece joints={joints} form={FOREARM} from={ARM[side].elbow} to={ARM[side].hand} shift={shift} color={look.skin} />
      <Piece joints={joints} form={SLEEVE} from={ARM[side].shoulder} to={ARM[side].elbow} shift={shift} color={look.shirt} line={EDGE} />
      <Piece joints={joints} form={SLEEVE_HEM} from={ARM[side].shoulder} to={ARM[side].elbow} shift={shift} line={C.surface} width={1.4} />
    </>
  );
}

const Torso = ({ joints }: { joints: J }) => (
  <>
    <Piece joints={joints} form={PELVIS} from="shoulder" to="hip" color={NEAR.trousers} />
    <Piece joints={joints} form={TORSO} from="shoulder" to="hip" color={NEAR.shirt} />
    <Piece joints={joints} form={TORSO_SHADE} from="shoulder" to="hip" color={EDGE} />
    <Piece joints={joints} form={COLLAR} from="shoulder" to="hip" line={C.surface} width={1.8} />
  </>
);

const Head = ({ joints }: { joints: J }) => (
  <>
    <Piece joints={joints} form={FACE} from="head" to="shoulder" color={NEAR.skin} />
    <Piece joints={joints} form={CHEEK} from="head" to="shoulder" line={C.tongue} width={5.2} opacity={0.45} />
    <Piece joints={joints} form={HAIR} from="head" to="shoulder" color={C.furDark} />
    <Piece joints={joints} form={EAR} from="head" to="shoulder" color={NEAR.skin} line={C.ghost} width={0.8} />
    <Piece joints={joints} form={EAR_FOLD} from="head" to="shoulder" line={C.fur} width={0.8} />
    <Piece joints={joints} form={BROW} from="head" to="shoulder" line={C.furDark} width={1.5} />
    <Piece joints={joints} form={MOUTH} from="head" to="shoulder" line={C.furDark} width={1.2} />
    <Piece joints={joints} form={EYE} from="head" to="shoulder" line={C.ink} width={3.4} />
    <Piece joints={joints} form={SHINE} from="head" to="shoulder" line={C.surface} width={1.1} />
  </>
);

/** Rumpf und Kopf von vorn. */
const FrontBody = ({ joints }: { joints: J }) => (
  <>
    <Piece joints={joints} form={FRONT.pelvis} from="chest" to="pelvis" color={NEAR.trousers} />
    <Piece joints={joints} form={FRONT.neck} from="head" to="chest" color={FAR.skin} />
    <Piece joints={joints} form={FRONT.torso} from="chest" to="pelvis" color={NEAR.shirt} />
    <Piece joints={joints} form={FRONT.shade} from="chest" to="pelvis" color={EDGE} />
    <Piece joints={joints} form={FRONT.collar} from="chest" to="pelvis" line={C.surface} width={1.8} />
    <Piece joints={joints} form={FRONT.ears} from="head" to="chest" color={NEAR.skin} line={C.ghost} width={0.8} />
    <Piece joints={joints} form={FRONT.face} from="head" to="chest" color={NEAR.skin} />
    <Piece joints={joints} form={FRONT.cheeks} from="head" to="chest" line={C.tongue} width={5.2} opacity={0.45} />
    <Piece joints={joints} form={FRONT.hair} from="head" to="chest" color={C.furDark} />
    <Piece joints={joints} form={FRONT.brows} from="head" to="chest" line={C.furDark} width={1.5} />
    <Piece joints={joints} form={FRONT.mouth} from="head" to="chest" line={C.furDark} width={1.2} />
    <Piece joints={joints} form={FRONT.eyes} from="head" to="chest" line={C.ink} width={3.4} />
    <Piece joints={joints} form={FRONT.shine} from="head" to="chest" line={C.surface} width={1.1} />
  </>
);

/** Von vorn: ein Seil von jeder Hand zu ihrer Rolle. */
function Ropes({ joints, from }: { joints: J; from: Point }) {
  const rope = useAnimatedProps(() => {
    const { hand, farHand, pelvis } = joints.get();
    return { d: `M${from.x} ${from.y}L${hand.x.toFixed(2)} ${hand.y.toFixed(2)}M${2 * pelvis.x - from.x} ${from.y}L${farHand.x.toFixed(2)} ${farHand.y.toFixed(2)}` };
  });
  return <AnimatedPath animatedProps={rope} stroke={C.ink} strokeWidth={1.8} />;
}

/** Langhantel von der Seite: Man sieht auf die Scheibe. */
function Barbell({ joints, radius }: { joints: J; radius: number }) {
  const center = useAnimatedProps(() => {
    const { elbow, hand } = joints.get();
    const forward = direction(elbow, hand, 0);
    return { cx: hand.x + forward.x * 5, cy: hand.y + forward.y * 5 };
  });
  return (
    <>
      <AnimatedCircle animatedProps={center} r={radius} fill={C.ink} stroke={C.surface} strokeWidth={1} />
      <AnimatedCircle animatedProps={center} r={radius - 5} fill="none" stroke={C.outline} strokeWidth={1.5} />
      <AnimatedCircle animatedProps={center} r={3.5} fill={C.outline} />
    </>
  );
}

function Prop({ turn, ...block }: Block) {
  if (!turn) return <Still {...block} />;
  return <G transform={`rotate(${turn} ${block.x + block.width / 2} ${block.y + block.height / 2})`}><Still {...block} /></G>;
}

function Still({ look, x, y, width, height }: Block) {
  if (look === 'metal') return <Rect x={x} y={y} width={width} height={height} rx={2.5} fill={C.outline} />;
  if (look === 'pad') {
    return (
      <G>
        <Rect x={x} y={y} width={width} height={height} rx={5} fill={C.ink} />
        <Path d={`M${x + 6} ${y + 3}H${x + width - 6}`} stroke={C.outline} strokeWidth={1.5} strokeLinecap="round" />
      </G>
    );
  }
  // Mauerwerk mit versetzten Fugen und einer Fußleiste.
  const rows = Array.from({ length: Math.floor((height - 14) / 14) }, (_, i) => y + 14 * (i + 1));
  const joints = rows.map((top, i) => `M${x} ${top}h${width}M${x + (i % 2 ? 9 : 20)} ${top - 14}v14`).join('');
  return (
    <G>
      <Rect x={x} y={y} width={width} height={height} rx={2} fill={C.well} />
      <Path d={joints} stroke={C.ghost} strokeWidth={1.2} />
      <Path d={`M${x} ${y}V${y + height}`} stroke={C.ghost} strokeWidth={2.5} strokeLinecap="round" />
      <Rect x={x - 2} y={y + height - 10} width={width + 2} height={10} rx={1.5} fill={C.ghost} />
    </G>
  );
}

/** Rückenpolster mit Griffen, das sich mit dem Oberkörper neigt. */
function BackPad({ joints }: { joints: J }) {
  const points = useDerivedValue(() => {
    const { hip, shoulder, hand } = joints.get();
    const up = direction(hip, shoulder, 0);
    const out = direction(hip, shoulder, -90);
    const at = (height: number) => `${(hip.x + up.x * height + out.x * 20).toFixed(2)} ${(hip.y + up.y * height + out.y * 20).toFixed(2)}`;
    return { pad: `M${at(4)}L${at(50)}`, frame: `M${hip.x} ${hip.y + 10}L${at(0)}L${at(66)}L${hand.x.toFixed(2)} ${hand.y.toFixed(2)}` };
  });
  const frame = useAnimatedProps(() => ({ d: points.get().frame }));
  const pad = useAnimatedProps(() => ({ d: points.get().pad }));
  return (
    <>
      <AnimatedPath animatedProps={frame} fill="none" stroke={C.outline} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <AnimatedPath animatedProps={pad} stroke={C.ink} strokeWidth={10} strokeLinecap="round" />
    </>
  );
}

/** Bewegt sich mit Hand oder Fuß. */
function Machine({ joints, lever }: { joints: J; lever: Exclude<Lever, { end: 'back' }> }) {
  const arm = useAnimatedProps(() => {
    const { hand, foot, knee, toe } = joints.get();
    if (lever.end === 'plate') {
      const down = direction(foot, toe, 90);
      const up = direction(foot, toe, 0);
      const x = foot.x + down.x * 10;
      const y = foot.y + down.y * 10;
      return { d: `M${(x + up.x * 4).toFixed(2)} ${(y + up.y * 4).toFixed(2)}L${(x + 14).toFixed(2)} ${lever.rail}` };
    }
    const to = lever.end === 'grip' ? hand : foot;
    const back = lever.end === 'grip' ? { x: 0, y: 0 } : direction(foot, knee, 0);
    return { d: `M${lever.pivot.x} ${lever.pivot.y}L${(to.x + back.x * 6).toFixed(2)} ${(to.y + back.y * 6).toFixed(2)}` };
  });
  return (
    <>
      <AnimatedPath animatedProps={arm} stroke={C.outline} strokeWidth={5} strokeLinecap="round" />
      {lever.end === 'plate' ? <Plate joints={joints} /> : <Circle cx={lever.pivot.x} cy={lever.pivot.y} r={5} fill={C.rule} stroke={C.outline} strokeWidth={2} />}
    </>
  );
}

function Plate({ joints }: { joints: J }) {
  const plate = useAnimatedProps(() => {
    const { foot, toe } = joints.get();
    const down = direction(foot, toe, 90);
    const up = direction(foot, toe, 0);
    const point = (along: number) => `${(foot.x + down.x * 10 + up.x * along).toFixed(2)} ${(foot.y + down.y * 10 + up.y * along).toFixed(2)}`;
    return { d: `M${point(-16)}L${point(26)}` };
  });
  return <AnimatedPath animatedProps={plate} stroke={C.ink} strokeWidth={6} strokeLinecap="round" />;
}

/** Polsterrolle knapp über dem Sprunggelenk, vor dem Schienbein oder hinter der Wade. */
function Roller({ joints, side }: { joints: J; side: 'shin' | 'calf' }) {
  const animatedProps = useAnimatedProps(() => {
    const { knee, foot } = joints.get();
    const up = direction(foot, knee, 0);
    const out = direction(foot, knee, side === 'shin' ? 90 : -90);
    return { cx: foot.x + up.x * 7 + out.x * 11, cy: foot.y + up.y * 7 + out.y * 11 };
  });
  return <AnimatedCircle animatedProps={animatedProps} r={7} fill={C.ink} stroke={C.outline} strokeWidth={2} />;
}

const PLATES = Array.from({ length: 7 }, (_, i) => 143 + i * 7.4);
/** So viele Platten hängen am Seil. */
const LIFTED = 3;

/** Seilzug: Je weiter die Hand das Seil auszieht, desto höher steigt das Gewicht. */
function Cable({ joints, from, start }: { joints: J; from: Point; start: Point }) {
  const { x, y } = from;
  const rope = useAnimatedProps(() => {
    const { elbow, hand } = joints.get();
    const forward = direction(elbow, hand, 0);
    return { d: `M${x} ${y - 5}L${(hand.x + forward.x * 6).toFixed(2)} ${(hand.y + forward.y * 6).toFixed(2)}` };
  });
  const lift = useDerivedValue(() => {
    const { hand } = joints.get();
    return Math.max(0, Math.hypot(hand.x - x, hand.y - y) - Math.hypot(start.x - x, start.y - y));
  });
  const plates = useAnimatedProps(() => ({
    d: PLATES.slice(0, LIFTED).map((top) => `M208 ${(top + 3 - lift.get()).toFixed(2)}H226`).join('') + `M217 46V${(PLATES[0] - lift.get()).toFixed(2)}`,
  }));
  return (
    <>
      <Path d="M205 40V199M229 40V199M203 40H231" stroke={C.outline} strokeWidth={4} strokeLinecap="round" />
      <Path d={PLATES.slice(LIFTED).map((top) => `M208 ${top + 3}H226`).join('')} stroke={C.muted} strokeWidth={6} />
      <AnimatedPath animatedProps={plates} stroke={C.ink} strokeWidth={6} />
      <Circle cx={x} cy={y} r={6} fill={C.rule} stroke={C.outline} strokeWidth={2} />
      <Circle cx={x} cy={y} r={1.6} fill={C.outline} />
      <AnimatedPath animatedProps={rope} stroke={C.ink} strokeWidth={1.8} />
    </>
  );
}

const BELL = shape('M-6 -15L6 -15L6 -7L-6 -7ZM-6 7L6 7L6 15L-6 15Z');
const BELL_GRIP = shape('M0 -8L0 8');

/** Kurzhantel in der Hand. Die Mitte des Griffs liegt etwas vor dem Handgelenk. */
function Dumbbell({ joints, angle, side = 'near' }: { joints: J; angle: number | 'end' | 'across'; side?: 'near' | 'far' }) {
  const arm = ARM[side];
  const down = useDerivedValue(() => {
    const { [arm.elbow]: elbow, [arm.hand]: hand } = joints.get();
    return typeof angle === 'number' ? along({ x: 0, y: 0 }, angle, 1) : direction(elbow, hand, 90);
  });
  const center = useDerivedValue(() => {
    const { [arm.elbow]: elbow, [arm.hand]: hand } = joints.get();
    const forward = direction(elbow, hand, 0);
    return { x: hand.x + forward.x * 5, y: hand.y + forward.y * 5 };
  });
  const plates = useAnimatedProps(() => ({ d: placed(BELL, center.get(), down.get()) }));
  const handle = useAnimatedProps(() => ({ d: placed(BELL_GRIP, center.get(), down.get()) }));
  const disc = useAnimatedProps(() => ({ cx: center.get().x, cy: center.get().y }));
  if (angle === 'end') {
    return (
      <>
        <AnimatedCircle animatedProps={disc} r={9} fill={C.ink} stroke={C.surface} strokeWidth={1} />
        <AnimatedCircle animatedProps={disc} r={3} fill={C.outline} />
      </>
    );
  }
  return (
    <>
      <AnimatedPath animatedProps={handle} stroke={C.outline} strokeWidth={4} />
      <AnimatedPath animatedProps={plates} fill={C.ink} stroke={C.surface} strokeWidth={1.4} strokeLinejoin="round" />
    </>
  );
}

/** Griff quer in der Faust, von der Seite ein kurzes Stück Stange. */
const HANDLE = shape('M0 -1L0 10');

/**
 * Eine Menschfigur, die eine Übung in Schleife vormacht. Ohne Animationen im System steht sie in der
 * Endstellung.
 */
export const Figure = memo(function Figure({ move, label, height }: { move: FigureMove; label: string; height: number }) {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const progress = useSharedValue(reduced ? 1 : 0);
  const { poses, tempo, grip, farGrip = grip, front } = move;

  useEffect(() => {
    if (reduced || !focused) return;
    const [there, hold, back, rest] = tempo;
    const easing = Easing.inOut(Easing.quad);
    progress.set(withRepeat(withSequence(
      withDelay(rest, withTiming(1, { duration: there, easing })), withDelay(hold, withTiming(0, { duration: back, easing })),
    ), -1));
    return () => {
      cancelAnimation(progress);
      progress.set(0);
    };
  }, [reduced, focused, tempo, progress]);

  const joints = useDerivedValue(() => jointsOf(poseAt(poses, progress.get()), front));
  const focus = useDerivedValue(() => joints.get()[move.focus]);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ height, aspectRatio: 240 / 200 }}>
      <Svg width="100%" height="100%" viewBox={`0 ${12 - (move.headroom ?? 0)} 240 ${200 + (move.headroom ?? 0)}`}>
        <Path d={`M10 ${FLOOR + 3}H230`} stroke={C.track} strokeWidth={6} strokeLinecap="round" />
        {move.blocks.map((b) => <Prop key={`${b.x}-${b.y}`} {...b} />)}
        {move.cable && !front && <Cable joints={joints} from={move.cable} start={poses[0].hand} />}
        {move.lever && (move.lever.end === 'back' ? <BackPad joints={joints} /> : <Machine joints={joints} lever={move.lever} />)}
        {front ? (
          <>
            <Leg joints={joints} side="far" look={NEAR} front />
            <Leg joints={joints} side="near" look={NEAR} front />
            <FrontBody joints={joints} />
            {move.dumbbell !== undefined && <Dumbbell joints={joints} angle={move.dumbbell} side="far" />}
            {move.cable && <Ropes joints={joints} from={move.cable} />}
            <Arm joints={joints} side="far" look={NEAR} grip={farGrip} />
          </>
        ) : (
          <>
            <Arm joints={joints} side="far" look={FAR} grip={farGrip} shift={4} />
            <Leg joints={joints} side="far" look={FAR} shift={5} />
            <Piece joints={joints} form={NECK} from="head" to="shoulder" color={FAR.skin} />
            <Torso joints={joints} />
            <Head joints={joints} />
            <Leg joints={joints} side="near" look={NEAR} />
          </>
        )}
        {move.barbell !== undefined && <Barbell joints={joints} radius={move.barbell} />}
        {move.dumbbell !== undefined && <Dumbbell joints={joints} angle={move.dumbbell} />}
        {(move.lever?.end === 'shin' || move.lever?.end === 'calf') && <Roller joints={joints} side={move.lever.end} />}
        {((move.cable && !front) || move.lever?.end === 'grip' || move.lever?.end === 'back') && <Piece joints={joints} form={HANDLE} from="elbow" to="hand" end turn={90} line={C.ink} width={4} />}
        <Arm joints={joints} side="near" look={NEAR} grip={grip} />
        <Ring at={focus} />
      </Svg>
    </View>
  );
});

/** Standbild in der Endstellung für Listen: weniger Teile und nichts Bewegliches, damit auch viele davon sofort da sind. */
export function StillFigure({ move, height }: { move: FigureMove; height: number }) {
  const { front, barbell } = move;
  const j = jointsOf(poseAt(move.poses, 1), front);
  const part = (form: Shape, from: Part, to: Part, color: string, turn = 0, end = false, fixed?: number) => (
    <Path d={placed(form, end ? j[to] : j[from], fixed === undefined ? direction(j[from], j[to], turn) : along({ x: 0, y: 0 }, fixed, 1))} fill={color} />
  );
  const leg = (side: 'near' | 'far', look: Look) => {
    const { hip, knee, foot, toe } = LEG[side];
    return (
      <>
        {part(ANKLE, knee, foot, look.skin)}
        {part(front ? FRONT.shoe : SHOE, foot, toe, look.shoe, front ? 0 : 90)}
        {part(SHANK, knee, foot, look.trousers)}
        {part(THIGH, hip, knee, look.trousers)}
      </>
    );
  };
  const arm = (side: 'near' | 'far', look: Look, grip: Grip) => {
    const { shoulder, elbow, hand } = ARM[side];
    return (
      <>
        {part(HANDS[grip.kind].hand, elbow, hand, look.skin, 0, true, grip.kind === 'flat' ? grip.fingers : undefined)}
        {part(UPPER_ARM, shoulder, elbow, look.skin)}
        {part(FOREARM, elbow, hand, look.skin)}
        {part(SLEEVE, shoulder, elbow, look.shirt)}
      </>
    );
  };
  const line = (from: Point, to: Point, color: string, width: number) => (
    <Path d={`M${from.x} ${from.y}L${to.x} ${to.y}`} stroke={color} strokeWidth={width} strokeLinecap="round" />
  );
  const { grip, farGrip = grip, cable, lever, dumbbell } = move;
  // Ausschnitt eng um die Person, sonst wäre sie in der Liste winzig. Der Boden bleibt unten im Bild.
  const all = Object.values(j);
  const [left, right, top] = [Math.min(...all.map((p) => p.x)) - 24, Math.max(...all.map((p) => p.x)) + 24, Math.min(...all.map((p) => p.y)) - 22];
  const tall = Math.max(FLOOR + 8 - top, (right - left) / 1.2);
  const weight = (side: 'near' | 'far') => {
    const [elbow, hand] = [j[ARM[side].elbow], j[ARM[side].hand]];
    const forward = direction(elbow, hand, 0);
    const held = { x: hand.x + forward.x * 5, y: hand.y + forward.y * 5 };
    if (barbell !== undefined || dumbbell === 'end') return <Circle cx={held.x} cy={held.y} r={barbell ?? 9} fill={C.ink} stroke={C.surface} strokeWidth={1.5} />;
    if (dumbbell === undefined) return null;
    return <Path d={placed(BELL, held, typeof dumbbell === 'number' ? along({ x: 0, y: 0 }, dumbbell, 1) : direction(elbow, hand, 90))} fill={C.ink} stroke={C.surface} strokeWidth={2} />;
  };
  return (
    <Svg width={height * 1.2} height={height} viewBox={`${(left + right) / 2 - tall * 0.6} ${FLOOR + 8 - tall} ${tall * 1.2} ${tall}`}>
      <Path d={`M-60 ${FLOOR + 3}H300`} stroke={C.track} strokeWidth={6} />
      {move.blocks.map((b) => <Prop key={`${b.x}-${b.y}`} {...b} />)}
      {cable && line(cable, j.hand, C.ink, 3)}
      {cable && front && line({ x: 2 * j.pelvis.x - cable.x, y: cable.y }, j.farHand, C.ink, 3)}
      {lever?.end === 'back' && line(j.hip, j.shoulder, C.outline, 34)}
      {(lever?.end === 'grip' || lever?.end === 'shin' || lever?.end === 'calf') && line(lever.pivot, lever.end === 'grip' ? j.hand : j.foot, C.outline, 6)}
      {lever?.end === 'plate' && line(j.foot, j.toe, C.ink, 14)}
      {!front && arm('far', FAR, farGrip)}
      {leg('far', front ? NEAR : FAR)}
      {front && leg('near', NEAR)}
      {part(front ? FRONT.neck : NECK, 'head', 'chest', FAR.skin)}
      {part(front ? FRONT.pelvis : PELVIS, 'chest', 'pelvis', NEAR.trousers)}
      {part(front ? FRONT.torso : TORSO, 'chest', 'pelvis', NEAR.shirt)}
      {part(front ? FRONT.face : FACE, 'head', 'chest', NEAR.skin)}
      {part(front ? FRONT.hair : HAIR, 'head', 'chest', C.furDark)}
      {!front && leg('near', NEAR)}
      {front && weight('far')}
      {front && arm('far', NEAR, farGrip)}
      {weight('near')}
      {arm('near', NEAR, grip)}
    </Svg>
  );
}
