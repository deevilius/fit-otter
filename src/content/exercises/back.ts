import { pose, type Pose } from '../../lib/figure';
import { armAt, at, FIST, FLAT_ON_FLOOR, HAND_DOWN, KNEE_DOWN, LYING, OPEN, range, shoulderOf, straightArm, straightLeg } from './poses';
import { ace, AOK, type Guide } from './types';

const PRONE_HIP = at(116, LYING);
/** Bauchlage mit Armen nach vorn. Alle Angaben in Grad über dem Boden. */
const prone = (chest: number, arms: number, legs: number): Pose => pose({
  hip: PRONE_HIP, torso: 90 - chest, neck: -6, hand: straightArm(shoulderOf(PRONE_HIP, 90 - chest), 97 - arms),
  foot: straightLeg(PRONE_HIP, 268 + legs), toe: -165,
});

const KNEEL_HIP = at(108, KNEE_DOWN - 42);
const KNEEL_SHOULDER = shoulderOf(KNEEL_HIP, 84);
/** Weg von Arm und Bein beim Vierfüßler, damit beide im Bogen und nicht durch den Körper laufen. */
const kneel = (t: number): Pose => pose({
  hip: KNEEL_HIP, torso: 84, neck: 0, hand: at(160, HAND_DOWN),
  foot: { x: 66 - 41.9 * t, y: KNEE_DOWN - 44 * t }, toe: -165 + 55 * t, farFoot: at(66, KNEE_DOWN), farToe: -165,
  farHand: { x: 160 + (straightArm(KNEEL_SHOULDER, 82).x - 160) * t, y: HAND_DOWN + (straightArm(KNEEL_SHOULDER, 82).y - HAND_DOWN) * t },
});

const rowPose = (hand: Pose['hand']): Pose => pose({
  hip: at(92, 121), torso: 72, neck: -4, foot: at(98), farFoot: at(80), hand, farHand: at(151, 150),
});

const BENT_HIP = at(87, 118);
const bentRow = (upper: number): Pose => pose({
  foot: at(110), hip: BENT_HIP, torso: 62, neck: -8, hand: armAt(shoulderOf(BENT_HIP, 62), upper, 178),
});

export const BACK: Record<string, Guide> = {
  prone_arm_raise: {
    move: { poses: [prone(0, 0, 0), prone(1, 10, 0), prone(2, 20, 0)], focus: 'shoulder', grip: OPEN, blocks: [], tempo: [1100, 900, 1200, 500] },
    steps: [
      'Leg dich auf den Bauch und streck die Arme nach vorn. Die Stirn schwebt knapp über dem Boden.',
      'Zieh die Schulterblätter nach unten und heb beide Arme ein kleines Stück an.',
      'Halt kurz und leg die Arme langsam wieder ab.',
    ],
    cue: 'Lange Arme, langer Nacken.',
    mistake: 'Du ziehst den Kopf in den Nacken, um höher zu kommen.',
    checks: [
      { question: 'Blieb dein Blick zum Boden gerichtet?', tip: 'Leg ein kleines Handtuch unter die Stirn und lass sie dort liegen.' },
      { question: 'Hast du es zwischen den Schulterblättern gespürt?', tip: 'Heb die Arme weniger hoch und zieh die Schultern weg von den Ohren.' },
    ],
    source: { ...AOK, related: true },
  },
  superman: {
    move: { poses: [prone(0, 0, 0), prone(5, 10, 5), prone(10, 16, 9)], focus: 'hip', grip: OPEN, blocks: [], tempo: [1200, 900, 1300, 500] },
    steps: [
      'Leg dich auf den Bauch, Arme und Beine sind lang.',
      'Spann den Po an und heb Arme, Brust und Beine ein kleines Stück vom Boden.',
      'Halt kurz und leg alles langsam wieder ab.',
    ],
    cue: 'Mach dich lang, nicht hoch.',
    mistake: 'Du reißt dich mit Schwung hoch und knickst im unteren Rücken ein.',
    checks: [
      { question: 'War es im unteren Rücken angenehm?', tip: 'Heb nur die Arme oder nur die Beine. Bei Schmerzen lass die Übung weg.' },
      { question: 'Blieb der Kopf in Verlängerung der Wirbelsäule?', tip: 'Schau auf den Boden, nicht nach vorn.' },
    ],
    source: { ...AOK, related: true },
  },
  bird_dog: {
    move: { poses: range(0, 1, 6).map(kneel), focus: 'hip', grip: FLAT_ON_FLOOR, farGrip: OPEN, blocks: [], tempo: [1500, 900, 1500, 400] },
    steps: [
      'Geh auf Hände und Knie. Die Hände stehen unter den Schultern, die Knie unter der Hüfte.',
      'Spann den Bauch an und streck langsam ein Bein nach hinten und den Arm der anderen Seite nach vorn.',
      'Geh ruhig zurück und wechsel die Seite.',
    ],
    cue: 'Auf deinem Rücken steht ein Glas Wasser.',
    mistake: 'Der untere Rücken hängt durch, weil das Bein zu hoch steigt.',
    checks: [
      { question: 'Blieb das Becken ruhig?', tip: 'Heb Arm und Bein nur halb so hoch oder streck erst nur das Bein.' },
      { question: 'War der Nacken lang, der Blick am Boden?', tip: 'Such dir einen Punkt zwischen den Händen und schau ihn die ganze Zeit an.' },
    ],
    source: ace('resources/everyone/exercise-library/14/bird-dog'),
  },
  db_row: {
    move: {
      poses: [rowPose(at(139, 157)), rowPose(at(132, 143)), rowPose(at(120, 131))],
      focus: 'elbow', grip: FIST, farGrip: FLAT_ON_FLOOR, dumbbell: 90, tempo: [1200, 400, 1500, 400],
      blocks: [
        { look: 'metal', x: 148, y: 160, width: 5, height: 40 }, { look: 'metal', x: 212, y: 160, width: 5, height: 40 },
        { look: 'pad', x: 140, y: 154, width: 84, height: 8 },
      ],
    },
    steps: [
      'Stütz eine Hand auf einer Bank oder einem festen Stuhl ab. Der Rücken ist gerade, die Hantel hängt am langen Arm.',
      'Zieh die Hantel Richtung Hüfte. Der Ellenbogen bleibt nah am Körper.',
      'Lass sie langsam wieder sinken. Nach dem Satz ist die andere Seite dran.',
    ],
    cue: 'Zieh den Ellenbogen in die Hosentasche.',
    mistake: 'Du drehst den Oberkörper mit, um die Hantel höher zu bekommen.',
    checks: [
      { question: 'Zeigte die Brust die ganze Zeit zum Boden?', tip: 'Zieh nur so hoch, wie der Oberkörper ruhig bleibt.' },
      { question: 'War der Rücken gerade?', tip: 'Schieb den Po etwas zurück und spann den Bauch an.' },
    ],
    source: ace('resources/everyone/exercise-library/126/single-arm-row'),
  },
  db_bent_row: {
    move: { poses: range(181, 258, 6).map(bentRow), focus: 'elbow', grip: FIST, dumbbell: 90, blocks: [], tempo: [1200, 400, 1600, 400] },
    steps: [
      'Stell dich schulterbreit hin, beug die Knie leicht und schieb den Po zurück. Der Rücken ist gerade, die Hanteln hängen an langen Armen.',
      'Zieh beide Hanteln Richtung Bauch. Die Ellenbogen gehen nah am Körper nach hinten.',
      'Lass sie langsam wieder sinken. Der Oberkörper bleibt, wo er ist.',
    ],
    cue: 'Der Rücken bleibt flach wie ein Tisch.',
    mistake: 'Du richtest dich bei jedem Ziehen ein Stück auf.',
    checks: [
      { question: 'War der untere Rücken gerade und ohne Ziehen?', tip: 'Beug die Knie mehr oder nimm die Variante mit einem Arm, bei der du dich abstützt.' },
      { question: 'Haben die Ellenbogen gezogen und nicht die Hände?', tip: 'Stell dir vor, deine Hände sind nur Haken.' },
    ],
    source: { name: 'American Council on Exercise', url: 'https://www.acefitness.org/resources/everyone/blog/5241/4-upper-body-movements-for-beginners/' },
  },
  seated_row: {
    move: {
      poses: [
        pose({ foot: at(150, 166), toe: 75, hip: at(80, 152), torso: 10, neck: -6, hand: at(141, 112) }),
        pose({ foot: at(150, 166), toe: 75, hip: at(80, 152), torso: -4, neck: 4, hand: at(95, 124) }),
      ],
      focus: 'elbow', grip: FIST, cable: at(200, 118), tempo: [1200, 500, 1700, 300],
      blocks: [
        { look: 'metal', x: 74, y: 172, width: 9, height: 28 }, { look: 'metal', x: 74, y: 188, width: 130, height: 6 },
        { look: 'pad', x: 48, y: 164, width: 64, height: 10 }, { look: 'metal', x: 158, y: 142, width: 6, height: 50 },
      ],
    },
    steps: [
      'Setz dich aufrecht hin, die Knie sind leicht gebeugt. Nimm den Griff mit langen Armen.',
      'Zieh den Griff zum Bauch. Die Ellenbogen gehen nah am Körper nach hinten.',
      'Halt kurz und streck die Arme langsam wieder.',
    ],
    cue: 'Zieh mit den Ellenbogen, der Rücken bleibt ruhig.',
    mistake: 'Du schaukelst mit dem Oberkörper vor und zurück.',
    checks: [
      { question: 'Blieb der Oberkörper ruhig?', tip: 'Nimm weniger Gewicht, bis es ohne Schaukeln geht.' },
      { question: 'Blieben die Schultern unten?', tip: 'Zieh die Schulterblätter zuerst nach hinten unten, dann erst die Arme.' },
    ],
    source: ace('resources/everyone/exercise-library/48/seated-row'),
  },
};
