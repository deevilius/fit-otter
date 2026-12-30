import Constants from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '../lib/theme';
import { noteEntries, type AppUpdate } from '../lib/update';
import { useStorePart } from '../store/useAppStore';
import { downloadUpdate, installedCode, installUpdate, isDownloaded } from '../update/updater';
import { Choices, Section } from './Choices';
import { DownloadProgress } from './DownloadProgress';
import { Button } from './ui';

const version = Constants.expoConfig?.version ?? 'Unbekannt';
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Installierte Version, Suche nach einer neuen und deren Installation. */
export function UpdateSection() {
  const { update, updateCheck, setUpdateCheck, checkForUpdate } = useStorePart('update', 'updateCheck', 'setUpdateCheck', 'checkForUpdate');
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (installedCode === null) return <Section title="App-Version" support={version} />;

  const search = async () => {
    setSearching(true);
    setResult(null);
    setError(null);
    try {
      if (!await checkForUpdate()) setResult('Du hast die neueste Version.');
    } catch (e) {
      setError(message(e));
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      {update && <Download key={update.sha256} update={update} />}
      <Section title="App-Version" support={version}>
        {result && !update && <Text style={s.text} accessibilityLiveRegion="polite">{result}</Text>}
        {error && <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text>}
        <Button kind="text" label={searching ? 'Suche läuft' : 'Jetzt nach Update suchen'} disabled={searching} onPress={search} />
        <Text style={s.text}>Einmal am Tag automatisch suchen</Text>
        <Choices options={[{ value: 'on', label: 'An' }, { value: 'off', label: 'Aus' }]} selected={(v) => (v === 'on') === updateCheck}
          onPress={(v) => setUpdateCheck(v === 'on')} />
      </Section>
    </>
  );
}

/** Das gefundene Update: laden, abbrechen, installieren. */
function Download({ update }: { update: AppUpdate }) {
  const [state, setState] = useState<'open' | 'ready' | { share: number }>(() => (isDownloaded(update) ? 'ready' : 'open'));
  const [error, setError] = useState<string | null>(null);
  const run = useRef<AbortController | null>(null);
  useEffect(() => () => run.current?.abort(), []);

  const download = async () => {
    const controller = new AbortController();
    run.current = controller;
    setError(null);
    setState({ share: 0 });
    try {
      await downloadUpdate(update, (share) => { if (!controller.signal.aborted) setState({ share }); }, controller.signal);
      if (!controller.signal.aborted) setState('ready');
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(message(e));
      setState('open');
    }
  };
  const cancel = () => { run.current?.abort(); setState('open'); };
  const install = async () => {
    setError(null);
    // Android kann die Datei inzwischen gelöscht haben.
    if (!isDownloaded(update)) {
      setError('Das Update ist nicht mehr gespeichert. Lade es noch einmal.');
      setState('open');
      return;
    }
    try {
      await installUpdate(update);
    } catch (e) {
      setError(message(e));
    }
  };

  const support = typeof state === 'object' ? 'Das Update wird geladen. Bleib so lange auf diesem Bildschirm.'
    : state === 'ready' ? 'Das Update ist geladen. Beim ersten Mal fragt Android, ob Fitaroo Apps installieren darf. Deine Trainingsdaten bleiben erhalten.'
      : `Der Download ist ${Math.ceil(update.size / 1e6)} MB groß, am besten im WLAN.`;
  return (
    <Section title={`Version ${update.version} ist da`} support={support}>
      {typeof state === 'object' && <DownloadProgress share={state.share} tag="update-laden" onCancel={cancel} />}
      {error && <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text>}
      {state === 'open' && <Button label="Update laden" onPress={download} />}
      {state === 'ready' && <Button label="Installieren" onPress={install} />}
      <View style={s.notes}>
        <Text style={s.heading}>Neu in dieser Version</Text>
        {noteEntries(update.notes).map((entry) => (
          <View key={entry} style={s.entry}>
            <Text style={s.text}>•</Text>
            <Text style={[s.text, s.flex]}>{entry}</Text>
          </View>
        ))}
      </View>
    </Section>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  notes: { gap: 8 },
  entry: { flexDirection: 'row', gap: 8 },
  heading: { color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  text: { color: C.ink, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  error: { color: C.problem, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
});
