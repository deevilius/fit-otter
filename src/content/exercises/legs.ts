import { FLOOR, pose, type Pose } from '../../lib/figure';
import { at, CHAIR, FIST, metal, onBody, OPEN, pad, range, shoulderOf, straightArm } from './poses';
import { ace, NHS, type Guide } from './types';

const CHAIR_FOOT = at(122);
/** Hüfte und Rumpf vom Sitzen über das Vorbeugen bis zum Stand. */
const RISE = [
  { hip: at(80, 144), torso: 4, neck: 0 }, { hip: at(84, 143), torso: 38, neck: -14 }, { hip: at(98, 125), torso: 34, neck: -12 },
  { hip: at(112, 113), torso: 14, neck: -4 }, { hip: at(120, 109.1), torso: 2, neck: 0 },
];
const THIGH_HANDS = [at(108, 139), at(112, 138), at(119, 132), at(124, 114), at(125, 108)];

const LUNGE_FRONT = at(140);
const HANDS_ON_HIPS = (p: Pick<Pose, 'hip' | 'torso'>) => onBody(p.hip, p.torso, 12, 7);
const lunge = (hip: Pose['hip'], torso: number, farFoot: Pose['foot'], farToe: number) =>
  pose({ hip, torso, foot: LUNGE_FRONT, farFoot, farToe, hand: HANDS_ON_HIPS({ hip, torso }) });

/** Der Rücken rutscht an der Wand nach unten, bis die Knie rechtwinklig sind. */
const wallSit = (y: number) => pose({ hip: at(63, y), torso: 0, foot: at(105), hand: at(84, y - 9) });

const BOX = at(150, 177);
const stepUp = (hip: Pose['hip'], torso: number, farFoot: Pose['foot'], farToe: number) =>
  pose({ hip, torso, foot: BOX, farFoot, farToe, hand: HANDS_ON_HIPS({ hip, torso }) });

const squat = (hip: Pose['hip'], torso: number, neck: number) => pose({ foot: at(110), hip, torso, neck, hand: onBody(hip, torso, 38, 23) });

export const LEGS: Record<string, Guide> = {
  sit_to_stand_arms: {
    move: {
      poses: RISE.map((p, i) => pose({ ...p, foot: CHAIR_FOOT, hand: THIGH_HANDS[i] })),
      focus: 'knee', grip: OPEN, blocks: CHAIR, tempo: [1900, 500, 1900, 500],
    },
    steps: [
      'Setz dich vorn auf einen festen Stuhl ohne Rollen. Die Füße stehen hüftbreit, die Hände liegen auf den Oberschenkeln.',
      'Lehn dich leicht vor und steh auf. Die Hände dürfen auf den Oberschenkeln mithelfen.',
      'Setz dich langsam wieder hin, der Po geht zuerst nach hinten.',
    ],
    cue: 'Nase über die Zehen, dann hoch.',
    mistake: 'Du lässt dich auf den Stuhl fallen, statt dich langsam zu setzen.',
    checks: [
      { question: 'Konntest du dich leise hinsetzen?', tip: 'Zähl beim Hinsetzen bis drei und stütz dich etwas mehr ab.' },
      { question: 'Zeigten die Knie in dieselbe Richtung wie die Füße?', tip: 'Drück die Knie beim Aufstehen leicht nach außen.' },
    ],
    source: { ...NHS, related: true },
  },
  sit_to_stand: {
    move: {
      poses: RISE.map((p) => pose({ ...p, foot: CHAIR_FOOT, hand: straightArm(shoulderOf(p.hip, p.torso), 84) })),
      focus: 'knee', grip: OPEN, blocks: CHAIR, tempo: [1900, 500, 1900, 500],
    },
    steps: [
      'Setz dich vorn auf einen festen Stuhl ohne Rollen. Streck die Arme nach vorn.',
      'Lehn dich leicht vor und steh nur mit der Kraft der Beine auf. Schau dabei nach vorn.',
      'Setz dich langsam wieder hin, der Po geht zuerst nach hinten.',
    ],
    cue: 'Je langsamer du dich setzt, desto besser.',
    mistake: 'Du holst Schwung mit dem Oberkörper.',
    checks: [
      { question: 'Ging es ohne Schwung?', tip: 'Bleib unten kurz sitzen, bevor du wieder aufstehst.' },
      { question: 'Blieben die Füße ganz am Boden?', tip: 'Stell die Füße so hin, dass die ganze Sohle aufliegt, und drück über die Fersen.' },
    ],
    source: NHS,
  },
  bw_squat: {
    move: {
      poses: [
        pose({ foot: at(110), hip: at(108, 110), torso: 3, hand: at(119, 110) }),
        pose({ foot: at(110), hip: at(97, 130), torso: 20, neck: -8, hand: at(152, 115) }),
        pose({ foot: at(110), hip: at(84, 152), torso: 36, neck: -18, hand: at(166, 106) }),
      ],
      focus: 'knee', grip: OPEN, blocks: [], tempo: [1700, 400, 1200, 500],
    },
    steps: [
      'Stell dich etwas breiter als hüftbreit hin, die Zehen zeigen leicht nach außen.',
      'Schieb den Po nach hinten und unten. Streck die Arme vor, das hält die Balance.',
      'Drück dich über die ganzen Füße wieder hoch.',
    ],
    cue: 'Setz dich nach hinten, als stünde da ein Stuhl.',
    mistake: 'Die Fersen heben ab oder die Knie kippen nach innen.',
    checks: [
      { question: 'Blieben die Fersen am Boden?', tip: 'Geh nicht so tief. Mit der Zeit kommst du von selbst weiter runter.' },
      { question: 'Zeigten die Knie in dieselbe Richtung wie die Zehen?', tip: 'Stell dir vor, du schiebst mit den Füßen den Boden auseinander.' },
    ],
    source: ace('resources/everyone/exercise-library/135/bodyweight-squat'),
  },
  reverse_lunge: {
    move: {
      poses: [
        lunge(at(138, 109.1), 2, at(140), 0), lunge(at(130, 115), 4, at(105, 180), -25),
        lunge(at(120, 131), 6, at(76, 181), -45), lunge(at(112, 146), 8, at(58, 184), -55),
      ],
      focus: 'knee', grip: OPEN, blocks: [], tempo: [1700, 300, 1400, 500],
    },
    steps: [
      'Stell dich hüftbreit hin. Halt dich anfangs an einer Wand oder Stuhllehne fest.',
      'Mach mit einem Bein einen großen Schritt zurück und senk das hintere Knie Richtung Boden.',
      'Drück dich über den vorderen Fuß wieder hoch. Danach ist die andere Seite dran.',
    ],
    cue: 'Das vordere Bein macht die Arbeit.',
    mistake: 'Der Schritt ist zu kurz, dann schiebt sich das vordere Knie weit nach vorn.',
    checks: [
      { question: 'Blieb die vordere Ferse am Boden?', tip: 'Mach den Schritt nach hinten etwas größer.' },
      { question: 'Standest du sicher, ohne zu wackeln?', tip: 'Setz den Fuß hüftbreit zurück, nicht genau hinter den anderen, und halt dich fest.' },
    ],
    source: { ...ace('resources/everyone/exercise-library/366/bulgarian-split-squat'), related: true },
  },
  split_squat: {
    move: { poses: range(119, 148, 5).map((y) => lunge(at(106, y), 5, at(62, 184), -55)), focus: 'knee', grip: OPEN, blocks: [], tempo: [1700, 400, 1300, 500] },
    steps: [
      'Stell dich in einen großen Schritt, die hintere Ferse ist oben. Halt dich anfangs an einer Stuhllehne fest.',
      'Senk das hintere Knie gerade nach unten, bis es knapp über dem Boden ist.',
      'Drück dich über den vorderen Fuß hoch. Die Füße bleiben stehen, danach ist die andere Seite dran.',
    ],
    cue: 'Fahr wie ein Aufzug gerade nach unten.',
    mistake: 'Du schiebst dich nach vorn statt nach unten.',
    checks: [
      { question: 'Blieb die vordere Ferse am Boden?', tip: 'Stell den vorderen Fuß etwas weiter nach vorn.' },
      { question: 'Standest du sicher?', tip: 'Stell die Füße hüftbreit nebeneinander versetzt, nicht auf eine Linie.' },
    ],
    source: { ...ace('resources/everyone/exercise-library/366/bulgarian-split-squat'), related: true },
  },
  step_up: {
    move: {
      poses: [stepUp(at(122, 116), 10, at(100), 0), stepUp(at(131, 109), 14, at(106, 187), -35), stepUp(at(141, 100), 9, at(127, 172), -30), stepUp(at(149, 93.1), 2, BOX, 0)],
      focus: 'knee', headroom: 20, grip: OPEN, tempo: [1700, 400, 1700, 400], blocks: [metal(136, 188, 58, FLOOR - 188), pad(132, 184, 66, 7)],
    },
    steps: [
      'Stell dich vor eine feste, niedrige Stufe und setz einen Fuß ganz auf. An der Treppe hältst du dich am Geländer fest.',
      'Drück dich mit dem oberen Bein hoch, bis du auf der Stufe stehst.',
      'Steig langsam zurück auf den Boden, der obere Fuß bleibt stehen. Danach ist die andere Seite dran.',
    ],
    cue: 'Das obere Bein hebt dich, das untere hilft kaum.',
    mistake: 'Du stößt dich mit dem unteren Fuß vom Boden ab.',
    checks: [
      { question: 'Stand der ganze Fuß auf der Stufe?', tip: 'Rück näher heran, bis auch die Ferse aufliegt.' },
      { question: 'Zeigte das Knie in dieselbe Richtung wie die Zehen?', tip: 'Nimm eine niedrigere Stufe und steig langsamer.' },
    ],
    source: { ...ace('resources/everyone/exercise-library/28/step-up'), related: true },
  },
  wall_sit: {
    move: {
      poses: range(123, 151, 4).map(wallSit), focus: 'knee', grip: OPEN, tempo: [1600, 3200, 1600, 500],
      blocks: [{ look: 'wall', x: 18, y: 16, width: 30, height: FLOOR - 16 }],
    },
    steps: [
      'Lehn dich mit dem Rücken an eine Wand. Die Füße stehen hüftbreit, etwa zwei Fußlängen davor.',
      'Rutsch langsam nach unten, höchstens bis die Knie rechtwinklig sind.',
      'Halt die Position und atme ruhig weiter. Zum Schluss schiebst du dich an der Wand wieder hoch.',
    ],
    cue: 'Rücken an die Wand, und ruhig atmen.',
    mistake: 'Die Knie schieben sich über die Zehen hinaus.',
    checks: [
      { question: 'Standen die Knie über den Fersen?', tip: 'Geh mit den Füßen etwas weiter von der Wand weg.' },
      { question: 'Waren deine Knie frei von Schmerzen?', tip: 'Rutsch weniger tief. Tut es weiter weh, lass die Übung weg.' },
    ],
    source: { name: 'Cleveland Clinic', url: 'https://health.clevelandclinic.org/wall-sits' },
  },
  goblet_squat: {
    move: {
      poses: [squat(at(108, 110), 3, 0), squat(at(97, 130), 18, -8), squat(at(86, 152), 30, -14)],
      focus: 'knee', grip: FIST, dumbbell: 0, blocks: [], tempo: [1700, 400, 1200, 500],
    },
    steps: [
      'Halt eine Hantel senkrecht mit beiden Händen vor der Brust. Die Füße stehen schulterbreit.',
      'Senk den Po nach hinten und unten. Die Hantel bleibt nah am Körper.',
      'Drück dich über beide Füße wieder hoch.',
    ],
    cue: 'Brust stolz, Hantel nah am Körper.',
    mistake: 'Die Hantel zieht den Oberkörper nach vorn und der Rücken wird rund.',
    checks: [
      { question: 'Blieb der Rücken lang?', tip: 'Schau geradeaus und geh nur so tief, wie der Rücken lang bleibt.' },
      { question: 'Blieben die Fersen am Boden?', tip: 'Stell die Füße etwas breiter und dreh die Zehen leicht nach außen.' },
    ],
    source: ace('resources/everyone/exercise-library/362/goblet-squat'),
  },
};
