import { along, pose, type Pose } from '../../lib/figure';
import { at, FIST, HAND_DOWN, KNEE_DOWN, LYING, OPEN, plankOnFeet, plankOnKnees, range, shoulderOf, straightArm, straightLeg } from './poses';
import { AOK, nasm, type Guide } from './types';

const HIP = at(124, LYING);
const SHOULDER = shoulderOf(HIP, -90);
const ARMS_UP = straightArm(SHOULDER, 2);
/** Knie über der Hüfte, Unterschenkel waagerecht. */
const TABLETOP = at(166, 145);
const lying = (over: Partial<Pose>): Pose => pose({ hip: HIP, torso: -90, hand: ARMS_UP, foot: TABLETOP, toe: 70, ...over });
/** Der Unterschenkel dreht sich ums Knie, bis die Ferse den Boden berührt. */
const tap = (degrees: number) => along(at(124, 145), degrees, 42);

export const CORE: Record<string, Guide> = {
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
