import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Cardio, CardioLog, PlanDay } from '../db/types';
import { formatKg, parseNumber } from '../lib/format';
import { finishedTaro, moodFor } from '../lib/taro';
import { PLACE } from '../lib/labels';
import { C, F } from '../lib/theme';
import { elapsedSeconds, minutesOf } from '../lib/week';
import { viewFor, type WorkoutView } from '../lib/workout';
import { useAppStore, useStorePart } from '../store/useAppStore';
import { Clock } from './Clock';
import { Taro } from './Taro';
import { BigButton, BigStepper, useUsableHeight } from './ui';

/** Ausdauertraining: Start, Uhr, Eintragen, Abschluss. Der Stand der Uhr liegt in der Datenbank. */
export function CardioView({ viewKey, day, target, log }: { viewKey: string; day: PlanDay; target: Cardio; log: CardioLog | null }) {
  const { startCardio, pauseCardio, finishCardio, discardCardio, changeWorkoutView } = useStorePart('startCardio', 'pauseCardio', 'finishCardio', 'discardCardio', 'changeWorkoutView');
  const taro = finishedTaro(useUsableHeight());
  // Liegt im Store, damit Eingetipptes beim Verlassen des Bildschirms stehen bleibt.
  const form = viewFor(useAppStore((st) => st.workoutView), viewKey).cardioForm;
  const setForm = (cardioForm: WorkoutView['cardioForm']) => changeWorkoutView(viewKey, { cardioForm });
  const [discarding, setDiscarding] = useState(false);
  const [failed, setFailed] = useState(false);

  // Die Nachfrage gilt nur kurz. Sonst löscht viel später ein einzelner Tipp das Training.
  useEffect(() => {
    if (!discarding) return;
    const timer = setTimeout(() => setDiscarding(false), 4000);
    return () => clearTimeout(timer);
  }, [discarding]);

  const attempt = async (task: () => Promise<void>) => {
    try {
      await task();
      setFailed(false);
      setDiscarding(false);
      return true;
    } catch (e) {
      console.warn('Das Training konnte nicht gespeichert werden.', e);
      setFailed(true);
      return false;
    }
  };

  const enter = (minutes: number) => setForm({ minutes: String(minutes), km: log?.distanceKm ? formatKg(log.distanceKm) : '' });
  const discard = (label: string) => (
    <BigButton key={discarding ? 'wirklich' : 'verwerfen'} careful={discarding} kind="text" label={discarding ? `Wirklich ${label.toLowerCase()}?` : label}
      onPress={async () => { if (discarding) await attempt(discardCardio); else setDiscarding(true); }} />
  );
  const error = failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>;
  const goal = `Ziel: ${target.minutes} Minuten`;

  if (form) {
    const minutes = parseNumber(form.minutes);
    const km = form.km.trim() === '' ? null : parseNumber(form.km);
    const minutesOk = minutes !== null && Number.isInteger(minutes) && minutes > 0 && minutes <= 1440;
    const kmOk = form.km.trim() === '' || km !== null;
    return (
      <>
        <ScrollView key="eintragen" contentContainerStyle={s.content} style={s.flex} keyboardShouldPersistTaps="handled">
          <Text style={s.title} accessibilityRole="header">Wie lange und wie weit?</Text>
          <BigStepper name="Dauer" unit="Minuten" value={form.minutes} onChange={(v) => setForm({ ...form, minutes: v })} step={1} min={1} valid={minutesOk} />
          <BigStepper name="Strecke" unit="Kilometer" value={form.km} onChange={(v) => setForm({ ...form, km: v })} step={0.5} valid={kmOk} placeholder="0" />
          <Text style={s.support}>Die Kilometer kannst du leer lassen.</Text>
          {error}
        </ScrollView>
        <View style={s.footer}>
          <BigButton key="zurueck" kind="text" label="Zurück" onPress={() => setForm(null)} />
          <BigButton key="speichern" label="Speichern" disabled={!minutesOk || !kmOk} onPress={async () => {
            if (minutesOk && await attempt(() => finishCardio(minutes * 60, km || null))) setForm(null);
          }} />
        </View>
      </>
    );
  }

  if (log?.finished) {
    return (
      <>
        <View style={[s.content, s.flex]}>
          {taro > 0 && <Taro mood={moodFor('finished')} height={taro} />}
          <Text style={s.title} accessibilityRole="header">Geschafft für heute!</Text>
          <Text style={s.value}>{minutesOf(log.seconds)} Minuten{log.distanceKm ? `, ${formatKg(log.distanceKm)} km` : ''}</Text>
          {error}
        </View>
        <View style={s.footer}>
          <View style={s.row}>
            {discard('Löschen')}
            <BigButton key="aendern" kind="text" label="Ändern" onPress={() => enter(minutesOf(log.seconds))} />
          </View>
          <BigButton key="start" label="Zur Startseite" onPress={() => router.dismissTo('/')} />
        </View>
      </>
    );
  }

  if (!log) {
    return (
      <>
        <View style={[s.content, s.flex]}>
          {taro > 0 && !failed && <Taro mood={moodFor('cardio')} height={taro} />}
          <Text style={s.title} accessibilityRole="header">{day.name}</Text>
          <Text style={s.value}>{target.minutes} Minuten</Text>
          {day.place && <Text style={s.support}>{PLACE[day.place]}</Text>}
          {error}
        </View>
        <View style={s.footer}>
          <BigButton key="ohne" kind="text" label="Ohne Uhr eintragen" onPress={() => enter(target.minutes)} />
          <BigButton key="los" label="Los geht’s" onPress={async () => { await attempt(startCardio); }} />
        </View>
      </>
    );
  }

  const running = log.runningSince !== null;
  return (
    <>
      <View style={[s.content, s.flex]}>
        <Text style={s.title} accessibilityRole="header">{running ? day.name : 'Pause'}</Text>
        <RunningClock log={log} targetSeconds={target.minutes * 60} goal={goal} />
        {error}
      </View>
      <View style={s.footer}>
        {running ? (
          <>
            <BigButton key="pause" kind="text" label="Pause" onPress={async () => { await attempt(pauseCardio); }} />
            <BigButton key="fertig" label="Fertig" onPress={async () => {
              const seconds = elapsedSeconds(log, Date.now());
              if (await attempt(pauseCardio)) enter(minutesOf(seconds));
            }} />
          </>
        ) : (
          <>
            <View style={s.row}>
              {discard('Verwerfen')}
              <BigButton key="beenden" kind="text" label="Fertig" onPress={() => enter(minutesOf(log.seconds))} />
            </View>
            <BigButton key="weiter" label="Weiter" onPress={async () => { await attempt(startCardio); }} />
          </>
        )}
      </View>
    </>
  );
}

/** Eigene Komponente, damit nur die Uhr viermal pro Sekunde neu gezeichnet wird. */
function RunningClock({ log, targetSeconds, goal }: { log: CardioLog; targetSeconds: number; goal: string }) {
  const [now, setNow] = useState(() => Date.now());
  const running = log.runningSince !== null;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [running]);
  const seconds = elapsedSeconds(log, now);
  const share = Math.min(100, (seconds / targetSeconds) * 100);
  return (
    <>
      <Clock seconds={seconds} />
      <View style={s.track}><View style={[s.bar, { width: `${share}%` }]} /></View>
      <Text style={s.support}>{seconds >= targetSeconds ? 'Ziel geschafft!' : goal}</Text>
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 16 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 32, lineHeight: 40, textAlign: 'center' },
  value: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  track: { alignSelf: 'stretch', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.track },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.accent },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  footer: { paddingHorizontal: 16, gap: 4 },
});
