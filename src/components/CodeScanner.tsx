import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R } from '../lib/theme';
import { Sheet } from './Sheet';
import { BigButton } from './ui';

export interface ScanNote { title: string; text: string }
const START: ScanNote = { title: 'Halte den Code ins Feld', text: 'Du siehst alles, bevor du es übernimmst.' };
const NO_CAMERA: ScanNote = { title: 'Die Kamera startet nicht', text: 'Schließ andere Apps, die sie benutzen, und versuch es noch einmal.' };

/** Kamera zum Scannen. `onScan` bekommt jeden neuen Text und nennt, was daran nicht passt. Bei `null` ist das Scannen fertig. */
export function CodeScanner({ caption, onScan, onBack, onClose }: {
  caption: string; onScan: (text: string) => Promise<ScanNote | null>; onBack: () => void; onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [permission, request, refresh] = useCameraPermissions();
  const [note, setNote] = useState(START);
  // Die Kamera meldet denselben Code viele Male in der Sekunde.
  const last = useRef<string | null>(null);

  const undecided = permission?.status === 'undetermined';
  useEffect(() => { if (undecided) void request(); }, [undecided, request]);
  // Die Erlaubnis kann in den Einstellungen des Handys dazugekommen sein.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh(); });
    return () => sub.remove();
  }, [refresh]);

  if (permission && !permission.granted && !undecided) {
    return (
      <Sheet caption={caption} title="Die App darf die Kamera nicht benutzen" onBack={onBack} onClose={onClose}
        footer={permission.canAskAgain ? <BigButton key="ask" label="Kamera erlauben" onPress={async () => { await request(); }} />
          : <BigButton key="settings" label="Einstellungen öffnen" onPress={() => Linking.openSettings()} />}>
        <Text style={s.support}>Sie braucht die Kamera nur, um den Code auf dem anderen Handy zu lesen. Fotos macht sie keine.</Text>
        {!permission.canAskAgain && <Text style={s.support}>Erlaube die Kamera in den Einstellungen unter „Berechtigungen“ und komm dann hierher zurück.</Text>}
        <Text style={s.support}>Ohne Kamera geht es auch andersherum: Zeig deinen Code und lass ihn vom anderen Handy scannen.</Text>
      </Sheet>
    );
  }

  const scan = async (text: string) => {
    if (text === last.current) return;
    last.current = text;
    const problem = await onScan(text);
    if (problem) setNote(problem);
  };

  return (
    <Modal animationType="slide" onRequestClose={onBack} statusBarTranslucent navigationBarTranslucent>
      <StatusBar style="light" />
      <View style={s.screen}>
        {permission?.granted && (
          <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => void scan(data)}
            onMountError={(e) => { console.warn('Die Kamera startet nicht.', e.message); setNote(NO_CAMERA); }} />
        )}
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Zurück" style={s.key} onPress={onBack}>
            <Ionicons name="arrow-back" size={26} color={C.ink} />
          </Pressable>
          <View style={s.flex}><Text style={s.caption}>{caption}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Schließen" style={s.key} onPress={onClose}>
            <Ionicons name="close" size={26} color={C.ink} />
          </Pressable>
        </View>
        <View style={s.middle} pointerEvents="none">
          <View style={s.frame}>
            <View style={[s.corner, s.topLeft]} />
            <View style={[s.corner, s.topRight]} />
            <View style={[s.corner, s.bottomLeft]} />
            <View style={[s.corner, s.bottomRight]} />
          </View>
        </View>
        <View style={[s.note, { marginBottom: insets.bottom + 16 }]} accessibilityLiveRegion="polite">
          <Text style={s.title}>{note.title}</Text>
          <Text style={[s.support, s.centered]}>{note.text}</Text>
        </View>
      </View>
    </Modal>
  );
}

const CORNER = 6;
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ink },
  flex: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  key: { width: 48, height: 48, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  caption: { overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 4, borderRadius: R.pill, backgroundColor: C.ink, color: C.onAccent, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 260, height: 260 },
  corner: { position: 'absolute', width: 48, height: 48, borderColor: C.surface },
  topLeft: { left: 0, top: 0, borderLeftWidth: CORNER, borderTopWidth: CORNER, borderTopLeftRadius: R.control },
  topRight: { right: 0, top: 0, borderRightWidth: CORNER, borderTopWidth: CORNER, borderTopRightRadius: R.control },
  bottomLeft: { left: 0, bottom: 0, borderLeftWidth: CORNER, borderBottomWidth: CORNER, borderBottomLeftRadius: R.control },
  bottomRight: { right: 0, bottom: 0, borderRightWidth: CORNER, borderBottomWidth: CORNER, borderBottomRightRadius: R.control },
  note: { marginHorizontal: 16, padding: 20, gap: 4, borderRadius: R.surface, backgroundColor: C.ground },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22 },
  centered: { textAlign: 'center' },
});
