import { along, ANKLE, BONE, FLOOR, pose, type Block, type Point, type Pose } from '../../lib/figure';

// Bausteine für die Posen. Eine Einheit entspricht etwa einem Zentimeter.

/** Fast durchgestrecktes Bein. Ganz gestreckt würde das Knie beim Rechnen flattern. */
const LEG = BONE.thigh + BONE.shank - 0.01;
/** Höhe von Knie, Unterarm und Handfläche, wenn sie am Boden liegen. */
export const KNEE_DOWN = 192.5;
export const HAND_DOWN = 195;
/** Höhe von Hüfte und Schulter, wenn jemand am Boden liegt. */
export const LYING = 187;

export const range = (from: number, to: number, steps: number) => Array.from({ length: steps }, (_, i) => from + ((to - from) * i) / (steps - 1));

/** Punkt am Rumpf: `up` von der Hüfte zur Schulter, `forward` vor den Körper. */
export const onBody = (hip: Point, torso: number, up: number, forward: number): Point => along(along(hip, torso, up), torso + 90, forward);

/** Gestreckter Körper, der sich um `degrees` über den Füßen nach vorn neigt. */
export const plankOnFeet = (foot: Point, hand: Point, degrees: number, toe: number): Pose =>
  pose({ foot, hand, toe, hip: along(foot, degrees, LEG), torso: degrees });

/** Gerade von den Knien bis zum Kopf, die Füße liegen dahinter. */
export const plankOnKnees = (knee: Point, hand: Point, degrees: number): Pose =>
  pose({ hand, foot: along(knee, 285, BONE.shank), toe: -165, hip: along(knee, degrees, BONE.thigh), torso: degrees, neck: -4 });

/** Rückenlage mit dem Kopf links. Die Schultern bleiben liegen, `torso` -90 ist flach. */
export const hipFromShoulder = (shoulder: Point, torso: number): Point => along(shoulder, torso + 180, BONE.torso);

/** Gestrecktes Bein von der Hüfte in Richtung `degrees`. */
export const straightLeg = (hip: Point, degrees: number): Point => along(hip, degrees, LEG);
/** Gestreckter Arm von der Schulter in Richtung `degrees`. */
export const straightArm = (shoulder: Point, degrees: number): Point => along(shoulder, degrees, BONE.upperArm + BONE.forearm - 0.05);
export const shoulderOf = (hip: Point, torso: number): Point => along(hip, torso, BONE.torso);

/** Arm mit fester Richtung für Ober- und Unterarm. Der Unterarm braucht die kleinere Zahl, sonst knickt der Ellenbogen falsch herum. */
export const armAt = (shoulder: Point, upper: number, forearm: number): Point => along(along(shoulder, upper, BONE.upperArm), forearm, BONE.forearm);

export const metal = (x: number, y: number, width: number, height: number): Block => ({ look: 'metal', x, y, width, height });
export const pad = (x: number, y: number, width: number, height: number, turn?: number): Block => ({ look: 'pad', x, y, width, height, turn });
export const post = (x: number, top: number) => metal(x, top, 5, FLOOR - top);

export const FLAT_ON_FLOOR = { kind: 'flat', fingers: 90 } as const;
export const OPEN = { kind: 'open' } as const;
export const FIST = { kind: 'fist' } as const;

export const CHAIR: Block[] = [
  { look: 'metal', x: 45, y: 96, width: 5, height: FLOOR - 96 }, { look: 'metal', x: 90, y: 160, width: 5, height: FLOOR - 160 },
  { look: 'pad', x: 46, y: 155, width: 52, height: 8 },
];

export const at = (x: number, y = ANKLE): Point => ({ x, y });
