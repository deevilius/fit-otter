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
}

export interface Joints {
  head: Point; shoulder: Point; elbow: Point; hand: Point; hip: Point; knee: Point; foot: Point; toe: Point;
}

/** Der Teil der Figur, auf den es bei der Übung ankommt. */
export type FocusJoint = 'knee' | 'elbow' | 'hip';

/** Was um die Figur herum steht: eine Wand, ein Polster oder ein Metallteil. */
export interface Block { look: 'wall' | 'pad' | 'metal'; x: number; y: number; width: number; height: number }

/** Wie die Hand aussieht: locker, um einen Griff geschlossen oder flach aufgestützt. */
export type Grip = { kind: 'open' } | { kind: 'fist' } | {
  kind: 'flat';
  /** Wohin die Finger zeigen, 0 Grad ist nach oben. */
  fingers: number;
};

export interface FigureMove {
  /** Von der Ausgangsstellung zur Endstellung, zurück geht es denselben Weg. */
  poses: Pose[];
  /** Neigung des Fußes in Grad, 0 ist flach am Boden, 90 zeigt die Zehen nach oben. */
  toe: number;
  focus: FocusJoint;
  blocks: Block[];
  grip: Grip;
  /** Rolle, von der ein Seil zur Hand läuft. Rechts daneben hebt sich der Gewichtsblock. */
  cable?: Point;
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
    hip: mixPoint(a.hip, b.hip, t), hand: mixPoint(a.hand, b.hand, t), foot: mixPoint(a.foot, b.foot, t),
    torso: mix(a.torso, b.torso, t), neck: mix(a.neck, b.neck, t),
  };
}

export function jointsOf(pose: Pose, toe: number): Joints {
  'worklet';
  const { hip, hand, foot, torso, neck } = pose;
  const shoulder = along(hip, torso, BONE.torso);
  return {
    hip, hand, foot, shoulder,
    head: along(shoulder, torso + neck, BONE.head),
    elbow: bend(shoulder, hand, BONE.upperArm, BONE.forearm, -1),
    knee: bend(hip, foot, BONE.thigh, BONE.shank, 1),
    toe: along(foot, 90 - toe, BONE.foot),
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

/** Gestreckter Körper, der auf den Füßen steht und sich um `degrees` nach vorn lehnt. */
function leaning(foot: Point, hand: Point, degrees: number): Pose {
  return { foot, hand, hip: along(foot, degrees, BONE.thigh + BONE.shank - 0.01), torso: degrees, neck: 0 };
}

const STAND = { x: 110, y: ANKLE };
const AT_WALL = { x: 100, y: ANKLE };
const ON_WALL = { x: 187, y: 74 };
const PLATE = { x: 150, y: 166 };

/** Probe mit je einer Übung an der Wand, frei im Raum und am Gerät. */
export const MOVES: Record<'wall_push_up' | 'bw_squat' | 'seated_row', FigureMove> = {
  wall_push_up: {
    // Kleine Schritte, sonst knicken die Knie zwischen zwei Posen sichtbar ein.
    poses: [16, 18, 20, 22, 24, 26].map((degrees) => leaning(AT_WALL, ON_WALL, degrees)),
    toe: 0,
    focus: 'elbow',
    grip: { kind: 'flat', fingers: 0 },
    blocks: [{ look: 'wall', x: 192, y: 16, width: 30, height: FLOOR - 16 }],
    tempo: [1500, 300, 1200, 500],
  },
  bw_squat: {
    poses: [
      { foot: STAND, hip: { x: 108, y: 110 }, torso: 3, neck: 0, hand: { x: 119, y: 110 } },
      { foot: STAND, hip: { x: 97, y: 130 }, torso: 20, neck: -8, hand: { x: 152, y: 115 } },
      { foot: STAND, hip: { x: 84, y: 152 }, torso: 36, neck: -18, hand: { x: 166, y: 106 } },
    ],
    toe: 0,
    focus: 'knee',
    grip: { kind: 'open' },
    blocks: [],
    tempo: [1700, 400, 1200, 500],
  },
  seated_row: {
    poses: [
      { foot: PLATE, hip: { x: 80, y: 152 }, torso: 10, neck: -6, hand: { x: 141, y: 112 } },
      { foot: PLATE, hip: { x: 80, y: 152 }, torso: -4, neck: 4, hand: { x: 95, y: 124 } },
    ],
    toe: 75,
    focus: 'elbow',
    grip: { kind: 'fist' },
    blocks: [
      { look: 'metal', x: 74, y: 172, width: 9, height: 28 }, { look: 'metal', x: 74, y: 188, width: 130, height: 6 },
      { look: 'pad', x: 48, y: 164, width: 64, height: 10 }, { look: 'metal', x: 158, y: 142, width: 6, height: 50 },
    ],
    cable: { x: 200, y: 118 },
    tempo: [1200, 500, 1700, 300],
  },
};
