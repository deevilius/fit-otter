import { FLOOR, pose, type Pose } from '../../lib/figure';
import { at, FIST, FLAT_ON_FLOOR, hipFromShoulder, LYING, onBody, OPEN, range, straightLeg } from './poses';
import { ace, CUH, type Guide } from './types';

const SHOULDER = at(70, LYING);
const HAND_NEAR_FLOOR = 194;
const bridge = (torso: number, single: boolean): Pose => {
  const hip = hipFromShoulder(SHOULDER, torso);
  return pose({
    hip, torso, neck: -90 - torso, hand: at(121, HAND_NEAR_FLOOR), foot: at(160),
    ...(single && { farFoot: straightLeg(hip, 66), farToe: 80 }),
  });
};


const RDL_ACE = ace('continuing-education/prosource/january-2016/5767/ace-technique-series-romanian-deadlift');
const HINGE: [Pose['hip'], number][] = [[at(90, 109.1), 2], [at(80, 110), 22], [at(71, 113), 42], [at(63, 117), 60]];

export const HIP: Record<string, Guide> = {
  glute_bridge: {
    move: { poses: range(-90, -112, 5).map((t) => bridge(t, false)), focus: 'hip', grip: FLAT_ON_FLOOR, blocks: [], tempo: [1200, 700, 1400, 400] },
    steps: [
      'Leg dich auf den Rücken und stell die Füße flach auf. Die Arme liegen neben dir.',
      'Spann den Bauch an und heb den Po, bis Schultern, Hüfte und Knie eine Linie bilden.',
      'Halt kurz und senk den Po langsam ab.',
    ],
    cue: 'Drück den Po fest zusammen und dann hoch.',
    mistake: 'Du hebst zu hoch und gehst dabei ins Hohlkreuz.',
    checks: [
      { question: 'Hast du es vor allem im Po gespürt?', tip: 'Stell die Fersen näher an den Po und drück über die Fersen.' },
      { question: 'War der untere Rücken entspannt?', tip: 'Heb nur so hoch, bis Schultern, Hüfte und Knie eine Linie bilden.' },
    ],
    source: CUH,
  },
  single_leg_bridge: {
    move: { poses: range(-90, -111, 5).map((t) => bridge(t, true)), focus: 'hip', grip: FLAT_ON_FLOOR, blocks: [], tempo: [1300, 700, 1500, 400] },
    steps: [
      'Leg dich auf den Rücken, ein Fuß steht flach. Streck das andere Bein, beide Oberschenkel bleiben gleich hoch.',
      'Spann den Bauch an und heb den Po mit der Kraft des stehenden Beins.',
      'Halt kurz und senk den Po langsam. Danach ist die andere Seite dran.',
    ],
    cue: 'Das Becken bleibt gerade wie ein Tablett.',
    mistake: 'Das Becken kippt zur Seite des gestreckten Beins.',
    checks: [
      { question: 'Blieb das Becken auf beiden Seiten gleich hoch?', tip: 'Leg die Hände auf die Beckenknochen, dann merkst du das Kippen sofort.' },
      { question: 'Ging es ohne Krampf hinten im Oberschenkel?', tip: 'Zieh die Ferse näher an den Po und drück den Po bewusst zusammen.' },
    ],
    source: CUH,
  },
  hip_hinge: {
    move: {
      poses: HINGE.map(([hip, torso]) => pose({ foot: at(90), hip, torso, neck: -torso / 8, hand: onBody(hip, torso, 12, 7) })),
      focus: 'hip', grip: OPEN, blocks: [{ look: 'wall', x: 18, y: 16, width: 30, height: FLOOR - 16 }], tempo: [1500, 500, 1200, 500],
    },
    steps: [
      'Stell dich mit dem Rücken zur Wand, etwa eine Fußlänge davor. Die Hände liegen auf der Hüfte.',
      'Schieb den Po nach hinten, bis er die Wand berührt. Die Knie sind nur leicht gebeugt.',
      'Drück die Fersen in den Boden und schieb die Hüfte wieder nach vorn.',
    ],
    cue: 'Mach mit dem Po die Autotür zu.',
    mistake: 'Der Rücken wird rund oder du beugst die Knie wie bei einer Kniebeuge.',
    checks: [
      { question: 'Blieb der Rücken gerade?', tip: 'Halt einen Besenstiel am Rücken. Er berührt Hinterkopf, Schultern und Po.' },
      { question: 'Hast du hinten im Oberschenkel ein Ziehen gespürt?', tip: 'Beug die Knie weniger und schieb den Po weiter zurück.' },
    ],
    source: { ...RDL_ACE, related: true },
  },
  db_rdl: {
    move: {
      poses: [
        pose({ foot: at(110), hip: at(109, 109.1), torso: 3, hand: at(119, 109) }), pose({ foot: at(110), hip: at(97, 112), torso: 34, neck: -4, hand: at(123, 119) }),
        pose({ foot: at(110), hip: at(85, 118), torso: 66, neck: -8, hand: at(125, 148) }),
      ],
      focus: 'hip', grip: FIST, dumbbell: 'end', blocks: [], tempo: [1700, 400, 1300, 500],
    },
    steps: [
      'Stell dich hüftbreit hin, die Hanteln hängen vor den Oberschenkeln. Die Knie sind leicht gebeugt.',
      'Schieb den Po nach hinten und lass die Hanteln nah an den Beinen sinken, bis es hinten im Oberschenkel zieht.',
      'Drück die Fersen in den Boden und schieb die Hüfte nach vorn, bis du wieder stehst.',
    ],
    cue: 'Die Hanteln gleiten an den Beinen entlang.',
    mistake: 'Der untere Rücken wird rund, weil du zu tief gehst.',
    checks: [
      { question: 'Blieb der Rücken lang?', tip: 'Geh nur bis knapp unters Knie und schieb die Brust leicht vor.' },
      { question: 'Blieben die Hanteln nah an den Beinen?', tip: 'Zieh die Schulterblätter nach unten, als wolltest du etwas unter den Achseln festhalten.' },
    ],
    source: RDL_ACE,
  },
};
