import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { C, R } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';
import { hush, say } from '../voice/speaker';

/** Sagt `line` einmal an, sobald sie sich ändert. */
export function useAnnounce(line: string | null) {
  const on = useAppStore((st) => st.voice && st.voiceFound === true);
  useEffect(() => { if (on && line) void say(line); }, [on, line]);
}

/** Schaltet die Stimme mitten im Training aus und wieder ein. Ohne deutsche Stimme gibt es nichts zu schalten. */
export function VoiceKey() {
  const { voice, voiceFound, setVoice, checkVoice } = useAppStore();
  useEffect(() => {
    void checkVoice();
    return hush;
  }, [checkVoice]);
  if (!voiceFound) return null;
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel="Stimme" accessibilityState={{ checked: voice }}
      onPress={() => { setVoice(!voice).catch((e) => console.warn('Die Stimme konnte nicht umgeschaltet werden.', e)); }}
      style={({ pressed }) => [s.key, pressed && { opacity: 0.6 }]}>
      <Ionicons name={voice ? 'volume-high' : 'volume-mute'} size={26} color={C.ink} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  key: { width: 48, height: 48, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
});
