import { pose, type Pose } from '../../lib/figure';
import { armAt, at, CHAIR, FIST, metal, range, shoulderOf } from './poses';
import { ace, type Guide } from './types';

const STAND = { hip: at(109, 109.1), torso: 2, foot: at(110) };
const STAND_SHOULDER = shoulderOf(STAND.hip, STAND.torso);
/** Der Oberarm hängt ruhig, nur der Unterarm bewegt sich. 180 Grad zeigt nach unten. */
const curl = (forearm: number): Pose => pose({ ...STAND, hand: armAt(STAND_SHOULDER, 182, forearm) });
const CURL = range(172, 42, 7).map(curl);

const SIT = { hip: at(95, 144), torso: -3, foot: at(137) };
const overhead = (forearm: number): Pose => pose({ ...SIT, hand: armAt(shoulderOf(SIT.hip, SIT.torso), 8, forearm) });

const LEAN = { hip: at(100, 116), torso: 70, neck: -8, foot: at(80), farFoot: at(128), farHand: at(130, 145) };
const kickback = (forearm: number): Pose => pose({ ...LEAN, hand: armAt(shoulderOf(LEAN.hip, LEAN.torso), 250, forearm) });

const FRONT = range(177, 92, 6).map((degrees) => pose({ ...STAND, hand: armAt(STAND_SHOULDER, degrees + 2, degrees) }));

export const ARMS: Record<string, Guide> = {
  biceps_curl: {
    move: { poses: CURL, focus: 'elbow', grip: FIST, dumbbell: 'end', blocks: [], tempo: [1300, 400, 1700, 400] },
    steps: [
      'Stell dich hüftbreit hin, die Hanteln hängen neben dir. Die Handflächen zeigen nach vorn.',
      'Beug die Arme und heb die Hanteln Richtung Schultern. Die Ellenbogen bleiben am Körper.',
      'Lass die Hanteln langsam sinken, bis die Arme fast gestreckt sind.',
    ],
    cue: 'Die Ellenbogen kleben am Körper.',
    mistake: 'Du holst mit dem Oberkörper Schwung.',
    checks: [
      { question: 'Blieb der Oberkörper ruhig?', tip: 'Stell dich mit dem Rücken an eine Wand oder nimm leichtere Hanteln.' },
      { question: 'Blieben die Handgelenke gerade?', tip: 'Halt die Hand in einer Linie mit dem Unterarm und greif nicht zu fest.' },
    ],
    source: { ...ace('resources/everyone/exercise-library/44/seated-biceps-curl'), related: true },
  },
  hammer_curl: {
    move: { poses: CURL, focus: 'elbow', grip: FIST, dumbbell: 'across', blocks: [], tempo: [1300, 400, 1700, 400] },
    steps: [
      'Stell dich hüftbreit hin, die Hanteln hängen neben dir. Die Handflächen zeigen zueinander.',
      'Beug die Arme, ohne die Hände zu drehen. Die Daumen zeigen oben zur Schulter.',
      'Lass die Hanteln langsam wieder sinken.',
    ],
    cue: 'Halt die Hantel wie einen Hammer.',
    mistake: 'Die Ellenbogen wandern nach vorn, dann hilft die Schulter mit.',
    checks: [
      { question: 'Zeigten die Handflächen die ganze Zeit zueinander?', tip: 'Beweg die Hanteln langsamer und schau auf deine Daumen.' },
      { question: 'Ging es ohne Schwung?', tip: 'Spann den Bauch an und nimm im Zweifel leichtere Hanteln.' },
    ],
    source: ace('resources/everyone/exercise-library/10/hammer-curl'),
  },
  cable_curl: {
    move: {
      poses: range(160, 42, 7).map(curl), focus: 'elbow', grip: FIST, cable: at(196, 188), blocks: [], tempo: [1300, 400, 1700, 400],
    },
    steps: [
      'Stell die Rolle ganz nach unten und nimm die Stange mit den Handflächen nach oben. Geh einen Schritt zurück.',
      'Zieh die Stange Richtung Schultern. Nur die Unterarme bewegen sich.',
      'Lass sie langsam wieder sinken, ohne dass das Gewicht aufsetzt.',
    ],
    cue: 'Nur die Unterarme bewegen sich.',
    mistake: 'Du lehnst dich zurück, um das Gewicht hochzubekommen.',
    checks: [
      { question: 'Blieben die Ellenbogen neben dem Körper?', tip: 'Drück die Oberarme leicht an die Rippen und nimm weniger Gewicht.' },
      { question: 'Konntest du das Gewicht langsam zurücklassen?', tip: 'Zähl beim Senken bis drei. Klappt das nicht, ist es zu schwer.' },
    ],
    source: { ...ace('resources/everyone/exercise-library/322/standing-bicep-curl'), related: true },
  },
  triceps_pushdown: {
    move: {
      poses: range(62, 174, 7).map(curl), focus: 'elbow', grip: FIST, cable: at(154, 30), tempo: [1200, 400, 1700, 400],
      blocks: [metal(148, 18, 60, 5), metal(203, 18, 5, 26)],
    },
    steps: [
      'Stell die Rolle nach oben und nimm Seil oder Stange. Die Oberarme liegen am Körper, die Unterarme zeigen nach vorn oben.',
      'Drück die Hände nach unten, bis die Arme gestreckt sind.',
      'Lass die Unterarme langsam zurück nach oben. Die Oberarme bleiben, wo sie sind.',
    ],
    cue: 'Die Oberarme bleiben still, nur die Unterarme drücken.',
    mistake: 'Du lehnst dich auf die Stange und drückst mit dem ganzen Körper.',
    checks: [
      { question: 'Blieben die Ellenbogen neben dem Körper?', tip: 'Klemm dir in Gedanken eine Zeitung unter die Achseln.' },
      { question: 'Hast du es hinten im Oberarm gespürt?', tip: 'Nimm weniger Gewicht und streck die Arme unten ganz.' },
    ],
    source: ace('resources/everyone/exercise-library/3/triceps-pressdown'),
  },
  overhead_triceps: {
    move: {
      poses: range(-125, 2, 8).map(overhead), focus: 'elbow', grip: FIST, dumbbell: 'end', tempo: [1300, 300, 1800, 400],
      blocks: CHAIR.map((b) => ({ ...b, x: b.x + 15 })),
    },
    steps: [
      'Setz dich aufrecht hin und halt eine Hantel mit beiden Händen hinter dem Kopf. Die Ellenbogen zeigen nach oben.',
      'Streck die Arme, bis die Hantel über dem Kopf ist.',
      'Senk sie langsam wieder hinter den Kopf. Die Oberarme bleiben neben den Ohren.',
    ],
    cue: 'Die Ellenbogen zeigen zur Decke.',
    mistake: 'Der Rücken geht ins Hohlkreuz, während du die Arme streckst.',
    checks: [
      { question: 'Hattest du die Hantel sicher im Griff?', tip: 'Umfass sie mit beiden Händen und nimm lieber eine leichtere.' },
      { question: 'Blieben die Oberarme ruhig?', tip: 'Senk die Hantel nur so weit, wie die Ellenbogen oben bleiben.' },
    ],
    source: { ...ace('resources/everyone/exercise-library/74/triceps-extension'), related: true },
  },
  triceps_kickback: {
    move: { poses: range(182, 246, 5).map(kickback), focus: 'elbow', grip: FIST, farGrip: { kind: 'open' }, dumbbell: 'across', blocks: [], tempo: [1200, 500, 1500, 400] },
    steps: [
      'Mach einen Schritt nach vorn, beug dich mit geradem Rücken vor und stütz eine Hand auf den vorderen Oberschenkel.',
      'Halt den anderen Oberarm am Körper und streck den Arm nach hinten.',
      'Beug ihn langsam wieder, bis der Unterarm nach unten hängt. Danach ist die andere Seite dran.',
    ],
    cue: 'Der Oberarm parkt am Körper.',
    mistake: 'Du schwingst den ganzen Arm wie ein Pendel.',
    checks: [
      { question: 'Blieb der Oberarm auf derselben Höhe?', tip: 'Nimm eine leichtere Hantel und halt oben kurz an.' },
      { question: 'War der Rücken gerade?', tip: 'Beug die Knie etwas mehr und stütz dich fester ab.' },
    ],
    source: ace('resources/everyone/exercise-library/55/triceps-kickback'),
  },
  front_raise: {
    move: { poses: FRONT, focus: 'shoulder', grip: FIST, dumbbell: 'end', blocks: [], tempo: [1400, 400, 1800, 400] },
    steps: [
      'Stell dich hüftbreit hin, die Hanteln liegen vorn an den Oberschenkeln. Die Handflächen zeigen zu dir.',
      'Heb die fast gestreckten Arme nach vorn, höchstens bis auf Schulterhöhe.',
      'Lass die Hanteln langsam wieder sinken.',
    ],
    cue: 'Heb nur bis zur Schulter, ohne Schwung.',
    mistake: 'Du lehnst dich zurück und wirfst die Hanteln hoch.',
    checks: [
      { question: 'Blieben die Schultern weg von den Ohren?', tip: 'Zieh die Schultern vor dem Heben bewusst nach unten.' },
      { question: 'Stand der Oberkörper still?', tip: 'Spann Bauch und Po an und nimm leichtere Hanteln.' },
    ],
    source: ace('resources/everyone/exercise-library/54/front-raise'),
  },
  straight_arm_pulldown: {
    move: {
      poses: range(62, 168, 8).map((degrees) => pose({ hip: at(92, 112), torso: 20, neck: -8, foot: at(104), hand: armAt(shoulderOf(at(92, 112), 20), degrees + 8, degrees) })),
      focus: 'shoulder', grip: FIST, cable: at(178, 28), tempo: [1400, 400, 1800, 400],
      blocks: [metal(172, 16, 36, 5), metal(203, 16, 5, 28)],
    },
    steps: [
      'Stell die Rolle nach oben, nimm die Stange und geh einen Schritt zurück. Beug dich leicht vor, die Arme sind fast gestreckt.',
      'Zieh die Stange mit langen Armen im Bogen zu den Oberschenkeln.',
      'Lass sie langsam wieder nach oben, bis du ein Ziehen seitlich am Rücken spürst.',
    ],
    cue: 'Lange Arme, der Rücken zieht.',
    mistake: 'Du beugst die Ellenbogen und drückst mit den Armen.',
    checks: [
      { question: 'Blieben die Arme lang?', tip: 'Beug die Ellenbogen nur ein wenig und halt sie dann so.' },
      { question: 'Blieb der Oberkörper ruhig?', tip: 'Nimm weniger Gewicht und spann den Bauch an.' },
    ],
    source: ace('resources/everyone/exercise-library/334/straight-arm-pressdown'),
  },
};
