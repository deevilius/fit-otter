import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { C, R } from '../lib/theme';
import { afterRest, introLine, setLine } from '../lib/voice';
import { useAppStore } from '../store/useAppStore';
import { hush, say } from '../voice/speaker';

/** Sagt `piece` einmal an, sobald es sich ändert. */
export function useAnnounce(piece: string | null) {
  const on = useAppStore((st) => st.voice);
  useEffect(() => { if (on && piece) void say([piece]); }, [on, piece]);
}

/** Sagt an, welcher Satz dran ist. `setNumber` 0 heißt: Die Übung ist neu. Ohne `exerciseId` bleibt es still. */
export function useAnnounceSet({ resting, exerciseId, name, setNumber, cue }: { resting: boolean; exerciseId?: string; name?: string; setNumber?: number; cue?: string }) {
  const on = useAppStore((st) => st.voice);
  const rested = useRef(false);
  const named = useRef<string>(undefined);
  useEffect(() => {
    if (resting || !exerciseId || !name || setNumber === undefined) {
      rested.current = resting;
      return;
    }
    const line = setNumber === 0 ? introLine(name) : setLine(name, setNumber, cue, named.current === exerciseId);
    if (on) {
      void say(rested.current ? afterRest(line) : line);
      named.current = exerciseId;
    }
    rested.current = false;
  }, [on, resting, exerciseId, name, setNumber, cue]);
}

/** Schaltet die Stimme mitten im Training aus und wieder ein. */
export function VoiceKey() {
  const { voice, setVoice } = useAppStore();
  useEffect(() => hush, []);
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel="Stimme" aria-checked={voice}
      onPress={() => { setVoice(!voice).catch((e) => console.warn('Die Stimme konnte nicht umgeschaltet werden.', e)); }}
      style={({ pressed }) => [s.key, pressed && { opacity: 0.6 }]}>
      <Ionicons name={voice ? 'volume-high' : 'volume-mute'} size={26} color={C.ink} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  key: { width: 48, height: 48, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
});
