import Ionicons from '@expo/vector-icons/Ionicons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { downloadModel, getModelStatus, openModel } from '../ai/llm';
import { createProposal, readNote, type Proposal } from '../ai/planCoach';
import type { LoadedModel } from '../ai/types';
import type { Joint } from '../db/types';
import { formatKg } from '../lib/format';
import { EXPERIENCE, GOAL, JOINT, MUSCLE, PLACE } from '../lib/labels';
import { meaningsFor, wishesFrom, type Meaning, type Reading } from '../lib/noteTerms';
import type { Interview } from '../lib/planRules';
import { C, F, R } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';
import { Button, Chip } from './ui';

type Choice = 'goal' | 'experience' | 'daysPerWeek' | 'minutes' | 'place';
const entries = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

const CHOICES: { key: Choice; question: string; options: { value: string | number; label: string }[] }[] = [
  { key: 'goal', question: 'Was möchtest du erreichen?', options: entries(GOAL) },
  { key: 'experience', question: 'Wie viel Erfahrung hast du mit Krafttraining?', options: entries(EXPERIENCE) },
  { key: 'daysPerWeek', question: 'Wie oft pro Woche willst du trainieren?', options: [2, 3, 4, 5].map((n) => ({ value: n, label: `${n}-mal` })) },
  { key: 'minutes', question: 'Wie viel Zeit hast du pro Training?', options: [30, 45, 60, 75].map((n) => ({ value: n, label: `${n} Minuten` })) },
  { key: 'place', question: 'Wo trainierst du?', options: entries(PLACE) },
];
const JOINTS_STEP = CHOICES.length;
const NOTE_STEP = JOINTS_STEP + 1;
const MEANING_LABEL: Record<Meaning, string> = { more: 'Mehr davon', pain: 'Tut weh', avoid: 'Weglassen', other: 'Egal' };

type Phase =
  | { name: 'questions' }
  | { name: 'model' }
  | { name: 'working'; label: string; share?: number }
  | { name: 'confirm'; readings: Reading[] }
  | { name: 'preview'; proposal: Proposal }
  | { name: 'failed'; message: string };

/** Hält den Bildschirm an. useKeepAwake wirft im Web, wenn die Anzeige schneller wieder verschwindet, als die Sperre greift. */
const KeepAwake = () => {
  useEffect(() => {
    const tag = 'plan-interview';
    const active = activateKeepAwakeAsync(tag);
    active.catch(() => {}); // ohne Sperre geht der Bildschirm eben aus
    return () => { active.then(() => deactivateKeepAwake(tag)).catch(() => {}); };
  }, []);
  return null;
};

/** Kurzes Interview, aus dem ein neuer Trainingsplan entsteht. */
export function PlanInterview({ onClose }: { onClose: () => void }) {
  const { exercises, plan, knownWeights, adoptPlan } = useAppStore();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<Interview>>({});
  const [joints, setJoints] = useState<Joint[]>([]);
  const [note, setNote] = useState('');
  const [phase, setPhase] = useState<Phase>({ name: 'questions' });
  const [saving, setSaving] = useState(false);
  const model = useRef<LoadedModel | null>(null);
  // Jeder Lauf hat ein eigenes Abbruchsignal. Nach dem Abbruch ändert er nichts mehr an der Anzeige.
  const run = useRef<AbortController | null>(null);

  const stop = () => {
    run.current?.abort();
    run.current = null;
    model.current?.close().catch(() => {});
    model.current = null;
  };
  useEffect(() => stop, []);

  const interview = { ...answers, joints, note } as Interview;

  const start = async (work: (signal: AbortSignal, show: (next: Phase) => void) => Promise<void>) => {
    run.current?.abort();
    const controller = new AbortController();
    run.current = controller;
    const show = (next: Phase) => { if (!controller.signal.aborted) setPhase(next); };
    try {
      await work(controller.signal, show);
    } catch (e) {
      show({ name: 'failed', message: e instanceof Error ? e.message : String(e) });
    }
  };

  const build = async (readings: Reading[], show: (next: Phase) => void) => {
    show({ name: 'working', label: 'Stellt deinen Plan zusammen' });
    const used = model.current;
    const proposal = await createProposal(exercises, interview, wishesFrom(readings, exercises), await knownWeights(),
      used?.complete ?? null, (label) => show({ name: 'working', label }));
    show({ name: 'preview', proposal });
    // Rund 1,5 GB Arbeitsspeicher, die ab hier niemand mehr braucht.
    if (model.current === used) {
      model.current = null;
      used?.close().catch(() => {});
    }
  };

  const create = (withAi: boolean) => start(async (signal, show) => {
    show({ name: 'working', label: withAi ? 'KI wird geladen' : 'Stellt deinen Plan zusammen' });
    if (withAi && !model.current) {
      const opened = await openModel();
      if (signal.aborted) return void opened.close().catch(() => {});
      model.current = opened;
    }
    if (withAi && note.trim()) show({ name: 'working', label: 'Liest deine Wünsche' });
    const readings = await readNote(model.current?.complete ?? null, note, exercises);
    if (signal.aborted) return;
    if (readings.length > 0) show({ name: 'confirm', readings });
    else await build([], show);
  });

  const download = () => start(async (signal, show) => {
    const label = 'KI wird heruntergeladen';
    show({ name: 'working', label, share: 0 });
    await downloadModel((share) => show({ name: 'working', label, share }), signal);
    if (!signal.aborted) await create(true);
  });

  const finishQuestions = () => start(async (signal, show) => {
    show({ name: 'working', label: 'Einen Moment' });
    const status = await getModelStatus().catch(() => 'unsupported' as const);
    if (signal.aborted) return;
    if (status === 'missing') show({ name: 'model' });
    else await create(status === 'ready');
  });

  const withoutAi = () => {
    stop();
    void create(false);
  };

  const back = () => {
    if (phase.name === 'questions') return step > 0 ? setStep(step - 1) : onClose();
    stop();
    setPhase({ name: 'questions' });
  };

  const adopt = async (proposal: Proposal) => {
    setSaving(true);
    try {
      await adoptPlan(proposal.plan);
      onClose();
    } catch (e) {
      setSaving(false);
      setPhase({ name: 'failed', message: e instanceof Error ? e.message : String(e) });
    }
  };

  let title = '';
  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (phase.name === 'questions' && step < CHOICES.length) {
    const { key, question, options } = CHOICES[step];
    title = question;
    body = (
      <View style={s.options}>
        {options.map(({ value, label }) => {
          const selected = answers[key] === value;
          return (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected }}
              style={({ pressed }) => [s.option, selected && s.optionOn, pressed && s.pressed]}
              onPress={() => { setAnswers({ ...answers, [key]: value }); setStep(step + 1); }}>
              <Text style={s.name}>{label}</Text>
              <Ionicons name="chevron-forward" size={20} color={C.muted} />
            </Pressable>
          );
        })}
      </View>
    );
  } else if (phase.name === 'questions' && step === JOINTS_STEP) {
    title = 'Hast du irgendwo Beschwerden?';
    body = (
      <>
        <Text style={s.support}>Übungen, die diese Stellen stark belasten, lässt der Plan weg. Kläre Schmerzen, die bleiben, bitte ärztlich ab.</Text>
        <View style={s.chips}>
          {entries(JOINT).map(({ value, label }) => (
            <Chip key={value} label={label} selected={joints.includes(value)}
              onPress={() => setJoints(joints.includes(value) ? joints.filter((j) => j !== value) : [...joints, value])} />
          ))}
        </View>
      </>
    );
    footer = <Button label={joints.length > 0 ? 'Weiter' : 'Keine Beschwerden'} onPress={() => setStep(NOTE_STEP)} />;
  } else if (phase.name === 'questions') {
    title = 'Was ist dir noch wichtig?';
    body = (
      <>
        <Text style={s.support}>Zum Beispiel Schwerpunkte, Lieblingsübungen oder was du gar nicht magst.</Text>
        <TextInput style={s.input} value={note} onChangeText={setNote} multiline maxLength={300} accessibilityLabel="Was ist dir noch wichtig?"
          placeholder="Mehr Rücken, lieber Kurzhanteln, kein Kreuzheben" placeholderTextColor={C.muted} />
      </>
    );
    footer = <Button label="Plan erstellen" onPress={finishQuestions} />;
  } else if (phase.name === 'model') {
    title = 'KI auf dein Gerät laden';
    body = (
      <Text style={s.support}>
        Die KI wird einmalig heruntergeladen (1,1 GB, am besten im WLAN). Danach läuft sie ohne Internet, und deine Angaben bleiben auf dem Gerät.
        {'\n\n'}Ohne KI stellt die App den Plan nach festen Regeln zusammen.
      </Text>
    );
    footer = (
      <>
        <Button label="KI laden" onPress={download} />
        <Button kind="text" label="Ohne KI erstellen" onPress={withoutAi} />
      </>
    );
  } else if (phase.name === 'working') {
    title = phase.label;
    const percent = phase.share === undefined ? null : Math.min(100, Math.floor(phase.share * 100));
    body = (
      <View style={s.working} accessibilityLiveRegion="polite">
        <KeepAwake />
        {percent === null ? <ActivityIndicator color={C.ice} size="large" /> : (
          <>
            <Text style={s.percent}>{percent} %</Text>
            <View style={s.track}><View style={[s.bar, { width: `${percent}%` }]} /></View>
          </>
        )}
        <Text style={[s.support, s.center]}>
          {percent === null ? 'Das kann ein paar Minuten dauern.' : 'Lass die App so lange geöffnet.'}
        </Text>
      </View>
    );
    footer = <Button kind="text" label="Abbrechen" onPress={back} />;
  } else if (phase.name === 'confirm') {
    const { readings } = phase;
    title = 'Habe ich dich richtig verstanden?';
    body = (
      <>
        <Text style={s.support}>Prüfe kurz, was mit deinen Worten gemeint ist.</Text>
        {readings.map(({ term, meaning }, i) => (
          <View key={term.word} style={s.reading}>
            <Text style={s.name}>„{term.word}“</Text>
            <View style={s.chips}>
              {meaningsFor(term).map((m) => (
                <Chip key={m} label={MEANING_LABEL[m]} selected={m === meaning}
                  onPress={() => setPhase({ name: 'confirm', readings: readings.map((r, j) => (j === i ? { term, meaning: m } : r)) })} />
              ))}
            </View>
          </View>
        ))}
      </>
    );
    footer = <Button label="Stimmt so" onPress={() => start((_signal, show) => build(readings, show))} />;
  } else if (phase.name === 'preview') {
    const { proposal } = phase;
    title = proposal.plan.name;
    body = (
      <>
        <Text style={s.support}>
          {proposal.byAi ? 'Übungen von der KI ausgewählt. ' : 'Ohne KI nach festen Regeln zusammengestellt. '}
          Die Gewichte sind leichte Startwerte oder deine zuletzt benutzten. Du kannst danach alles unter Plan ändern.
        </Text>
        {proposal.missing.length > 0 && (
          <Text style={s.support}>Keine passende Übung gibt es mit deinen Angaben für: {proposal.missing.map((m) => MUSCLE[m]).join(', ')}.</Text>
        )}
        {proposal.plan.days.map((day) => (
          <View key={day.name} style={s.card}>
            <Text style={s.day}>{day.name}</Text>
            {day.exercises.map((e) => (
              <View key={e.exerciseId} style={s.item}>
                <Text style={s.exercise}>{exercises.find((x) => x.id === e.exerciseId)?.name}</Text>
                <View style={s.target}>
                  {e.targetWeightKg > 0 && <Text style={s.weight}>{formatKg(e.targetWeightKg)} kg</Text>}
                  <Text style={s.small}>{e.targetSets} × {e.targetRepsMin}–{e.targetRepsMax}</Text>
                </View>
              </View>
            ))}
          </View>
        ))}
      </>
    );
    footer = (
      <>
        <Text style={[s.small, s.center]}>Ersetzt „{plan?.name}“. Deine trainierten Sätze bleiben gespeichert.</Text>
        <Button label="Plan übernehmen" disabled={saving} onPress={() => adopt(proposal)} />
      </>
    );
  } else if (phase.name === 'failed') {
    title = 'Das hat nicht geklappt';
    body = <Text style={s.support}>{phase.message}</Text>;
    footer = (
      <>
        <Button label="Erneut versuchen" onPress={() => { stop(); void finishQuestions(); }} />
        <Button kind="text" label="Ohne KI erstellen" onPress={withoutAi} />
      </>
    );
  }

  return (
    <Modal animationType="slide" onRequestClose={back} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={s.screen}>
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Zurück" style={s.key} onPress={back}>
            <Ionicons name="arrow-back" size={26} color={C.ink} />
          </Pressable>
          <Text style={[s.small, s.flex]}>{phase.name === 'questions' ? `Frage ${step + 1} von ${NOTE_STEP + 1}` : 'Neuer Plan'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Schließen" style={s.key} onPress={onClose}>
            <Ionicons name="close" size={26} color={C.ink} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, !footer && { paddingBottom: insets.bottom + 24 }]}>
          <Text style={s.title} accessibilityRole="header">{title}</Text>
          {body}
        </ScrollView>
        {footer && <View style={[s.footer, { paddingBottom: insets.bottom + 8 }]}>{footer}</View>}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  key: { width: 48, height: 48, borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.well },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  name: { flexShrink: 1, color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  options: { gap: 8 },
  option: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 12,
    borderRadius: R.surface, borderWidth: 1, borderColor: C.surface, backgroundColor: C.surface,
  },
  optionOn: { borderColor: C.ice },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    minHeight: 120, padding: 16, borderRadius: R.surface, borderWidth: 1, borderColor: C.outline, backgroundColor: C.surface,
    color: C.ink, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlignVertical: 'top',
  },
  working: { alignItems: 'center', gap: 16, paddingVertical: 48 },
  percent: { color: C.ink, fontFamily: F.number, fontSize: 56, fontVariant: ['tabular-nums'] },
  track: { alignSelf: 'stretch', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.well },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.ice },
  reading: { gap: 12, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  card: { backgroundColor: C.surface, borderRadius: R.surface, paddingHorizontal: 16, paddingTop: 16 },
  day: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, paddingBottom: 12 },
  item: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: C.rule },
  exercise: { flex: 1, minWidth: 0, color: C.ink, fontFamily: F.regular, fontSize: 16, lineHeight: 22 },
  target: { alignItems: 'flex-end' },
  weight: { color: C.ink, fontFamily: F.number, fontSize: 20, lineHeight: 24 },
  footer: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
});
