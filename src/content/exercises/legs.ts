import { pose, type Pose } from '../../lib/figure';
import { at, CHAIR, FIST, onBody, OPEN, shoulderOf, straightArm } from './poses';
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
    source: { ...ace('resources/everyone/exercise-library/319'), related: true },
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
