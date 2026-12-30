import { along, bend, BONE, FLOOR, pose, type Point, type Pose } from '../../lib/figure';
import { at, FIST, metal, pad, post, range, shoulderOf, straightArm, straightLeg } from './poses';
import { ace, type Guide } from './types';

/** Der Fußballen bleibt stehen, die Ferse hebt sich um `degrees`. */
const heelUp = (ball: Point, degrees: number) => ({ foot: along(ball, 270 + degrees, BONE.foot), toe: -degrees });
const standing = (degrees: number, hand: (shoulder: Point) => Point): Pose => {
  const { foot, toe } = heelUp(at(125), degrees);
  const hip = straightLeg(foot, 0);
  return pose({ foot, toe, hip, torso: 1, hand: hand(shoulderOf(hip, 1)) });
};

const SEAT = at(80, 142);
const seated = (degrees: number): Pose => {
  const { foot, toe } = heelUp(at(134, 180), degrees);
  const knee = bend(SEAT, foot, BONE.thigh, BONE.shank, 1);
  return pose({ hip: SEAT, torso: 10, neck: -4, foot, toe, hand: { x: knee.x - 2, y: knee.y - 13 } });
};

export const CALVES: Record<string, Guide> = {
  calf_raise_bw: {
    move: {
      poses: range(0, 36, 4).map((d) => standing(d, () => at(151, 84))), focus: 'hip', headroom: 12, grip: { kind: 'flat', fingers: 0 },
      blocks: [{ look: 'wall', x: 156, y: 16, width: 30, height: FLOOR - 16 }], tempo: [1100, 700, 1700, 400],
    },
    steps: [
      'Stell dich hüftbreit vor eine Wand und leg die Hände leicht an, nur für die Balance.',
      'Drück dich auf die Zehenspitzen, so hoch es geht.',
      'Halt kurz und senk die Fersen langsam wieder ab.',
    ],
    cue: 'Hoch auf die Zehen, langsam wieder runter.',
    mistake: 'Du wippst schnell auf und ab.',
    checks: [
      { question: 'Konntest du oben kurz halten?', tip: 'Mach weniger Wiederholungen und zähl oben „einundzwanzig“.' },
      { question: 'Blieb das Gewicht auf dem großen Zeh und dem Ballen?', tip: 'Knick die Füße nicht nach außen und stell sie gerade nach vorn.' },
    ],
    source: ace('resources/everyone/exercise-library/73/standing-calf-raises-wall'),
  },
  db_calf_raise: {
    move: {
      poses: range(0, 36, 4).map((d) => standing(d, (shoulder) => straightArm(shoulder, 178))), focus: 'hip', headroom: 12, grip: FIST, dumbbell: 90, blocks: [], tempo: [1100, 700, 1700, 400],
    },
    steps: [
      'Stell dich hüftbreit hin, in jeder Hand eine Hantel. Die Arme hängen neben dir.',
      'Drück dich mit geradem Körper auf die Zehenspitzen.',
      'Halt kurz und senk die Fersen langsam ab.',
    ],
    cue: 'Mach dich so groß wie möglich.',
    mistake: 'Du kippst nach vorn, statt gerade nach oben zu gehen.',
    checks: [
      { question: 'Standest du sicher?', tip: 'Nimm nur eine Hantel und halt dich mit der freien Hand fest.' },
      { question: 'Blieben die Knie fast gestreckt?', tip: 'Beug sie nur ganz leicht. Die Bewegung kommt aus dem Fuß.' },
    ],
    source: { ...ace('resources/everyone/exercise-library/73/standing-calf-raises-wall'), related: true },
  },
  seated_calf_raise: {
    move: {
      poses: range(-14, 32, 5).map(seated), focus: 'knee', grip: FIST, tempo: [1200, 600, 1800, 400],
      lever: { end: 'grip', pivot: at(172, 150) },
      blocks: [post(66, 158), post(98, 158), pad(56, 153, 52, 8), post(170, 150), metal(122, 187, 53, 5)],
    },
    steps: [
      'Setz dich hin und stell die Fußballen auf die Stufe, die Fersen sind frei. Das Polster liegt knapp über den Knien.',
      'Löse die Sicherung und drück die Fersen so hoch, wie es geht.',
      'Lass sie langsam sinken, bis du eine Dehnung in der Wade spürst. Leg nach dem Satz die Sicherung wieder ein, bevor du die Beine herausnimmst.',
    ],
    cue: 'Fersen ganz hoch, dann tief sinken lassen.',
    mistake: 'Du federst unten mit Schwung zurück.',
    checks: [
      { question: 'Lag das Polster auf dem Oberschenkel und nicht auf der Kniescheibe?', tip: 'Stell das Polster tiefer oder rutsch etwas nach vorn.' },
      { question: 'Ging die Bewegung ganz hoch und ganz runter?', tip: 'Nimm weniger Gewicht und halt oben kurz an.' },
    ],
    source: { name: 'Generation Iron', url: 'https://generationiron.com/seated-calf-raise-exercise-guide/' },
  },
};
