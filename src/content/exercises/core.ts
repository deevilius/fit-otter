import { along, BONE, pose, type Pose } from '../../lib/figure';
import { at, FIST, FLAT_ON_FLOOR, HAND_DOWN, hipFromShoulder, KNEE_DOWN, LYING, OPEN, plankOnFeet, plankOnKnees, range, shoulderOf, straightArm, straightLeg } from './poses';
import { ace, AOK, nasm, type Guide } from './types';

const HIP = at(124, LYING);
const SHOULDER = shoulderOf(HIP, -90);
const ARMS_UP = straightArm(SHOULDER, 2);
/** Knie über der Hüfte, Unterschenkel waagerecht. */
const TABLETOP = at(166, 145);
const lying = (over: Partial<Pose>): Pose => pose({ hip: HIP, torso: -90, hand: ARMS_UP, foot: TABLETOP, toe: 70, ...over });
/** Der Unterschenkel dreht sich ums Knie, bis die Ferse den Boden berührt. */
const tap = (degrees: number) => along(at(124, 145), degrees, 42);

const FLOOR_HAND = at(123, 194);
/** Das Becken rollt hoch, die Knie kommen Richtung Brust. `t` läuft von 0 bis 1. */
const rollUp = (t: number): Pose => {
  const torso = -90 - 16 * t;
  const hip = hipFromShoulder(SHOULDER, torso);
  return pose({ hip, torso, neck: -90 - torso, hand: FLOOR_HAND, foot: along(along(hip, -38 * t, BONE.thigh), 90 - 45 * t, BONE.shank), toe: 70 });
};

/** Die Schultern lösen sich vom Boden, die Hände liegen am Kopf. */
const crunch = (torso: number, neck: number): Pose => {
  const head = along(shoulderOf(HIP, torso), torso + neck, BONE.head);
  return pose({ hip: HIP, torso, neck, foot: at(166), hand: along(head, torso + neck + 90, 3) });
};

export const CORE: Record<string, Guide> = {
  crunch: {
    move: { poses: [crunch(-90, 0), crunch(-81, 6), crunch(-72, 11), crunch(-64, 15)], focus: 'belly', grip: OPEN, blocks: [], tempo: [1200, 500, 1500, 400] },
    steps: [
      'Leg dich auf den Rücken und stell die Füße auf. Die Hände liegen locker am Kopf, die Ellenbogen zeigen nach außen.',
      'Atme aus und roll Kopf und Schultern langsam vom Boden hoch. Der untere Rücken bleibt liegen.',
      'Halt kurz und roll langsam wieder ab.',
    ],
    cue: 'Rippen Richtung Becken, nicht am Kopf ziehen.',
    mistake: 'Du ziehst den Kopf mit den Händen nach vorn.',
    checks: [
      { question: 'Blieb der Nacken entspannt?', tip: 'Lass zwischen Kinn und Brust Platz für eine Faust und leg die Hände nur an.' },
      { question: 'Blieb der untere Rücken am Boden?', tip: 'Roll weniger weit hoch. Ein kleines Stück genügt.' },
    ],
    source: ace('resources/everyone/exercise-library/52/crunch'),
  },
  reverse_crunch: {
    move: { poses: [0, 0.25, 0.5, 0.75, 1].map(rollUp), focus: 'hip', grip: FLAT_ON_FLOOR, blocks: [], tempo: [1300, 400, 1700, 400] },
    steps: [
      'Leg dich auf den Rücken, die Arme neben dir. Heb die Beine, bis die Knie über der Hüfte stehen.',
      'Atme aus und roll das Becken ein Stück vom Boden hoch, die Knie kommen Richtung Brust.',
      'Roll langsam zurück, bis der Rücken wieder ganz liegt.',
    ],
    cue: 'Roll das Becken hoch, ohne Schwung.',
    mistake: 'Du wirfst die Beine nach hinten.',
    checks: [
      { question: 'Ging es ohne Schwung?', tip: 'Mach die Bewegung kleiner und drück die Hände leicht in den Boden.' },
      { question: 'War der untere Rücken frei von Schmerzen?', tip: 'Senk die Beine nicht weiter als bis über die Hüfte. Tut es weiter weh, lass die Übung weg.' },
    ],
    source: ace('resources/everyone/exercise-library/76/reverse-crunch'),
  },
  bear_plank: {
    move: {
      poses: [
        pose({ hip: at(108, 150.5), torso: 84, hand: at(160, HAND_DOWN), foot: at(67, 182), toe: -72 }),
        pose({ hip: at(110, 146.5), torso: 84, hand: at(160, HAND_DOWN), foot: at(69, 178), toe: -80 }),
      ],
      focus: 'knee', grip: FLAT_ON_FLOOR, blocks: [], tempo: [900, 3200, 900, 700],
    },
    steps: [
      'Geh auf Hände und Knie und stell die Zehen auf. Die Hände stehen unter den Schultern, die Knie unter der Hüfte.',
      'Spann den Bauch an und heb beide Knie nur ein paar Zentimeter vom Boden.',
      'Halt die Position mit geradem Rücken, atme ruhig und setz die Knie dann sanft ab.',
    ],
    cue: 'Die Knie schweben knapp über dem Boden.',
    mistake: 'Der Po geht zu hoch oder der Rücken hängt durch.',
    checks: [
      { question: 'Blieb der Rücken gerade wie eine Tischplatte?', tip: 'Heb die Knie weniger hoch und halt lieber kürzer.' },
      { question: 'Hast du ruhig weitergeatmet?', tip: 'Zähl beim Halten leise mit, dann hältst du die Luft nicht an.' },
    ],
    source: { name: 'Peloton', url: 'https://www.onepeloton.com/blog/bear-plank' },
  },
  dead_bug_easy: {
    move: {
      poses: [90, 105, 120, 135].map((d, i) => lying({ foot: { ...tap(d), y: tap(d).y + i * 5 }, toe: 70 - i * 12, farFoot: TABLETOP, farToe: 70 })),
      focus: 'knee', grip: OPEN, blocks: [], tempo: [1400, 300, 1400, 400],
    },
    steps: [
      'Leg dich auf den Rücken. Die Arme zeigen zur Decke, die Knie stehen angewinkelt über der Hüfte.',
      'Drück den unteren Rücken sanft in den Boden und tipp mit einer Ferse auf den Boden.',
      'Heb das Bein zurück und tipp mit der anderen Ferse.',
    ],
    cue: 'Zwischen Rücken und Boden passt kein Blatt Papier.',
    mistake: 'Der untere Rücken hebt sich, sobald die Ferse sinkt.',
    checks: [
      { question: 'Blieb der untere Rücken am Boden?', tip: 'Senk die Ferse nur halb, bis du die Spannung halten kannst.' },
      { question: 'Hast du ruhig weitergeatmet?', tip: 'Atme beim Senken aus und beim Heben ein.' },
    ],
    source: { name: 'Healthline', url: 'https://www.healthline.com/health/exercise-fitness/dead-bug-exercise' },
  },
  dead_bug: {
    move: {
      poses: range(0, 1, 6).map((t) => lying({
        foot: { x: TABLETOP.x + (straightLeg(HIP, 84).x - TABLETOP.x) * t, y: TABLETOP.y + (straightLeg(HIP, 84).y - TABLETOP.y) * t },
        farFoot: TABLETOP, farToe: 70, farHand: straightArm(SHOULDER, 2 - 82 * t),
      })),
      focus: 'hip', grip: OPEN, blocks: [], tempo: [1700, 400, 1500, 400],
    },
    steps: [
      'Leg dich auf den Rücken. Die Arme zeigen zur Decke, die Knie stehen angewinkelt über der Hüfte.',
      'Streck langsam ein Bein und den Arm der anderen Seite, bis beide knapp über dem Boden schweben.',
      'Geh zurück zur Mitte und wechsel die Seite.',
    ],
    cue: 'Langsam strecken, der Rücken bleibt unten.',
    mistake: 'Du streckst zu weit und der untere Rücken hebt sich vom Boden.',
    checks: [
      { question: 'Blieb der untere Rücken am Boden?', tip: 'Streck das Bein höher aus, etwa im Winkel von 45 Grad.' },
      { question: 'War die Bewegung langsam und ruhig?', tip: 'Zähl beim Strecken bis drei und atme dabei aus.' },
    ],
    source: nasm('dead-bug'),
  },
  knee_plank: {
    move: {
      poses: [74, 75].map((d) => plankOnKnees(at(75, KNEE_DOWN), at(192, HAND_DOWN), d)),
      focus: 'hip', grip: FIST, blocks: [], tempo: [1500, 200, 1500, 200],
    },
    steps: [
      'Stütz dich auf Unterarme und Knie. Die Ellenbogen stehen unter den Schultern.',
      'Schieb die Hüfte vor, bis Knie, Po und Schultern eine Linie bilden. Spann Bauch und Po an.',
      'Halt die Linie und atme ruhig weiter.',
    ],
    cue: 'Bauch fest, ruhig atmen.',
    mistake: 'Der Po ragt nach oben oder der untere Rücken hängt durch.',
    checks: [
      { question: 'Konntest du dabei ruhig atmen?', tip: 'Halt kürzer und zähl leise mit, dann hältst du die Luft nicht an.' },
      { question: 'War der untere Rücken frei von Druck?', tip: 'Zieh den Bauchnabel leicht ein und spann den Po an. Hilft das nicht, hör auf.' },
    ],
    source: { ...AOK, related: true },
  },
  plank: {
    move: {
      poses: [83, 84].map((d) => plankOnFeet(at(30, 183), at(192, HAND_DOWN), d, -80)),
      focus: 'hip', grip: FIST, blocks: [], tempo: [1500, 200, 1500, 200],
    },
    steps: [
      'Stütz dich auf die Unterarme, die Ellenbogen stehen unter den Schultern.',
      'Streck die Beine nach hinten und heb die Knie. Der Körper ist gerade wie ein Brett.',
      'Halt die Linie, spann Bauch, Po und Oberschenkel an und atme weiter.',
    ],
    cue: 'Gerade wie ein Brett, und atmen.',
    mistake: 'Die Hüfte sackt nach und nach durch.',
    checks: [
      { question: 'Blieb die Hüfte bis zum Schluss oben?', tip: 'Hör auf, sobald sie sinkt. Kurz und sauber bringt mehr.' },
      { question: 'War der untere Rücken frei von Druck?', tip: 'Spann den Po fester an oder nimm die Variante auf den Knien.' },
    ],
    source: AOK,
  },
};
