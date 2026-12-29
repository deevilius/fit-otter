import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { downloadModel, getModelStatus, openModel } from '../ai/llm';
import { createProposal, readNote, type Proposal } from '../ai/planCoach';
import type { LoadedModel } from '../ai/types';
import type { Joint } from '../db/types';
import { formatKg } from '../lib/format';
import { EXPERIENCE, GOAL, JOINT, MUSCLE, PLACE, WEEKDAY } from '../lib/labels';
import { meaningsFor, wishesFrom, type Meaning, type Reading } from '../lib/noteTerms';
import { countDays, EMPTY_WEEK, MAX_STRENGTH_DAYS, stepsFor, type DayChoice, type Interview, type Week } from '../lib/planRules';
import { moodFor } from '../lib/klotz';
import { C, F, R } from '../lib/theme';
import { useAppStore } from '../store/useAppStore';
import { Klotz } from './Klotz';
import { KeepAwake, Sheet } from './Sheet';
import { Button, Chip } from './ui';
import { DayOptions, WeekRows } from './WeekPicker';

type Choice = 'goal' | 'experience' | 'minutes' | 'cardioMinutes';
const entries = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

const minutes = (...values: number[]) => values.map((n) => ({ value: n, label: `${n} Minuten` }));
const CHOICES: Record<Choice, { question: string; options: { value: string | number; label: string }[] }> = {
  goal: { question: 'Was möchtest du erreichen?', options: entries(GOAL) },
  experience: { question: 'Wie viel Erfahrung hast du mit Krafttraining?', options: entries(EXPERIENCE) },
  minutes: { question: 'Wie viel Zeit hast du pro Krafttraining?', options: minutes(30, 45, 60, 75) },
  cardioMinutes: { question: 'Wie lange soll ein Ausdauertraining dauern?', options: minutes(20, 30, 45, 60) },
};

const MEANING_LABEL: Record<Meaning, string> = { more: 'Mehr davon', pain: 'Tut weh', avoid: 'Weglassen', other: 'Egal' };

type Phase =
  | { name: 'questions' }
  | { name: 'model' }
  | { name: 'working'; label: string; share?: number }
  | { name: 'confirm'; readings: Reading[] }
  | { name: 'preview'; proposal: Proposal }
  | { name: 'failed'; message: string };

/** Kurzes Interview, aus dem ein neuer Trainingsplan entsteht. */
export function PlanInterview({ onClose }: { onClose: () => void }) {
  const { exercises, plan, profile, knownWeights, adoptPlan } = useAppStore();
  const [known] = useState(profile);
  const [step, setStep] = useState(0);
  const [week, setWeek] = useState<Week>(EMPTY_WEEK);
  /** Wochentag, für den gerade gewählt wird. */
  const [picking, setPicking] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Partial<Pick<Interview, Choice>>>({ goal: known.goal ?? undefined, experience: known.experience ?? undefined });
  const [joints, setJoints] = useState<Joint[]>(known.joints ?? []);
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

  const steps = stepsFor(week, known);
  const current = steps[step];
  const strengthDays = countDays(week, 'strength');
  const interview = { ...answers, week, joints, note } as Interview;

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

  const build = async (readings: Reading[], show: (next: Phase) => void, input = interview) => {
    show({ name: 'working', label: 'Stellt deinen Plan zusammen' });
    const used = model.current;
    const proposal = await createProposal(exercises, input, wishesFrom(readings, exercises), await knownWeights(),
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

  const finishQuestions = (input = interview) => start(async (signal, show) => {
    if (strengthDays === 0) return build([], show, input); // für Ausdauer gibt es nichts auszuwählen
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
    if (picking !== null) return setPicking(null);
    if (phase.name === 'questions') return step > 0 ? setStep(step - 1) : onClose();
    stop();
    setPhase({ name: 'questions' });
  };

  const adopt = async (proposal: Proposal) => {
    setSaving(true);
    try {
      // Reine Ausdauerwochen fragen nicht nach Ziel, Erfahrung und Beschwerden.
      await adoptPlan(proposal.plan, strengthDays > 0 ? { goal: answers.goal, experience: answers.experience, joints } : {});
      onClose();
    } catch (e) {
      setSaving(false);
      setPhase({ name: 'failed', message: e instanceof Error ? e.message : String(e) });
    }
  };

  let title = '';
  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (phase.name === 'questions' && picking !== null) {
    title = WEEKDAY[picking];
    const choose = (choice: DayChoice | null) => {
      setWeek(week.map((d, i) => (i === picking ? choice : d)));
      setPicking(null);
    };
    body = <DayOptions value={week[picking]} onChoose={choose} />;
  } else if (phase.name === 'questions' && current === 'week') {
    title = 'Wie sieht deine Woche aus?';
    const tooMany = strengthDays > MAX_STRENGTH_DAYS;
    body = (
      <>
        <Text style={s.support}>Tippe auf einen Tag und wähle, was du dort machen möchtest.</Text>
        {(known.goal || known.experience) && (
          <Text style={s.support}>Aus deinem Profil: {[known.goal && GOAL[known.goal], known.experience && EXPERIENCE[known.experience]].filter(Boolean).join(', ')}. Ändern kannst du das unter Profil.</Text>
        )}
        <WeekRows week={week} onPick={setPicking} />
      </>
    );
    footer = (
      <>
        {tooMany && <Text style={[s.support, s.center]}>Lass mindestens einen Tag ohne Krafttraining, damit sich deine Muskeln erholen.</Text>}
        <Button label="Weiter" disabled={tooMany || week.every((d) => d === null)} onPress={() => setStep(1)} />
      </>
    );
  } else if (phase.name === 'questions' && current !== 'joints' && current !== 'note' && current !== 'week') {
    const key = current;
    const { question, options } = CHOICES[key];
    title = question;
    body = (
      <View style={s.options}>
        {options.map(({ value, label }) => {
          const selected = answers[key] === value;
          return (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected }}
              style={({ pressed }) => [s.option, selected && s.optionOn, pressed && s.pressed]}
              onPress={() => {
                const next = { ...answers, [key]: value };
                setAnswers(next);
                if (step + 1 < steps.length) setStep(step + 1);
                else void finishQuestions({ ...interview, ...next } as Interview);
              }}>
              <Text style={s.name}>{label}</Text>
              <Ionicons name="chevron-forward" size={20} color={C.muted} />
            </Pressable>
          );
        })}
      </View>
    );
  } else if (phase.name === 'questions' && current === 'joints') {
    title = 'Hast du irgendwo Beschwerden?';
    body = (
      <>
        <Text style={s.support}>Übungen, die diese Stellen stark belasten, lässt der Plan weg. Kläre Schmerzen, die bleiben, bitte ärztlich ab.{countDays(week, 'cardio') > 0 && ' Deine Ausdauertage ändern sich dadurch nicht.'}</Text>
        <View style={s.chips}>
          {entries(JOINT).map(({ value, label }) => (
            <Chip key={value} label={label} selected={joints.includes(value)}
              onPress={() => setJoints(joints.includes(value) ? joints.filter((j) => j !== value) : [...joints, value])} />
          ))}
        </View>
      </>
    );
    footer = <Button label={joints.length > 0 ? 'Weiter' : 'Keine Beschwerden'} onPress={() => setStep(step + 1)} />;
  } else if (phase.name === 'questions') {
    title = 'Was ist dir noch wichtig?';
    body = (
      <>
        <Text style={s.support}>Zum Beispiel Schwerpunkte, Lieblingsübungen oder was du gar nicht magst.</Text>
        <TextInput style={s.input} value={note} onChangeText={setNote} multiline maxLength={300} accessibilityLabel="Was ist dir noch wichtig?"
          placeholder="Mehr Rücken, lieber Kurzhanteln, kein Kreuzheben" placeholderTextColor={C.muted} />
      </>
    );
    footer = <Button label="Plan erstellen" onPress={() => finishQuestions()} />;
  } else if (phase.name === 'model') {
    title = 'KI auf dein Gerät laden';
    body = (
      <Text style={s.support}>
        Die KI wird einmalig heruntergeladen (1,1 GB, am besten im WLAN). Danach läuft sie ohne Internet und wertet deine Angaben nur auf dem Gerät aus.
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
        {percent === null ? (joints.length > 0 ? <ActivityIndicator color={C.accent} size="large" /> : <Klotz mood={moodFor('working')} height={140} />) : (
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
          {strengthDays === 0 ? 'Du kannst Tage und Dauer danach unter Plan ändern.' : proposal.byAi ? 'Übungen von der KI ausgewählt. ' : 'Ohne KI nach festen Regeln zusammengestellt. '}
          {strengthDays > 0 && 'Die Gewichte sind leichte Startwerte oder deine zuletzt benutzten. Du kannst danach alles unter Plan ändern.'}
        </Text>
        {proposal.missing.length > 0 && (
          <Text style={s.support}>Keine passende Übung gibt es mit deinen Angaben für: {proposal.missing.map((m) => MUSCLE[m]).join(', ')}.</Text>
        )}
        {WEEKDAY.map((weekday, i) => ({ weekday, day: proposal.plan.days.find((d) => d.weekday === i) })).map(({ weekday, day }) => (day ? (
          <View key={weekday} style={s.card}>
            <Text style={s.small}>{weekday}{day.place && `, ${PLACE[day.place]}`}</Text>
            <Text style={s.day}>{day.name}{day.cardio && `, ${day.cardio.minutes} Minuten`}</Text>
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
        ) : <Text key={weekday} style={[s.small, s.rest]}>{weekday}: Ruhetag</Text>))}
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
    <Sheet caption={phase.name === 'questions' ? `Frage ${step + 1} von ${steps.length}` : 'Neuer Plan'} title={title} footer={footer}
      onBack={back} onClose={onClose}>
      {body}
    </Sheet>
  );
}

const s = StyleSheet.create({
  center: { textAlign: 'center' },
  pressed: { opacity: 0.6 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  name: { flexShrink: 1, color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 22 },
  options: { gap: 8 },
  option: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 12,
    borderRadius: R.surface, borderWidth: 3, borderColor: C.surface, backgroundColor: C.surface,
  },
  optionOn: { borderColor: C.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    minHeight: 120, padding: 16, borderRadius: R.surface, borderWidth: 1, borderColor: C.outline, backgroundColor: C.surface,
    color: C.ink, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlignVertical: 'top',
  },
  working: { alignItems: 'center', gap: 16, paddingVertical: 48 },
  percent: { color: C.ink, fontFamily: F.semi, fontSize: 56, fontVariant: ['tabular-nums'] },
  track: { alignSelf: 'stretch', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.track },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.accent },
  reading: { gap: 12, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  card: { backgroundColor: C.surface, borderRadius: R.surface, paddingHorizontal: 16, paddingTop: 16 },
  day: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, paddingBottom: 12 },
  rest: { paddingHorizontal: 16 },
  item: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: C.rule },
  exercise: { flex: 1, minWidth: 0, color: C.ink, fontFamily: F.regular, fontSize: 16, lineHeight: 22 },
  target: { alignItems: 'flex-end' },
  weight: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 24 },
});
