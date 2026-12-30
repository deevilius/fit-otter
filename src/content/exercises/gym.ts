import { along, BONE, pose, type Point, type Pose } from '../../lib/figure';
import { armAt, at, FIST, FLAT_ON_FLOOR, HAND_DOWN, hipFromShoulder, KNEE_DOWN, LYING, metal, onBody, pad, plankOnFeet, post, range, shoulderOf, straightLeg } from './poses';
import { ace, nasm, type Guide, type Source } from './types';

const muscleAndStrength = (page: string): Source => ({ name: 'Muscle & Strength', url: `https://www.muscleandstrength.com/exercises/${page}` });

/** Der Fußballen bleibt stehen, die Ferse hebt sich um `degrees`. */
const heelUp = (ball: Point, degrees: number) => ({ foot: along(ball, 270 + degrees, BONE.foot), toe: -degrees });

// Rückenlage auf der Bank. Der Unterarm bleibt senkrecht.
const BENCH_HIP = at(128, 144);
const press = (upper: number): Pose => pose({ hip: BENCH_HIP, torso: -90, foot: at(176), hand: armAt(shoulderOf(BENCH_HIP, -90), upper, 0) });
const BENCH = [post(44, 160), post(122, 160), pad(32, 157, 108, 9)];

const INCLINE_HIP = at(106, 148);
const incline = (upper: number): Pose => pose({ hip: INCLINE_HIP, torso: -48, neck: 6, foot: at(156), hand: armAt(shoulderOf(INCLINE_HIP, -48), upper, 0) });

// Von vorn gesehen, beide Seiten gleich.
const FRONT = { hip: at(120, 109.2), torso: 0, foot: at(131) };
const FRONT_SHOULDER = at(136, 57.2);
const front = (upper: number, forearm: number): Pose => pose({ ...FRONT, hand: armAt(FRONT_SHOULDER, upper, forearm) });

/** An der Stange hängend. Der Körper steigt um `up`. */
const hang = (up: number): Pose => pose({
  hip: at(113 - up * 0.1, 138 - up), torso: -3, neck: -4, hand: at(121, 34), foot: at(82 - up * 0.1, 178 - up), toe: -60,
});

const machineRow = (hand: Point): Pose => pose({ hip: at(85, 146), torso: 5, neck: -3, foot: at(128), hand });

const ROW_HIP = at(87, 118);
const barbellRow = (upper: number): Pose => pose({ foot: at(110), hip: ROW_HIP, torso: 62, neck: -8, hand: armAt(shoulderOf(ROW_HIP, 62), upper, 178) });

const military = (hand: Point): Pose => pose({ hip: at(109, 109.1), torso: 0, foot: at(110), hand });

/** Die Stange liegt oben auf dem Rücken und wandert mit den Schultern. */
const backSquat = (hip: Point, torso: number, neck: number): Pose => pose({ foot: at(110), hip, torso, neck, hand: onBody(hip, torso, 53, 5) });

const thrust = (torso: number): Pose => {
  const hip = hipFromShoulder(at(62, 148), torso);
  return pose({ hip, torso, neck: 12, foot: at(152), hand: onBody(hip, torso, 7, 13) });
};

const calf = (degrees: number): Pose => {
  const { foot, toe } = heelUp(at(125, 181), degrees);
  const hip = straightLeg(foot, 0);
  const shoulder = shoulderOf(hip, 1);
  return pose({ foot, toe, hip, torso: 1, hand: { x: shoulder.x + 17, y: shoulder.y + 1 } });
};

const KNEELING = at(92, KNEE_DOWN - 42);
/** Die Hände bleiben neben dem Kopf, die Hüfte bleibt stehen. */
const kneelingCrunch = (torso: number): Pose => pose({
  hip: KNEELING, torso, neck: torso * 0.25, foot: at(50, KNEE_DOWN), toe: -165, hand: onBody(KNEELING, torso, 70, 18),
});

const SLIDE_SHOULDER = at(48, LYING);
const slide = (foot: number): Pose => {
  const hip = hipFromShoulder(SLIDE_SHOULDER, -107);
  return pose({ hip, torso: -107, neck: 17, hand: at(98, 194), foot: at(foot, 190), toe: 62 });
};

const pike = (hip: Point, torso: number): Pose => pose({ foot: at(66, 184), toe: -60, hip, torso, neck: 8, hand: at(162, HAND_DOWN) });

const RAISE_HIP = at(112, LYING);
/** Gestreckte Beine, 90 Grad liegt am Boden, 0 zeigt zur Decke. */
const legs = (degrees: number): Pose => pose({ hip: RAISE_HIP, torso: -90, hand: at(111, 194), foot: straightLeg(RAISE_HIP, degrees), toe: 170 - degrees });

const DOWN_UP: [number, number, number, number] = [1700, 300, 1300, 500];
const UP_DOWN: [number, number, number, number] = [1300, 400, 1800, 400];

/** Übungen für alle, die schon etwas Erfahrung haben, viele davon mit Langhantel oder Kabelzug. */
export const GYM: Record<string, Guide> = {
  bench_press: {
    move: { poses: range(6, 118, 7).map(press), focus: 'elbow', grip: FIST, barbell: 15, blocks: BENCH, tempo: DOWN_UP },
    steps: [
      'Leg dich so auf die Bank, dass die Augen unter der Stange sind. Stell Ablagen knapp unter Brusthöhe ein oder bitte jemanden, dich zu sichern. Greif etwas weiter als schulterbreit.',
      'Zieh die Schulterblätter zusammen und senk die Stange langsam zur unteren Brust.',
      'Drück sie wieder hoch, bis die Arme fast gestreckt sind. Die Füße bleiben fest am Boden.',
    ],
    cue: 'Schulterblätter in die Bank, Füße in den Boden.',
    mistake: 'Die Ellenbogen stehen weit ab, das belastet die Schultern.',
    checks: [
      { question: 'War jemand da oder waren Sicherungen eingestellt?', tip: 'Stell Ablagen knapp unter Brusthöhe ein oder bitte jemanden, neben dir zu stehen.' },
      { question: 'Kam die Stange ruhig bis zur Brust?', tip: 'Nimm weniger Gewicht und lass sie nicht auf der Brust abprallen.' },
    ],
    source: muscleAndStrength('barbell-bench-press.html'),
  },
  db_bench_press: {
    move: { poses: range(6, 122, 7).map(press), focus: 'elbow', grip: FIST, dumbbell: 'end', blocks: BENCH, tempo: DOWN_UP },
    steps: [
      'Setz dich auf die Bank, die Hanteln stehen auf den Oberschenkeln. Leg dich zurück und nimm sie dabei mit.',
      'Senk beide Hanteln langsam neben die Brust. Die Unterarme bleiben senkrecht.',
      'Drück sie wieder hoch, bis die Arme fast gestreckt sind.',
    ],
    cue: 'Die Hanteln bleiben über den Ellenbogen.',
    mistake: 'Du lässt die Hanteln zu weit nach außen kippen.',
    checks: [
      { question: 'Blieben die Schulterblätter auf der Bank?', tip: 'Zieh sie vor dem ersten Mal zusammen und halt sie dort.' },
      { question: 'Gingen beide Arme gleich schnell?', tip: 'Nimm leichtere Hanteln und richte dich nach der schwächeren Seite.' },
    ],
    source: ace('resources/everyone/exercise-library/19/chest-press'),
  },
  incline_db_press: {
    move: {
      poses: range(6, 122, 7).map(incline), focus: 'elbow', grip: FIST, dumbbell: 'end', tempo: DOWN_UP,
      blocks: [post(70, 150), post(118, 166), metal(70, 170, 52, 5), pad(73, 98, 9, 72, -48), pad(92, 161, 36, 8)],
    },
    steps: [
      'Stell die Lehne etwa halb schräg, 30 bis 45 Grad. Setz dich hin und halt die Hanteln neben der oberen Brust.',
      'Drück beide Hanteln senkrecht nach oben, bis die Arme fast gestreckt sind.',
      'Senk sie langsam wieder neben die Brust.',
    ],
    cue: 'Drück zur Decke, nicht nach vorn.',
    mistake: 'Die Lehne steht zu steil, dann arbeiten fast nur die Schultern.',
    checks: [
      { question: 'Hast du es oben in der Brust gespürt?', tip: 'Stell die Lehne flacher und zieh die Schulterblätter nach hinten.' },
      { question: 'Blieb der untere Rücken an der Lehne?', tip: 'Stell die Füße fester auf und nimm leichtere Hanteln.' },
    ],
    source: muscleAndStrength('incline-dumbbell-bench-press.html'),
  },
  cable_fly: {
    move: {
      poses: [front(82, 86), pose({ ...FRONT, hand: at(176, 78) }), pose({ ...FRONT, hand: at(154, 86) }), pose({ ...FRONT, hand: at(128, 87) })], front: 1, focus: 'shoulder', grip: FIST, cable: at(222, 34), tempo: [1500, 500, 1900, 400],
      blocks: [post(220, 28), post(15, 28), metal(214, 28, 16, 12), metal(10, 28, 16, 12)],
    },
    steps: [
      'Stell beide Rollen über Schulterhöhe. Nimm die Griffe, geh einen Schritt nach vorn und beug die Ellenbogen leicht.',
      'Führ die Hände im weiten Bogen vor der Brust zusammen.',
      'Lass sie langsam wieder auseinander, bis du eine leichte Dehnung in der Brust spürst.',
    ],
    cue: 'Als würdest du einen dicken Baum umarmen.',
    mistake: 'Du beugst die Arme stark und machst ein Drücken daraus.',
    checks: [
      { question: 'Blieben die Ellenbogen gleich stark gebeugt?', tip: 'Nimm weniger Gewicht. Die Bewegung kommt nur aus der Schulter.' },
      { question: 'War die Schulter vorn ohne Ziehen?', tip: 'Lass die Arme nur so weit auseinander, wie du die Hände noch siehst.' },
    ],
    source: { ...nasm('cable-crossover'), related: true },
  },
  pull_up: {
    move: {
      poses: range(0, 41, 7).map(hang), focus: 'elbow', headroom: 10, grip: FIST, tempo: [1500, 400, 2000, 600],
      blocks: [post(196, 30), metal(114, 27, 87, 6)],
    },
    steps: [
      'Greif die Stange etwas weiter als schulterbreit, die Handflächen zeigen nach vorn. Häng dich mit langen Armen hin.',
      'Zieh zuerst die Schulterblätter nach unten, dann die Ellenbogen Richtung Rippen, bis das Kinn über der Stange ist.',
      'Lass dich langsam wieder ab, bis die Arme lang sind.',
    ],
    cue: 'Zieh die Ellenbogen in die Hosentaschen.',
    mistake: 'Du holst mit den Beinen Schwung.',
    checks: [
      { question: 'Ging es ohne Schwung?', tip: 'Überkreuz die Füße und spann Bauch und Po an. Ein Band unter den Knien hilft beim Hochziehen.' },
      { question: 'Konntest du dich langsam ablassen?', tip: 'Üb erst nur das Ablassen: Steig auf einen Hocker und lass dich fünf Sekunden lang sinken.' },
    ],
    source: ace('resources/everyone/exercise-library/191/pull-ups'),
  },
  row_machine: {
    move: {
      poses: [machineRow(at(140, 104)), machineRow(at(125, 108)), machineRow(at(110, 111))], focus: 'elbow', grip: FIST, tempo: [1300, 500, 1800, 400],
      lever: { end: 'grip', pivot: at(150, 36) },
      blocks: [post(176, 32), metal(146, 32, 35, 5), metal(114, 128, 64, 5), post(80, 160), pad(62, 157, 46, 8), pad(105, 94, 9, 42)],
    },
    steps: [
      'Stell den Sitz so ein, dass die Griffe auf Höhe der unteren Brust sind. Die Brust liegt am Polster.',
      'Zieh die Griffe nach hinten. Die Ellenbogen gehen nah am Körper vorbei, die Schulterblätter zusammen.',
      'Halt kurz und streck die Arme langsam wieder.',
    ],
    cue: 'Die Brust bleibt am Polster.',
    mistake: 'Du lehnst dich zurück und ziehst mit dem Oberkörper.',
    checks: [
      { question: 'Blieb die Brust die ganze Zeit am Polster?', tip: 'Nimm weniger Gewicht, bis es ohne Zurücklehnen geht.' },
      { question: 'Blieben die Schultern unten?', tip: 'Zieh zuerst die Schulterblätter nach hinten unten, dann erst die Arme.' },
    ],
    source: ace('resources/everyone/exercise-library/168/seated-row'),
  },
  barbell_row: {
    move: { poses: range(181, 254, 6).map(barbellRow), focus: 'elbow', grip: FIST, barbell: 17, blocks: [], tempo: [1200, 400, 1700, 400] },
    steps: [
      'Greif die Stange etwas weiter als schulterbreit. Schieb den Po zurück und beug dich mit geradem Rücken vor, die Knie sind leicht gebeugt.',
      'Zieh die Stange zum Bauchnabel. Die Ellenbogen gehen nah am Körper nach hinten.',
      'Lass sie langsam wieder sinken. Der Oberkörper bleibt, wo er ist.',
    ],
    cue: 'Der Rücken bleibt flach wie ein Tisch.',
    mistake: 'Du richtest dich bei jedem Zug auf und holst Schwung.',
    checks: [
      { question: 'War der untere Rücken gerade und ohne Ziehen?', tip: 'Nimm weniger Gewicht oder rudere am Gerät mit Brustpolster.' },
      { question: 'Blieb der Oberkörper ruhig?', tip: 'Spann den Bauch vor jedem Zug an und halt unten kurz still.' },
    ],
    source: { name: 'American Council on Exercise', url: 'https://www.acefitness.org/resources/pros/expert-articles/3802/ace-total-body-barbell-workout/' },
  },
  overhead_press: {
    move: { poses: [military(at(124, 55)), military(at(127, 33)), military(at(113, 4))], focus: 'elbow', grip: FIST, barbell: 14, headroom: 30, blocks: [], tempo: UP_DOWN },
    steps: [
      'Stell dich hüftbreit hin. Die Stange liegt vorn auf Schulterhöhe in den Händen, die Unterarme sind senkrecht.',
      'Spann Bauch und Po an und drück die Stange nah am Gesicht vorbei nach oben.',
      'Senk sie langsam wieder auf Schulterhöhe.',
    ],
    cue: 'Po fest, Rippen unten, dann drücken.',
    mistake: 'Du lehnst dich zurück und gehst ins Hohlkreuz.',
    checks: [
      { question: 'Blieb der Rücken gerade?', tip: 'Nimm weniger Gewicht und spann den Po an, bevor du drückst.' },
      { question: 'War die Stange oben über dem Kopf und nicht davor?', tip: 'Schieb den Kopf leicht nach vorn, sobald die Stange an der Stirn vorbei ist.' },
    ],
    source: muscleAndStrength('military-press.html'),
  },
  lateral_raise: {
    move: { poses: range(172, 93, 7).map((d) => front(d, d - 3)), front: -1, focus: 'shoulder', grip: FIST, dumbbell: 'end', blocks: [], tempo: [1400, 400, 1800, 400] },
    steps: [
      'Stell dich hüftbreit hin, die Hanteln hängen neben dir. Die Ellenbogen sind ganz leicht gebeugt.',
      'Heb beide Arme zur Seite, höchstens bis auf Schulterhöhe.',
      'Lass die Hanteln langsam wieder sinken.',
    ],
    cue: 'Führ mit den Ellenbogen, nicht mit den Händen.',
    mistake: 'Du ziehst die Schultern zu den Ohren und holst Schwung.',
    checks: [
      { question: 'Blieben die Schultern weg von den Ohren?', tip: 'Zieh sie vor dem Heben nach unten und nimm leichtere Hanteln.' },
      { question: 'Konntest du die Hanteln langsam senken?', tip: 'Zähl beim Senken bis drei. Klappt das nicht, sind sie zu schwer.' },
    ],
    source: ace('resources/everyone/exercise-library/26/lateral-raise'),
  },
  face_pull: {
    move: { poses: range(0, 1, 6).map((t) => front(128 - 36 * t, -28 + 26 * t)), front: -1, focus: 'elbow', grip: FIST, cable: at(120, 46), blocks: [], tempo: [1300, 600, 1700, 400] },
    steps: [
      'Stell die Rolle auf Gesichtshöhe und nimm das Seil mit beiden Händen. Geh zurück, bis die Arme lang sind.',
      'Zieh das Seil Richtung Gesicht und die Hände dabei auseinander. Die Ellenbogen gehen hoch und nach außen.',
      'Halt kurz und streck die Arme langsam wieder nach vorn.',
    ],
    cue: 'Zieh das Seil auseinander, bis die Hände neben den Ohren sind.',
    mistake: 'Das Gewicht ist zu schwer und du lehnst dich nach hinten.',
    checks: [
      { question: 'Waren die Ellenbogen auf Schulterhöhe?', tip: 'Heb die Ellenbogen bewusst an und nimm weniger Gewicht.' },
      { question: 'Hast du es hinten an den Schultern gespürt?', tip: 'Halt am Ende zwei Sekunden und drück die Schulterblätter zusammen.' },
    ],
    source: nasm('face-pull'),
  },
  squat: {
    move: {
      poses: [backSquat(at(108, 110), 4, 0), backSquat(at(97, 130), 22, -10), backSquat(at(84, 152), 38, -20)],
      focus: 'knee', grip: FIST, barbell: 16, blocks: [], tempo: [1900, 300, 1400, 600],
    },
    steps: [
      'Stell die Sicherungen im Gestell knapp unter deine tiefste Position. Die Stange liegt oben auf dem Rücken, nicht auf dem Nacken. Heb sie heraus und geh einen Schritt zurück.',
      'Spann den Bauch an, schieb den Po zurück und beug die Knie, bis die Oberschenkel etwa waagerecht sind.',
      'Drück dich über die ganzen Füße wieder hoch.',
    ],
    cue: 'Brust raus, Knie in Richtung der Zehen.',
    mistake: 'Die Fersen heben ab oder der untere Rücken wird rund.',
    checks: [
      { question: 'Waren die Sicherungen im Gestell eingestellt?', tip: 'Stell sie knapp unter deine tiefste Position, dann kannst du die Stange dort ablegen.' },
      { question: 'Blieben Fersen am Boden und Rücken gerade?', tip: 'Geh weniger tief und nimm weniger Gewicht. Fang ruhig mit der leeren Stange an.' },
    ],
    source: ace('resources/everyone/exercise-library/11/back-squat'),
  },
  deadlift: {
    move: {
      poses: [
        pose({ foot: at(110), hip: at(80, 146), torso: 60, neck: -14, hand: at(122, 172) }), pose({ foot: at(110), hip: at(88, 128), torso: 45, neck: -10, hand: at(122, 143) }),
        pose({ foot: at(110), hip: at(100, 114), torso: 21, neck: -4, hand: at(121, 117) }), pose({ foot: at(110), hip: at(109, 109.1), torso: 2, hand: at(119, 110) }),
      ],
      focus: 'hip', grip: FIST, barbell: 22, blocks: [], tempo: [1600, 500, 1800, 600],
    },
    steps: [
      'Stell dich hüftbreit hin, die Stange steht über der Mitte der Füße. Beug dich mit geradem Rücken hinunter und greif sie knapp außerhalb der Beine.',
      'Spann den Bauch an und drück den Boden weg. Die Stange bleibt nah an den Beinen.',
      'Steh aufrecht. Dann schieb den Po zurück und setz die Stange kontrolliert ab.',
    ],
    cue: 'Drück den Boden weg, statt an der Stange zu reißen.',
    mistake: 'Der Rücken wird beim Anheben rund.',
    checks: [
      { question: 'Blieb der Rücken vom Boden bis oben gerade?', tip: 'Nimm weniger Gewicht oder stell die Stange etwas erhöht auf.' },
      { question: 'Blieb die Stange nah an den Beinen?', tip: 'Zieh die Schulterblätter nach unten, als wolltest du etwas unter den Achseln festhalten.' },
    ],
    source: ace('resources/everyone/exercise-library/6/deadlift'),
  },
  romanian_deadlift: {
    move: {
      poses: [
        pose({ foot: at(110), hip: at(109, 109.1), torso: 3, hand: at(119, 109) }), pose({ foot: at(110), hip: at(97, 112), torso: 34, neck: -4, hand: at(123, 119) }),
        pose({ foot: at(110), hip: at(85, 118), torso: 66, neck: -8, hand: at(125, 148) }),
      ],
      focus: 'hip', grip: FIST, barbell: 17, blocks: [], tempo: [1800, 400, 1300, 500],
    },
    steps: [
      'Stell dich hüftbreit hin und halt die Stange vor den Oberschenkeln. Die Knie sind leicht gebeugt.',
      'Schieb den Po weit nach hinten und lass die Stange an den Beinen entlang sinken, bis es hinten im Oberschenkel zieht.',
      'Schieb die Hüfte wieder nach vorn, bis du aufrecht stehst.',
    ],
    cue: 'Der Po geht zurück, nicht die Stange nach unten.',
    mistake: 'Du beugst die Knie stark und machst eine Kniebeuge daraus.',
    checks: [
      { question: 'Blieb der Rücken lang?', tip: 'Geh nur bis knapp unters Knie. Die Stange muss den Boden nicht berühren.' },
      { question: 'Hast du hinten im Oberschenkel ein Ziehen gespürt?', tip: 'Beug die Knie weniger und schieb den Po weiter zurück.' },
    ],
    source: ace('resources/everyone/exercise-library/317/romanian-deadlift'),
  },
  hip_thrust: {
    move: {
      poses: range(-64, -91, 5).map(thrust), focus: 'hip', grip: FIST, barbell: 15, tempo: [1300, 700, 1600, 400],
      blocks: [post(24, 166), post(58, 166), pad(16, 161, 54, 9)],
    },
    steps: [
      'Setz dich mit dem oberen Rücken an eine Bank, die nicht wegrutscht. Roll die Stange mit einem Polster über die Hüfte und stell die Füße flach auf.',
      'Drück die Fersen in den Boden und heb die Hüfte, bis Knie, Hüfte und Schultern eine Linie bilden.',
      'Halt kurz und senk die Hüfte langsam wieder.',
    ],
    cue: 'Kinn zur Brust, Po oben fest zusammen.',
    mistake: 'Du drückst oben ins Hohlkreuz statt aus dem Po.',
    checks: [
      { question: 'Standen die Unterschenkel oben senkrecht?', tip: 'Stell die Füße näher heran oder weiter weg, bis es passt.' },
      { question: 'Stand die Bank fest?', tip: 'Schieb sie gegen eine Wand, damit sie nicht wegrutscht.' },
    ],
    source: muscleAndStrength('barbell-hip-thrust'),
  },
  calf_raise: {
    move: {
      poses: range(-14, 32, 5).map(calf), focus: 'hip', headroom: 24, grip: FIST, tempo: [1100, 700, 1800, 500],
      lever: { end: 'grip', pivot: at(184, 66) }, blocks: [post(182, 30), metal(116, 189, 66, 11)],
    },
    steps: [
      'Stell die Fußballen auf die Stufe, die Fersen sind frei. Die Polster liegen auf den Schultern, die Beine sind fast gestreckt.',
      'Drück dich langsam so hoch wie möglich auf die Zehenspitzen.',
      'Halt kurz und senk die Fersen langsam, bis es in der Wade leicht zieht.',
    ],
    cue: 'Ganz hoch, kurz halten, ganz langsam runter.',
    mistake: 'Du wippst mit Schwung und machst nur halbe Wege.',
    checks: [
      { question: 'Hast du oben kurz gehalten?', tip: 'Zähl oben bis zwei. Klappt das nicht, nimm weniger Gewicht.' },
      { question: 'Blieben die Knie ruhig?', tip: 'Beug sie ganz leicht und halt sie dann so.' },
    ],
    source: ace('resources/everyone/exercise-library/51/calf-raises'),
  },
  cable_crunch: {
    move: { poses: range(6, 66, 7).map(kneelingCrunch), focus: 'belly', grip: FIST, cable: at(172, 30), tempo: [1400, 500, 1800, 400], blocks: [metal(166, 18, 42, 5), metal(203, 18, 5, 26)] },
    steps: [
      'Stell die Rolle nach oben, knie dich davor und halt das Seil neben dem Kopf.',
      'Atme aus und roll die Rippen Richtung Becken. Die Hüfte bleibt, wo sie ist.',
      'Komm langsam wieder hoch, ohne dass das Gewicht aufsetzt.',
    ],
    cue: 'Roll dich ein wie eine Katze.',
    mistake: 'Du ziehst mit den Armen oder setzt dich nach hinten.',
    checks: [
      { question: 'Blieb die Hüfte an derselben Stelle?', tip: 'Spann den Po an und nimm weniger Gewicht.' },
      { question: 'Blieben die Hände neben dem Kopf?', tip: 'Stell dir vor, deine Hände sind dort festgeklebt.' },
    ],
    source: { ...muscleAndStrength('standing-cable-crunch.html'), related: true },
  },
  lunge: {
    move: {
      poses: [
        pose({ hip: at(87, 111), torso: 2, foot: at(85), hand: at(90, 111) }),
        pose({ hip: at(103, 113), torso: 3, foot: at(124, 184), toe: 4, farFoot: at(86, 190), farToe: -14, hand: at(107, 114) }),
        pose({ hip: at(118, 126), torso: 4, foot: at(160), farFoot: at(89, 184), farToe: -36, hand: at(123, 127) }),
        pose({ hip: at(127, 143), torso: 5, foot: at(163), farFoot: at(91, 181), farToe: -52, hand: at(133, 144) }),
      ],
      focus: 'knee', grip: FIST, dumbbell: 90, blocks: [], tempo: [1700, 300, 1500, 500],
    },
    steps: [
      'Stell dich hüftbreit hin, die Hanteln hängen neben dir.',
      'Mach einen großen Schritt nach vorn und senk das hintere Knie, bis es knapp über dem Boden ist.',
      'Drück dich mit dem vorderen Fuß zurück in den Stand. Wechsle bei jedem Schritt die Seite, jeder Schritt zählt.',
    ],
    cue: 'Der Oberkörper bleibt aufrecht, das Knie geht nach unten.',
    mistake: 'Der Schritt ist zu kurz, dann hebt die vordere Ferse ab.',
    checks: [
      { question: 'Blieb die vordere Ferse am Boden?', tip: 'Mach den Schritt etwas größer.' },
      { question: 'Standest du sicher, ohne zu wackeln?', tip: 'Setz den Fuß hüftbreit nach vorn und üb erst einmal ohne Hanteln.' },
    ],
    source: ace('education-and-resources/lifestyle/exercise-library/94/forward-lunge'),
  },
  leg_curl_slide: {
    move: { poses: range(178, 128, 6).map(slide), focus: 'knee', grip: FLAT_ON_FLOOR, blocks: [], tempo: [1500, 400, 2000, 400] },
    steps: [
      'Leg dich auf glattem Boden auf den Rücken, die Fersen stehen auf einem Handtuch. Heb den Po an.',
      'Lass die Fersen langsam nach vorn rutschen, bis die Beine fast gestreckt sind. Der Po bleibt oben.',
      'Zieh die Fersen wieder Richtung Po.',
    ],
    cue: 'Die Hüfte bleibt oben, nur die Fersen gleiten.',
    mistake: 'Der Po sinkt ab, sobald die Beine lang werden.',
    checks: [
      { question: 'Blieb der Po die ganze Zeit oben?', tip: 'Lass die Fersen nur halb so weit rutschen.' },
      { question: 'Ging es ohne Krampf hinten im Oberschenkel?', tip: 'Mach eine Pause und dehn kurz. Fang mit wenigen Wiederholungen an.' },
    ],
    source: muscleAndStrength('valslide-leg-curl'),
  },
  pike_push_up: {
    move: { poses: [pike(at(108, 113), 125), pike(at(113, 117), 133), pike(at(119, 121), 142)], focus: 'elbow', grip: FLAT_ON_FLOOR, blocks: [], tempo: DOWN_UP },
    steps: [
      'Geh in den Liegestütz und lauf mit den Füßen nach vorn, bis der Po hoch in der Luft ist. Dein Körper bildet ein umgedrehtes V.',
      'Beug die Arme und senk den Kopf schräg nach vorn Richtung Boden.',
      'Drück dich wieder hoch. Der Po bleibt dabei oben.',
    ],
    cue: 'Der Po bleibt der höchste Punkt.',
    mistake: 'Die Hüfte sinkt ab und es wird ein normaler Liegestütz.',
    checks: [
      { question: 'Blieb der Po oben?', tip: 'Stell die Füße näher an die Hände. Die Knie dürfen leicht gebeugt sein.' },
      { question: 'Konntest du den Kopf langsam senken?', tip: 'Geh nur halb so tief oder stütz die Hände auf eine feste Bank.' },
    ],
    source: nasm('pike-push-up'),
  },
  narrow_push_up: {
    move: { poses: range(72.5, 86, 8).map((degrees) => plankOnFeet(at(35, 183), at(158, HAND_DOWN), degrees, -80)), focus: 'elbow', grip: FLAT_ON_FLOOR, blocks: [], tempo: DOWN_UP },
    steps: [
      'Geh in den Liegestütz. Die Hände stehen eng unter der Brust, etwa eine Handbreit auseinander.',
      'Senk den ganzen Körper am Stück. Die Ellenbogen streifen an den Rippen entlang.',
      'Drück dich wieder hoch, bis die Arme fast gestreckt sind.',
    ],
    cue: 'Die Ellenbogen bleiben an den Rippen.',
    mistake: 'Die Ellenbogen gehen nach außen, dann arbeitet vor allem die Brust.',
    checks: [
      { question: 'Waren die Handgelenke schmerzfrei?', tip: 'Stell die Hände etwas weiter auseinander und dreh die Finger leicht nach außen.' },
      { question: 'Blieb der Körper gerade?', tip: 'Geh auf die Knie, dann wird es leichter und die Linie hält.' },
    ],
    source: muscleAndStrength('close-grip-push-up.html'),
  },
  leg_raise: {
    move: { poses: range(84, 6, 8).map(legs), focus: 'belly', grip: FLAT_ON_FLOOR, blocks: [], tempo: [1500, 300, 2000, 400] },
    steps: [
      'Leg dich auf den Rücken, die Beine sind lang. Die Hände liegen neben dem Po oder darunter.',
      'Drück den unteren Rücken in den Boden und heb beide Beine, bis sie zur Decke zeigen.',
      'Senk sie langsam, aber nur so weit, wie der Rücken am Boden bleibt.',
    ],
    cue: 'Der untere Rücken klebt am Boden.',
    mistake: 'Der Rücken geht ins Hohlkreuz, wenn die Beine tief sind.',
    checks: [
      { question: 'Blieb der untere Rücken am Boden?', tip: 'Senk die Beine nur halb oder beug die Knie.' },
      { question: 'Ging es ohne Schwung?', tip: 'Zähl beim Senken bis drei und halt oben kurz an.' },
    ],
    source: muscleAndStrength('lying-floor-leg-raise.html'),
  },
};
