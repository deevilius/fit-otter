import Ionicons from '@expo/vector-icons/Ionicons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R } from '../lib/theme';

const keyStyle = ({ pressed }: { pressed: boolean }) => [s.key, pressed && { opacity: 0.6 }];

/** Bildschirmfüllendes Fenster mit Zurück, Schließen und festen Knöpfen am unteren Rand. */
export function Sheet({ caption, title, footer, onBack, onClose, children }: {
  caption: string; title: string; footer?: ReactNode; onBack: () => void; onClose: () => void; children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" onRequestClose={onBack} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={s.screen}>
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Zurück" style={keyStyle} onPress={onBack}>
            <Ionicons name="arrow-back" size={26} color={C.ink} />
          </Pressable>
          <Text style={s.caption}>{caption}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Schließen" style={keyStyle} onPress={onClose}>
            <Ionicons name="close" size={26} color={C.ink} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, !footer && { paddingBottom: insets.bottom + 24 }]}>
          <Text style={s.title} accessibilityRole="header">{title}</Text>
          {children}
        </ScrollView>
        {footer && <View style={[s.footer, { paddingBottom: insets.bottom + 8 }]}>{footer}</View>}
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Sperren und Lösen laufen nacheinander. Sonst löst das Aufräumen beim Verlängern die gerade neu gesetzte Sperre.
let awake: Promise<void> = Promise.resolve();
const queueAwake = (task: () => Promise<void>) => { awake = awake.then(task).catch(() => {}); }; // ohne Sperre geht der Bildschirm eben aus

/**
 * Hält den Bildschirm an. useKeepAwake wirft im Web, wenn die Anzeige schneller wieder verschwindet, als die Sperre greift.
 * Mit `until` (Millisekunden) darf er danach wieder ausgehen. Jeder Zweck braucht ein eigenes `tag`.
 */
export const KeepAwake = ({ tag, until }: { tag: string; until?: number }) => {
  useEffect(() => {
    queueAwake(() => activateKeepAwakeAsync(tag));
    const release = () => queueAwake(() => deactivateKeepAwake(tag));
    const timer = until === undefined ? undefined : setTimeout(release, Math.max(0, until - Date.now()));
    return () => { clearTimeout(timer); release(); };
  }, [tag, until]);
  return null;
};

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  key: { width: 48, height: 48, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  caption: { flex: 1, minWidth: 0, color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30 },
  footer: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
});
