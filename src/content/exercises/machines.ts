import { along, BONE, pose, type Pose } from '../../lib/figure';
import { at, FIST, metal, onBody, pad, post, range } from './poses';
import { ace, nasm, type Guide } from './types';

const pressing = (hand: Pose['hand']): Pose => pose({ hip: at(85, 146), torso: -3, foot: at(128), hand });
const overhead = (hand: Pose['hand']): Pose => pose({ hip: at(95, 144), torso: -3, foot: at(137), hand });
const pulling = (hand: Pose['hand']): Pose => pose({ hip: at(85, 146), torso: -12, neck: 10, foot: at(128), hand });
const legPress = (x: number): Pose => pose({ hip: at(62, 158), torso: -20, neck: 14, foot: at(x, 140), toe: 82, hand: at(70, 152) });

const THIGH = 93;
const SEAT_HIP = at(80, 140);
const KNEE = along(SEAT_HIP, THIGH, BONE.thigh);
/** Sitzend mit ruhigem Oberschenkel. 180 Grad heißt: Der Unterschenkel hängt senkrecht. */
const shank = (degrees: number): Pose => pose({
  hip: SEAT_HIP, torso: -8, neck: 4, foot: along(KNEE, degrees, BONE.shank), toe: 180 - degrees, hand: at(88, 138),
});
const LEG_SEAT = [post(66, 158), post(98, 158), metal(84, 134, 4, 24), pad(56, 86, 9, 70, -8), pad(60, 151, 52, 8)];

const CRUNCH_HIP = at(88, 148);
const curl = (torso: number): Pose => pose({ hip: CRUNCH_HIP, torso, neck: torso * 0.4, foot: at(130), hand: onBody(CRUNCH_HIP, torso, 60, 25) });

/** Geräte im Studio. Sie sehen überall etwas anders aus, deshalb beschreiben die Texte das Einstellen und nicht die Bauart. */
export const MACHINES: Record<string, Guide> = {
  chest_press_machine: {
    move: {
      poses: [pressing(at(99, 102)), pressing(at(115, 104)), pressing(at(131, 103))], focus: 'elbow', grip: FIST, tempo: [1300, 300, 1700, 400],
      lever: { end: 'grip', pivot: at(118, 34) },
      blocks: [post(48, 32), metal(48, 31, 74, 5), metal(50, 120, 14, 5), post(80, 160), pad(59, 86, 9, 70), pad(62, 157, 50, 8)],
    },
    steps: [
      'Stell den Sitz so ein, dass die Griffe auf Brusthöhe sind. Der Rücken liegt am Polster, die Füße stehen fest.',
      'Zieh die Schulterblätter nach hinten unten und drück die Griffe nach vorn, bis die Arme fast gestreckt sind.',
      'Lass die Griffe langsam zurückkommen, bis sie wieder vor der Brust sind.',
    ],
    cue: 'Die Schultern bleiben hinten am Polster.',
    mistake: 'Die Schultern rollen beim Drücken nach vorn.',
    checks: [
      { question: 'Blieben die Schulterblätter am Polster?', tip: 'Drück nur so weit, dass die Schultern hinten bleiben, und nimm im Zweifel weniger Gewicht.' },
      { question: 'Waren die Griffe auf Brusthöhe?', tip: 'Sind sie höher, stell den Sitz hoch. Sind sie tiefer, stell ihn runter.' },
    ],
    source: ace('resources/everyone/exercise-library/188/seated-chest-press'),
  },
  shoulder_press_machine: {
    move: {
      poses: [overhead(at(107, 88)), overhead(at(103, 62)), overhead(at(96, 39))], focus: 'elbow', grip: FIST, tempo: [1300, 300, 1700, 400],
      lever: { end: 'grip', pivot: at(40, 85) },
      blocks: [post(38, 85), metal(40, 134, 34, 5), post(90, 158), pad(69, 86, 9, 70), pad(72, 155, 50, 8)],
    },
    steps: [
      'Stell den Sitz so ein, dass die Griffe auf Schulterhöhe oder knapp darüber sind. Der Rücken liegt am Polster.',
      'Spann den Bauch an und drück die Griffe nach oben, bis die Arme fast gestreckt sind.',
      'Lass die Griffe langsam auf Schulterhöhe zurück.',
    ],
    cue: 'Drück nach oben, die Schultern bleiben weg von den Ohren.',
    mistake: 'Der Rücken geht ins Hohlkreuz, weil das Gewicht zu schwer ist.',
    checks: [
      { question: 'Blieb der Rücken am Polster?', tip: 'Nimm weniger Gewicht und spann den Bauch an, bevor du drückst.' },
      { question: 'Zeigten die Ellenbogen leicht nach vorn?', tip: 'Zieh die Ellenbogen etwas vor den Körper. Gibt es enge Griffe, nimm die.' },
    ],
    source: ace('education-and-resources/lifestyle/exercise-library/186'),
  },
  leg_press: {
    move: {
      poses: [legPress(118), legPress(131), legPress(142.5)], focus: 'knee', grip: FIST, tempo: [1400, 300, 1900, 400],
      lever: { end: 'plate', rail: 188 },
      blocks: [metal(40, 188, 182, 6), post(44, 176), post(212, 188), metal(60, 176, 5, 14), metal(68, 156, 4, 18), pad(30, 105, 9, 70, -20), pad(40, 170, 46, 8)],
    },
    steps: [
      'Setz dich so hin, dass Po und Rücken am Polster liegen. Die Füße stehen schulterbreit auf der Platte, die Knie sind etwa rechtwinklig.',
      'Drück die Platte mit den ganzen Füßen weg, bis die Beine fast gestreckt sind.',
      'Lass sie langsam zurückkommen. Stopp, bevor sich der Po vom Polster hebt.',
    ],
    cue: 'Drück mit den ganzen Füßen, die Knie nie ganz durch.',
    mistake: 'Du drückst die Knie am Ende ganz durch.',
    checks: [
      { question: 'Blieb der Po am Polster?', tip: 'Lass die Platte weniger weit zurückkommen oder stell den Sitz weiter nach hinten.' },
      { question: 'Zeigten die Knie in dieselbe Richtung wie die Füße?', tip: 'Drück die Knie leicht nach außen und nimm weniger Gewicht.' },
    ],
    source: ace('resources/everyone/exercise-library/154/seated-leg-press'),
  },
  leg_extension: {
    move: {
      poses: range(188, 104, 7).map(shank), focus: 'knee', grip: FIST, tempo: [1300, 600, 1900, 400],
      lever: { end: 'shin', pivot: KNEE }, blocks: LEG_SEAT,
    },
    steps: [
      'Stell die Lehne so ein, dass deine Knie auf Höhe des Drehpunkts am Gerät sind. Das Polster liegt knapp über den Knöcheln.',
      'Halt dich an den Griffen fest und streck die Beine langsam, bis sie fast gerade sind.',
      'Halt kurz und lass das Gewicht langsam wieder sinken.',
    ],
    cue: 'Langsam hoch, noch langsamer runter.',
    mistake: 'Du holst Schwung und hebst dabei den Po vom Sitz.',
    checks: [
      { question: 'Blieb der Po auf dem Sitz?', tip: 'Zieh dich mit den Griffen in den Sitz und nimm weniger Gewicht.' },
      { question: 'Waren deine Knie frei von Schmerzen?', tip: 'Prüf den Drehpunkt und nimm weniger Gewicht. Tut es weiter weh, lass die Übung weg.' },
    ],
    source: { name: 'eCampusOntario', url: 'https://ecampusontario.pressbooks.pub/humanmovement/?p=1351' },
  },
  leg_curl: {
    move: {
      poses: range(106, 192, 7).map(shank), focus: 'knee', grip: FIST, tempo: [1300, 500, 1900, 400],
      lever: { end: 'calf', pivot: KNEE }, blocks: [...LEG_SEAT, metal(105, 126, 4, 28), pad(96, 121, 22, 8)],
    },
    steps: [
      'Setz dich mit dem Rücken ans Polster. Das untere Polster liegt knapp über den Fersen, die Knie sind auf Höhe des Drehpunkts.',
      'Zieh die Fersen langsam nach unten und hinten Richtung Po.',
      'Lass das Gewicht langsam zurück, bis die Beine fast gestreckt sind.',
    ],
    cue: 'Zieh die Fersen Richtung Po, der Rücken bleibt am Polster.',
    mistake: 'Du lässt das Gewicht zurückschnellen.',
    checks: [
      { question: 'Konntest du das Gewicht langsam zurücklassen?', tip: 'Zähl beim Zurücklassen bis drei. Klappt das nicht, nimm weniger Gewicht.' },
      { question: 'Blieb die Hüfte ruhig?', tip: 'Halt dich an den Griffen fest und drück den Rücken ans Polster.' },
    ],
    source: nasm('seated-leg-curl'),
  },
  lat_pulldown: {
    move: {
      poses: [pulling(at(93, 46)), pulling(at(96, 72)), pulling(at(97, 96))], focus: 'elbow', grip: FIST, cable: at(98, 26), tempo: [1300, 400, 1800, 400],
      blocks: [metal(92, 14, 116, 5), metal(203, 14, 5, 30), post(110, 130), post(80, 160), pad(62, 157, 50, 8), pad(100, 126, 24, 8)],
    },
    steps: [
      'Setz dich hin und klemm die Oberschenkel fest unter das Polster. Greif die Stange etwas breiter als schulterbreit.',
      'Zieh zuerst die Schulterblätter nach unten, dann die Stange zur oberen Brust. Die Ellenbogen gehen Richtung Boden.',
      'Lass die Stange langsam wieder hoch, bis die Arme gestreckt sind.',
    ],
    cue: 'Zieh die Ellenbogen Richtung Boden.',
    mistake: 'Du lehnst dich weit zurück und ziehst mit Schwung.',
    checks: [
      { question: 'Blieb der Oberkörper ruhig?', tip: 'Nimm weniger Gewicht und spann den Bauch an.' },
      { question: 'Kam die Stange vor dem Kopf herunter?', tip: 'Zieh immer vor dem Gesicht zur Brust, nie in den Nacken.' },
    ],
    source: ace('resources/everyone/exercise-library/158/seated-lat-pulldown'),
  },
  crunch_machine: {
    move: {
      poses: range(0, 34, 4).map(curl), focus: 'belly', grip: FIST, tempo: [1300, 500, 1700, 400],
      lever: { end: 'back' }, blocks: [post(68, 160), post(98, 160), pad(64, 159, 50, 8)],
    },
    steps: [
      'Setz dich mit dem Rücken ans Polster und nimm die Griffe. Die Oberarme liegen auf, wenn das Gerät Armpolster hat.',
      'Spann den Bauch an und roll den Oberkörper nach vorn, die Rippen Richtung Becken. Atme dabei aus.',
      'Halt kurz und geh langsam zurück, ohne das Gewicht abzulegen.',
    ],
    cue: 'Der Bauch zieht, die Arme halten nur fest.',
    mistake: 'Du ziehst mit den Armen statt mit dem Bauch.',
    checks: [
      { question: 'Hast du es vor allem im Bauch gespürt?', tip: 'Halt die Griffe nur locker und nimm weniger Gewicht.' },
      { question: 'Blieb der Nacken entspannt?', tip: 'Lass zwischen Kinn und Brust Platz für eine Faust.' },
    ],
    source: { name: 'Generation Iron', url: 'https://generationiron.com/ab-crunch-machine-exercise-guide/' },
  },
  back_extension: {
    move: {
      poses: range(34, -12, 5).map(curl), focus: 'hip', grip: FIST, tempo: [1500, 500, 1900, 400],
      lever: { end: 'back' }, blocks: [post(68, 160), post(98, 160), pad(64, 159, 50, 8)],
    },
    steps: [
      'Setz dich mit dem Po ganz nach hinten. Das Polster liegt oben am Rücken, die Füße stehen fest.',
      'Spann den Bauch an und drück das Polster langsam nach hinten, bis dein Oberkörper leicht zurückgelehnt ist.',
      'Komm langsam wieder nach vorn. Der Rücken bleibt dabei lang.',
    ],
    cue: 'Schieb das Polster ruhig nach hinten.',
    mistake: 'Du überstreckst den Rücken am Ende mit Schwung.',
    checks: [
      { question: 'War es im unteren Rücken angenehm?', tip: 'Nimm weniger Gewicht und geh weniger weit zurück. Bei Schmerzen lass die Übung weg.' },
      { question: 'Blieb der Po hinten am Sitz?', tip: 'Drück die Füße fest gegen die Stütze und rutsch vor jedem Satz ganz zurück.' },
    ],
    source: { name: 'Generation Iron', url: 'https://generationiron.com/seated-back-extension-exercise-guide/' },
  },
};
