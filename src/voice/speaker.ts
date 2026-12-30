import * as Speech from 'expo-speech';
import { AccessibilityInfo, AppState, Platform } from 'react-native';
import { hasGermanVoice } from '../lib/voice';

/** Zählt die Ansagen. Nur die neueste darf noch sprechen. */
let latest = 0;

/** Sagt den Text an und bricht eine laufende Ansage ab. Im Hintergrund und neben TalkBack bleibt die App still. */
export async function say(text: string): Promise<void> {
  const mine = ++latest;
  try {
    // Im Browser lässt sich ein Vorleseprogramm nicht erkennen, dort kommt immer „ja“.
    if (AppState.currentState !== 'active' || (Platform.OS !== 'web' && await AccessibilityInfo.isScreenReaderEnabled())) return;
    await Speech.stop();
    // Nur „de“: Mit Land („de-DE“) nimmt expo-speech auf Android die Sprache des Handys.
    if (mine === latest) Speech.speak(text, { language: 'de' });
  } catch (e) {
    // Ohne Stimme geht das Training mit der Anzeige weiter.
    console.warn('Die Ansage hat nicht geklappt.', e);
  }
}

export function hush(): void {
  latest++;
  Speech.stop().catch(() => {});
}

/**
 * Sucht eine deutsche Stimme. 'broken', wenn die Sprachausgabe nicht antwortet: Baut Android die Ansicht neu auf, beendet
 * expo-speech sie und startet sie erst mit der App wieder.
 */
export async function findGermanVoice(): Promise<boolean | 'broken'> {
  try {
    return hasGermanVoice(await Speech.getAvailableVoicesAsync());
  } catch (e) {
    console.warn('Die Stimmen konnten nicht gelesen werden.', e);
    return 'broken';
  }
}
