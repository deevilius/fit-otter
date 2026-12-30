import { FLOOR, pose, type Pose } from '../../lib/figure';
import { armAt, at, CHAIR, FIST, FLAT_ON_FLOOR, HAND_DOWN, KNEE_DOWN, LYING, plankOnFeet, plankOnKnees, range } from './poses';
import { ace, nasm, NHS, type Guide } from './types';

const DOWN_UP: [number, number, number, number] = [1500, 300, 1200, 500];

/** Rückenlage. Der Oberarm hebt sich vom Boden, der Unterarm bleibt senkrecht. */
const floorPress = (upper: number): Pose => pose({ hip: at(122, LYING), torso: -90, foot: at(162), hand: armAt(at(70, LYING), upper, 0) });

export const PUSH: Record<string, Guide> = {
  wall_push_up: {
    move: {
      poses: range(16, 26, 6).map((degrees) => plankOnFeet(at(100), at(187, 74), degrees, 0)),
      focus: 'elbow', grip: { kind: 'flat', fingers: 0 }, blocks: [{ look: 'wall', x: 192, y: 16, width: 30, height: FLOOR - 16 }], tempo: DOWN_UP,
    },
    steps: [
      'Stell dich eine Armlänge vor die Wand. Die Hände liegen flach auf Brusthöhe.',
      'Beug die Arme langsam, bis die Brust nah an der Wand ist. Die Ellenbogen bleiben nah am Körper.',
      'Drück dich ruhig zurück, bis die Arme fast gestreckt sind.',
    ],
    cue: 'Mach dich steif wie ein Brett.',
    mistake: 'Der Po bleibt hinten oder der Bauch hängt durch. Dann bewegt sich nur der Kopf zur Wand.',
    checks: [
      { question: 'Blieb dein Körper von Kopf bis Ferse gerade?', tip: 'Spann Bauch und Po an, bevor du dich zur Wand senkst.' },
      { question: 'Blieben die Schultern weg von den Ohren?', tip: 'Zieh die Schultern vor jeder Wiederholung bewusst nach unten.' },
    ],
    source: NHS,
  },
  table_push_up: {
    move: {
      poses: range(42, 53, 6).map((degrees) => plankOnFeet(at(40, 188), at(170, 121), degrees, -35)),
      focus: 'elbow', grip: FLAT_ON_FLOOR, tempo: DOWN_UP,
      blocks: [
        { look: 'metal', x: 172, y: 130, width: 5, height: FLOOR - 130 }, { look: 'metal', x: 215, y: 130, width: 5, height: FLOOR - 130 },
        { look: 'pad', x: 160, y: 126, width: 66, height: 7 },
      ],
    },
    steps: [
      'Nimm einen schweren Tisch, der nicht wegrutscht. Die Hände liegen etwas weiter als schulterbreit an der Kante.',
      'Geh mit den Füßen zurück, bis dein Körper eine schräge Linie bildet.',
      'Senk die Brust langsam zur Kante und drück dich wieder hoch.',
    ],
    cue: 'Kopf, Po und Fersen bilden eine Linie.',
    mistake: 'Die Hüfte sackt durch, weil der Bauch locker ist.',
    checks: [
      { question: 'Steht der Tisch fest und rutscht nicht?', tip: 'Schieb ihn gegen eine Wand. Geht das nicht, nimm die Küchenzeile.' },
      { question: 'Blieb die Hüfte auf einer Linie mit Schultern und Fersen?', tip: 'Spann Bauch und Po an und geh nur so tief, wie die Linie hält.' },
    ],
    source: nasm('incline-push-up'),
  },
  knee_push_up: {
    move: {
      poses: range(57, 77, 8).map((degrees) => plankOnKnees(at(75, KNEE_DOWN), at(157, HAND_DOWN), degrees)),
      focus: 'elbow', grip: FLAT_ON_FLOOR, blocks: [], tempo: DOWN_UP,
    },
    steps: [
      'Knie dich hin und stütz die Hände unter den Schultern auf. Leg dir etwas Weiches unter die Knie.',
      'Schieb die Hüfte nach vorn, bis Knie, Po und Schultern eine Linie bilden.',
      'Senk die Brust Richtung Boden und drück dich wieder hoch.',
    ],
    cue: 'Die Hüfte geht mit, sie knickt nicht ab.',
    mistake: 'Der Po bleibt in der Luft oder der untere Rücken hängt durch.',
    checks: [
      { question: 'War die Linie von den Knien bis zum Kopf gerade?', tip: 'Schieb die Hüfte weiter nach vorn und spann den Po an.' },
      { question: 'Konntest du dich langsam senken?', tip: 'Geh nur halb so tief und zähl dabei bis zwei.' },
    ],
    source: ace('resources/everyone/exercise-library/13/bent-knee-push-up'),
  },
  push_up: {
    move: {
      poses: range(72, 86, 8).map((degrees) => plankOnFeet(at(35, 183), at(166, HAND_DOWN), degrees, -80)),
      focus: 'elbow', grip: FLAT_ON_FLOOR, blocks: [], tempo: DOWN_UP,
    },
    steps: [
      'Stütz die Hände etwa schulterbreit auf, die Schultern stehen über den Händen.',
      'Streck die Beine nach hinten. Bauch, Po und Oberschenkel sind fest.',
      'Senk den ganzen Körper am Stück und drück dich wieder hoch.',
    ],
    cue: 'Der ganze Körper bewegt sich am Stück.',
    mistake: 'Der untere Rücken hängt durch oder der Po schiebt sich nach oben.',
    checks: [
      { question: 'Blieb der Rücken bis zum letzten Mal gerade?', tip: 'Hör eine Wiederholung früher auf oder nimm die Variante auf den Knien.' },
      { question: 'Kam die Brust nah an den Boden?', tip: 'Lieber wenige tiefe Wiederholungen als viele halbe.' },
    ],
    source: ace('resources/everyone/exercise-library/41/push-up'),
  },
  db_floor_press: {
    move: { poses: range(100, 6, 6).map(floorPress), focus: 'elbow', grip: FIST, dumbbell: 'end', blocks: [], tempo: [1200, 300, 1700, 500] },
    steps: [
      'Leg dich auf den Rücken, die Füße stehen flach. Die Oberarme liegen schräg neben dir, die Hanteln stehen über den Ellenbogen.',
      'Drück beide Hanteln nach oben, bis die Arme fast gestreckt sind.',
      'Senk sie langsam, bis die Oberarme den Boden sanft berühren.',
    ],
    cue: 'Die Oberarme setzen leise am Boden auf.',
    mistake: 'Du lässt die Ellenbogen auf den Boden fallen.',
    checks: [
      { question: 'Standen die Unterarme die ganze Zeit senkrecht?', tip: 'Die Hanteln bleiben über den Ellenbogen, nicht über dem Bauch oder dem Gesicht.' },
      { question: 'Lagen die Oberarme schräg und nicht weit abgespreizt?', tip: 'Zieh die Ellenbogen etwas näher an den Körper.' },
    ],
    source: { name: 'Muscle & Strength', url: 'https://www.muscleandstrength.com/exercises/dumbbell-floor-press.html' },
  },
  db_shoulder_press: {
    move: {
      poses: [
        pose({ foot: at(137), hip: at(95, 144), torso: -3, hand: at(107, 88) }), pose({ foot: at(137), hip: at(95, 144), torso: -3, hand: at(103, 62) }),
        pose({ foot: at(137), hip: at(95, 144), torso: -3, hand: at(96, 39) }),
      ],
      focus: 'elbow', grip: FIST, dumbbell: 'end', blocks: CHAIR.map((b) => ({ ...b, x: b.x + 15 })), tempo: [1300, 300, 1600, 400],
    },
    steps: [
      'Setz dich aufrecht hin, am besten mit Lehne. Die Füße stehen flach, die Hanteln sind auf Schulterhöhe.',
      'Drück beide Hanteln nach oben, bis die Arme fast gestreckt sind.',
      'Lass sie langsam zurück auf Schulterhöhe sinken.',
    ],
    cue: 'Drück nach oben, ohne ins Hohlkreuz zu gehen.',
    mistake: 'Der Rücken biegt sich nach hinten, weil die Hanteln zu schwer sind.',
    checks: [
      { question: 'Blieb dein Rücken ruhig?', tip: 'Spann den Bauch an und nimm im Zweifel leichtere Hanteln.' },
      { question: 'Blieben die Handgelenke gerade?', tip: 'Die Hantel liegt mittig in der Hand, die Knöchel zeigen zur Decke.' },
    ],
    source: ace('resources/everyone/exercise-library/45/seated-shoulder-press'),
  },
};
