import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteModel, downloadModel, getModelStatus } from '../ai/llm';
import type { ModelStatus } from '../ai/types';
import { Choices, Section } from '../components/Choices';
import { DownloadProgress } from '../components/DownloadProgress';
import { Button, ScreenHeader } from '../components/ui';
import { UpdateSection } from '../components/UpdateSection';
import { C, F } from '../lib/theme';
import { REST_CHOICES } from '../lib/workout';
import { useAppStore } from '../store/useAppStore';

export default function SettingsScreen() {
  const restSeconds = useAppStore((st) => st.restSeconds);
  const setRestSeconds = useAppStore((st) => st.setRestSeconds);
  // Mit einem offenen Update kommt man vom Hinweis auf der Startseite. Beim Suchen hier soll dagegen nichts verspringen.
  const [updateFirst] = useState(() => useAppStore.getState().update !== null);
  const insets = useSafeAreaInsets();
  return (
    <View style={s.screen}>
      <ScreenHeader title="Einstellungen" />
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 24 }]}>
        {updateFirst && <UpdateSection />}
        <Section title="Pause nach einem Satz" support="Gilt ab der nächsten Pause.">
          <Choices options={REST_CHOICES.map((value) => ({ value, label: `${value} Sekunden` }))} selected={(v) => v === restSeconds} onPress={setRestSeconds} />
        </Section>
        <ModelSection />
        {!updateFirst && <UpdateSection />}
      </ScrollView>
    </View>
  );
}

type ModelState = ModelStatus | 'checking' | 'deleting' | { share: number };

/** Die KI auf dem Gerät: laden, abbrechen, löschen. */
function ModelSection() {
  const [state, setState] = useState<ModelState>('checking');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useRef<AbortController | null>(null);

  useEffect(() => {
    let gone = false;
    getModelStatus().catch(() => 'unsupported' as const).then((status) => { if (!gone) setState(status); });
    return () => { gone = true; run.current?.abort(); };
  }, []);

  const download = async () => {
    const controller = new AbortController();
    run.current = controller;
    setError(null);
    setState({ share: 0 });
    try {
      await downloadModel((share) => { if (!controller.signal.aborted) setState({ share }); }, controller.signal);
      if (!controller.signal.aborted) setState('ready');
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : String(e));
      setState('missing');
    }
  };
  const cancel = () => { run.current?.abort(); setState('missing'); };
  const remove = async () => {
    setConfirming(false);
    setError(null);
    setState('deleting');
    try {
      await deleteModel();
      setState('missing');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setState('ready');
    }
  };

  const support = typeof state === 'object' ? 'Die KI wird geladen. Bleib so lange auf diesem Bildschirm.'
    : state === 'ready' ? 'Die KI ist geladen und belegt 1,1 GB. Sie hilft beim Erstellen eines Plans und beim Anpassen eines Trainings.'
      : state === 'missing' ? 'Die KI ist nicht geladen. Die App arbeitet dann nach festen Regeln. Der Download ist 1,1 GB groß, am besten im WLAN.'
        : state === 'unsupported' ? 'Auf diesem Gerät ist die KI nicht verfügbar. Die App arbeitet nach festen Regeln.' : 'Einen Moment';
  return (
    <Section title="KI auf dem Gerät" support={support}>
      {typeof state === 'object' && <DownloadProgress share={state.share} tag="ki-laden" onCancel={cancel} />}
      {error && <Text style={s.error}>{error}</Text>}
      {state === 'missing' && <Button label="KI laden" onPress={download} />}
      {state === 'ready' && !confirming && <Button kind="text" label="KI löschen" onPress={() => setConfirming(true)} />}
      {state === 'ready' && confirming && (
        <>
          <Text style={s.question}>KI wirklich löschen? Dein Plan und deine Trainings bleiben erhalten.</Text>
          <View style={s.row}>
            <Button compact label="Behalten" onPress={() => setConfirming(false)} />
            <Button compact kind="text" label="Löschen" onPress={remove} />
          </View>
        </>
      )}
    </Section>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  content: { paddingHorizontal: 16, gap: 16 },
  row: { flexDirection: 'row', gap: 8 },
  question: { color: C.ink, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  error: { color: C.problem, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
});
