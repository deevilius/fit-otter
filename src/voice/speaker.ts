import { createAudioPlaylist, setAudioModeAsync, type AudioPlaylist } from 'expo-audio';
import { AccessibilityInfo, AppState, Platform } from 'react-native';
import { CLIPS } from './clips';

/** Länger dauert keine Ansage. Was nach einem Anruf erst später weiterliefe, passt nicht mehr. */
const TOO_LATE = 12_000;

/** Zählt die Ansagen. Nur die neueste darf noch sprechen. */
let latest = 0;
let playing: AudioPlaylist | null = null;
/** Einmal je Start genügt: Android schaltet dabei jedes Mal auch den Lautsprecher um. */
let audioMode: Promise<void> | null = null;

function stop(): void {
  const old = playing;
  playing = null;
  // Android hört bei destroy() allein nicht auf zu spielen.
  old?.pause();
  old?.destroy();
  old?.release();
}

/** Spielt die Stücke nacheinander ab und bricht eine laufende Ansage ab. Im Hintergrund und neben TalkBack bleibt die App still. */
export async function say(line: string[]): Promise<void> {
  const mine = ++latest;
  try {
    stop();
    // Im Browser lässt sich ein Vorleseprogramm nicht erkennen, dort kommt immer „ja“.
    if (AppState.currentState !== 'active' || (Platform.OS !== 'web' && await AccessibilityInfo.isScreenReaderEnabled())) return;
    // Musik wird während der Ansage nur leiser.
    audioMode ??= setAudioModeAsync({ interruptionMode: 'duckOthers' });
    await audioMode;
    const sources = line.map((piece) => CLIPS[piece]).filter((clip) => clip !== undefined);
    if (mine !== latest || sources.length === 0) return;
    const playlist = createAudioPlaylist({ sources });
    playing = playlist;
    // Solange die Liste offen ist, kann die Pausetaste am Kopfhörer bei Fitaroo statt bei der Musik landen.
    const finish = () => { if (playing === playlist) stop(); };
    playlist.addListener('playlistStatusUpdate', (status) => { if (status.didJustFinish) finish(); });
    setTimeout(finish, TOO_LATE);
    playlist.play();
  } catch (e) {
    // Ohne Stimme geht das Training mit der Anzeige weiter.
    console.warn('Die Ansage hat nicht geklappt.', e);
  }
}

export function hush(): void {
  latest++;
  try {
    stop();
  } catch (e) {
    console.warn('Die Ansage ließ sich nicht beenden.', e);
  }
}

// Sonst spräche eine unterbrochene Ansage bei der Rückkehr in die App weiter.
AppState.addEventListener('change', (state) => { if (state !== 'active') hush(); });
