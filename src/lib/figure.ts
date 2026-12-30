// Die Menschfigur, die Übungen vormacht, von der Seite gesehen. Eine Pose nennt nur, wo Hüfte, Hand und Fuß sind und wie der
// Rumpf steht. Ellenbogen und Knie werden berechnet: So bleiben die Gliedmaßen immer gleich lang, und Hände und Füße rutschen nicht.

export interface Point { x: number; y: number }

export interface Pose {
  hip: Point;
  /** Neigung des Rumpfs in Grad: 0 ist aufrecht, 90 zeigt der Kopf nach rechts. */
  torso: number;
  /** Neigung des Kopfs gegenüber dem Rumpf. */
  neck: number;
  hand: Point;
  /** Sprunggelenk. */
  foot: Point;
  /** Neigung des Fußes in Grad: 0 ist flach am Boden, 90 zeigt die Zehen nach oben, -90 nach unten. */
  toe: number;
  /** Die abgewandte Seite. */
  farHand: Point;
  farFoot: Point;
  farToe: number;
}

/** Beide Seiten bewegen sich gleich, wenn die abgewandte nicht genannt ist. */
export type PoseInput = Pick<Pose, 'hip' | 'torso' | 'hand' | 'foot'> & Partial<Pose>;
export const pose = (p: PoseInput): Pose => {
  const toe = p.toe ?? 0;
  return { neck: 0, farHand: p.hand, farFoot: p.foot, farToe: toe, ...p, toe };
};

export interface Joints {
  head: Point; shoulder: Point; belly: Point; hip: Point;
  /** Mitte von Schultern und Becken. Von der Seite gesehen dasselbe wie `shoulder` und `hip`. */
  chest: Point; pelvis: Point; farShoulder: Point; farHip: Point;
  elbow: Point; hand: Point; knee: Point; foot: Point; toe: Point;
  farElbow: Point; farHand: Point; farKnee: Point; farFoot: Point; farToe: Point;
}

/** Der Teil der Figur, auf den es bei der Übung ankommt. */
export type FocusJoint = 'knee' | 'elbow' | 'hip' | 'shoulder' | 'hand' | 'belly';

/** Was um die Figur herum steht: eine Wand, ein Polster oder ein Metallteil. */
export interface Block { look: 'wall' | 'pad' | 'metal'; x: number; y: number; width: number; height: number; /** Drehung um die Mitte in Grad. */ turn?: number }

/** Bewegliches Teil eines Geräts: ein Hebel mit Griff, ein Hebel mit Rolle vor oder hinter dem Unterschenkel, eine Fußplatte
 * oder ein Rückenpolster, das sich mit dem Oberkörper neigt. */
export type Lever = { end: 'grip' | 'shin' | 'calf'; pivot: Point } | { end: 'plate'; /** Höhe der Schiene. */ rail: number } | { end: 'back' };

/** Wie die Hand aussieht: locker, um einen Griff geschlossen oder flach aufgestützt. */
export type Grip = { kind: 'open' } | { kind: 'fist' } | {
  kind: 'flat';
  /** Wohin die Finger zeigen, 0 Grad ist nach oben. */
  fingers: number;
};

export interface FigureMove {
  /** Von der Ausgangsstellung zur Endstellung, zurück geht es denselben Weg. */
  poses: Pose[];
  focus: FocusJoint;
  blocks: Block[];
  grip: Grip;
  /** Abweichende Haltung der abgewandten Hand. */
  farGrip?: Grip;
  /** Von vorn statt von der Seite gesehen. Die Pose nennt nur die rechte Bildhälfte, die linke ist ihr Spiegelbild. Die Ellenbogen
   * zeigen nach außen: mit 1, solange die Hände unten sind, mit -1, wenn sie oben sind. */
  front?: 1 | -1;
  /** Langhantel in beiden Händen, von der Seite gesehen: Radius der Scheibe. */
  barbell?: number;
  /** Kurzhantel in der zugewandten Hand: Winkel des Griffs in Grad, 0 ist senkrecht, `end`, wenn man auf die Scheibe sieht, oder `across` quer zum Unterarm. */
  dumbbell?: number | 'end' | 'across';
  lever?: Lever;
  /** Rolle, von der ein Seil zur Hand läuft. Rechts daneben hebt sich der Gewichtsblock. Von vorn gibt es auf jeder Seite eine. */
  cable?: Point;
  /** Zusätzlicher Platz über dem Kopf, wenn die Figur höher steht als sonst. */
  headroom?: number;
  /** Hin, halten, zurück und wieder halten in Millisekunden. */
  tempo: [number, number, number, number];
}

export const BONE = { torso: 52, head: 25, upperArm: 27, forearm: 27, thigh: 42, shank: 42, foot: 15 };
/** Höhe des Bodens in der Zeichnung, `ANKLE` ist die Höhe des Sprunggelenks bei flachem Fuß. */
export const FLOOR = 200;
export const ANKLE = 193;

const RAD = Math.PI / 180;

/** Punkt in Entfernung `length` von `from`. 0 Grad zeigt nach oben, 90 nach rechts. */
export function along(from: Point, degrees: number, length: number): Point {
  'worklet';
  return { x: from.x + Math.sin(degrees * RAD) * length, y: from.y - Math.cos(degrees * RAD) * length };
}

/** Knie oder Ellenbogen zwischen zwei Enden. `side` 1 beugt ein Bein nach vorn, -1 einen Arm nach hinten. */
export function bend(from: Point, to: Point, upper: number, lower: number, side: 1 | -1): Point {
  'worklet';
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.max(0.001, Math.hypot(dx, dy));
  const reach = Math.min(distance, upper + lower);
  const share = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, upper * upper - share * share)) * side;
  return { x: from.x + (dx * share + dy * out) / distance, y: from.y + (dy * share - dx * out) / distance };
}

const mix = (a: number, b: number, t: number) => {
  'worklet';
  return a + (b - a) * t;
};
const mixPoint = (a: Point, b: Point, t: number): Point => {
  'worklet';
  return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
};

/** Pose bei `progress` zwischen 0 (Ausgangsstellung) und 1 (Endstellung). */
export function poseAt(poses: Pose[], progress: number): Pose {
  'worklet';
  const place = Math.min(1, Math.max(0, progress)) * (poses.length - 1);
  const i = Math.min(Math.floor(place), poses.length - 2);
  const [a, b, t] = [poses[i], poses[i + 1], place - i];
  return {
    hip: mixPoint(a.hip, b.hip, t), torso: mix(a.torso, b.torso, t), neck: mix(a.neck, b.neck, t),
    hand: mixPoint(a.hand, b.hand, t), foot: mixPoint(a.foot, b.foot, t), toe: mix(a.toe, b.toe, t),
    farHand: mixPoint(a.farHand, b.farHand, t), farFoot: mixPoint(a.farFoot, b.farFoot, t), farToe: mix(a.farToe, b.farToe, t),
  };
}

/** Halbe Breite von Schultern und Becken, wenn man die Figur von vorn sieht. */
const HALF = { shoulder: 16, hip: 7 };

/** Von vorn: `hip` ist die Mitte des Beckens, Hand und Fuß gehören zur rechten Bildhälfte. */
function frontJoints({ hip: pelvis, hand, foot }: Pose, side: 1 | -1): Joints {
  'worklet';
  const chest = { x: pelvis.x, y: pelvis.y - BONE.torso };
  const shoulder = { x: chest.x + HALF.shoulder, y: chest.y };
  const hip = { x: pelvis.x + HALF.hip, y: pelvis.y };
  const elbow = bend(shoulder, hand, BONE.upperArm, BONE.forearm, side);
  const knee = bend(hip, foot, BONE.thigh, BONE.shank, 1);
  const toe = { x: foot.x, y: FLOOR };
  const mirrored = (p: Point) => ({ x: 2 * pelvis.x - p.x, y: p.y });
  return {
    chest, pelvis, shoulder, hip, elbow, hand, knee, foot, toe,
    head: { x: chest.x, y: chest.y - BONE.head }, belly: { x: pelvis.x, y: pelvis.y - 20 },
    farShoulder: mirrored(shoulder), farHip: mirrored(hip), farElbow: mirrored(elbow), farHand: mirrored(hand),
    farKnee: mirrored(knee), farFoot: mirrored(foot), farToe: mirrored(toe),
  };
}

export function jointsOf(p: Pose, front?: 1 | -1): Joints {
  'worklet';
  if (front) return frontJoints(p, front);
  const { hip, torso, neck, hand, foot, toe, farHand, farFoot, farToe } = p;
  const shoulder = along(hip, torso, BONE.torso);
  return {
    hip, hand, foot, shoulder, farHand, farFoot, chest: shoulder, pelvis: hip, farShoulder: shoulder, farHip: hip,
    head: along(shoulder, torso + neck, BONE.head),
    belly: along(hip, torso, 20),
    elbow: bend(shoulder, hand, BONE.upperArm, BONE.forearm, -1),
    knee: bend(hip, foot, BONE.thigh, BONE.shank, 1),
    toe: along(foot, 90 - toe, BONE.foot),
    farElbow: bend(shoulder, farHand, BONE.upperArm, BONE.forearm, -1),
    farKnee: bend(hip, farFoot, BONE.thigh, BONE.shank, 1),
    farToe: along(farFoot, 90 - farToe, BONE.foot),
  };
}

/** Zeichenbefehle mit absoluten Punkten, gezeichnet für einen Körperteil, der von (0, 0) nach unten hängt. Rechts ist vorn. */
export type Shape = (string | number)[];
/** Liest M, L, C, Q und Z aus einem SVG-Pfad. */
export const shape = (path: string): Shape => (path.match(/[MLCQZ]|-?\d+(?:\.\d+)?/g) ?? []).map((t) => (/[A-Z]/.test(t) ? t : Number(t)));

/** Setzt eine Form an `origin`. `down` ist die Richtung, in die der Körperteil zeigt, und muss die Länge 1 haben. */
export function placed(parts: Shape, origin: Point, down: Point): string {
  'worklet';
  let d = '';
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (typeof part === 'string') {
      d += part;
      continue;
    }
    const y = parts[++i] as number;
    d += `${(origin.x + part * down.y + y * down.x).toFixed(2)} ${(origin.y - part * down.x + y * down.y).toFixed(2)} `;
  }
  return d;
}

/** Richtung von `from` nach `to` mit der Länge 1, um `turn` Grad im Uhrzeigersinn gedreht. */
export function direction(from: Point, to: Point, turn: number): Point {
  'worklet';
  const length = Math.max(0.001, Math.hypot(to.x - from.x, to.y - from.y));
  const [x, y] = [(to.x - from.x) / length, (to.y - from.y) / length];
  const [sin, cos] = [Math.sin(turn * RAD), Math.cos(turn * RAD)];
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}
