import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Joint } from '../db/types';
import { formatKg } from '../lib/format';
import { EXPERIENCE, GOAL, JOINT, MUSCLE, PLACE } from '../lib/labels';
import { targetText } from '../lib/ladders';
import { meaningsFor, readNote, wishesFrom, type Meaning, type Reading } from '../lib/noteTerms';
import { proposePlan, stepsFor, type Interview, type Proposal } from '../lib/planRules';
import { C, F, R } from '../lib/theme';
import { WEEK_GOALS } from '../lib/week';
import { useAppStore } from '../store/useAppStore';
import { Sheet } from './Sheet';
import { Button, Chip, useGuardedPress } from './ui';

type Choice = 'goal' | 'experience' | 'place' | 'days' | 'minutes';
const entries = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

const CHOICES: Record<Choice, { question: string; options: { value: string | number; label: string }[] }> = {
  goal: { question: 'Was möchtest du erreichen?', options: entries(GOAL) },
  experience: { question: 'Wie viel Erfahrung hast du mit Krafttraining?', options: entries(EXPERIENCE) },
  place: { question: 'Wo trainierst du meistens?', options: (['gym', 'dumbbells', 'none'] as const).map((value) => ({ value, label: PLACE[value] })) },
  days: { question: 'Wie oft möchtest du pro Woche trainieren?', options: WEEK_GOALS.map((n) => ({ value: n, label: n === 1 ? '1 Mal' : `${n} Mal` })) },
  minutes: { question: 'Wie lange soll ein Training dauern?', options: [10, 20, 30, 45].map((n) => ({ value: n, label: `${n} Minuten` })) },
};

/** Hilfe unter der Frage. */
const SUPPORT: Partial<Record<Choice, string>> = {
  place: 'Bist du mal woanders, wechselst du den Ort für den Tag mit einem Tipp.',
  days: 'An welchen Tagen, entscheidest du jede Woche neu. Auch ein Spaziergang ab 10 Minuten zählt.',
};

const MEANING_LABEL: Record<Meaning, string> = { more: 'Mehr davon', pain: 'Tut weh', avoid: 'Weglassen', other: 'Egal' };

type Phase =
  | { name: 'questions' }
  | { name: 'confirm'; readings: Reading[] }
  | { name: 'preview'; proposal: Proposal }
  | { name: 'failed'; message: string };

/** Erscheint unter dem Finger, der gerade „Weiter“ getippt hat. Ein doppelter Tipp soll sie nicht auslösen. */
function GuardedButton({ onPress, ...props }: ComponentProps<typeof Button>) {
  return <Button {...props} onPress={useGuardedPress(onPress)} />;
}

/** Antwort, die gleich zur nächsten Frage führt. Dort liegt an derselben Stelle wieder eine Antwort. */
function Option({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={useGuardedPress(onPress)}
      style={({ pressed }) => [s.option, selected && s.optionOn, pressed && s.pressed]}>
      <Text style={s.name}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={C.muted} />
    </Pressable>
  );
}

/** Kurzes Interview, aus dem ein neuer Trainingsplan entsteht. */
export function PlanInterview({ onClose }: { onClose: () => void }) {
  const { exercises, plan, profile, knownWeights, adoptPlan } = useAppStore();
  const [known] = useState(profile);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<Pick<Interview, Choice>>>({ goal: known.goal ?? undefined, experience: known.experience ?? undefined });
  const [joints, setJoints] = useState<Joint[]>(known.joints ?? []);
  const [note, setNote] = useState('');
  const [phase, setPhase] = useState<Phase>({ name: 'questions' });
  const [saving, setSaving] = useState(false);

  const steps = stepsFor(known);
  const current = steps[step];
  const interview = { ...answers, joints } as Interview;

  const build = async (readings: Reading[]) => {
    try {
      setPhase({ name: 'preview', proposal: proposePlan(exercises, interview, wishesFrom(readings, exercises), await knownWeights()) });
    } catch (e) {
      setPhase({ name: 'failed', message: e instanceof Error ? e.message : String(e) });
    }
  };

  const finishQuestions = () => {
    const readings = readNote(note, exercises);
    if (readings.length > 0) setPhase({ name: 'confirm', readings });
    else void build([]);
  };

  const back = () => {
    if (phase.name === 'questions') return step > 0 ? setStep(step - 1) : onClose();
    setPhase({ name: 'questions' });
  };

  const adopt = async (proposal: Proposal) => {
    setSaving(true);
    try {
      await adoptPlan(proposal.plan, { goal: answers.goal, experience: answers.experience, joints });
      onClose();
    } catch (e) {
      setSaving(false);
      setPhase({ name: 'failed', message: e instanceof Error ? e.message : String(e) });
    }
  };

  let title = '';
  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (phase.name === 'questions' && current !== 'joints' && current !== 'note') {
    const key = current;
    const { question, options } = CHOICES[key];
    title = question;
    body = (
      <View style={s.options}>
        {SUPPORT[key] && <Text style={[s.support, { paddingBottom: 8 }]}>{SUPPORT[key]}</Text>}
        {options.map(({ value, label }) => {
          const selected = answers[key] === value;
          return (
            <Option key={`${key} ${value}`} label={label} selected={selected} onPress={() => {
              setAnswers({ ...answers, [key]: value });
              setStep(step + 1);
            }} />
          );
        })}
      </View>
    );
  } else if (phase.name === 'questions' && current === 'joints') {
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
    footer = <GuardedButton key="joints" label={joints.length > 0 ? 'Weiter' : 'Keine Beschwerden'} onPress={() => setStep(step + 1)} />;
  } else if (phase.name === 'questions') {
    title = 'Was ist dir noch wichtig?';
    body = (
      <>
        <Text style={s.support}>Zum Beispiel Schwerpunkte, Lieblingsübungen oder was du gar nicht magst.</Text>
        <TextInput style={s.input} value={note} onChangeText={setNote} multiline maxLength={300} accessibilityLabel="Was ist dir noch wichtig?"
          placeholder="Mehr Rücken, lieber Kurzhanteln, kein Kreuzheben" placeholderTextColor={C.outline} />
      </>
    );
    footer = <GuardedButton key="note" label="Plan erstellen" onPress={() => finishQuestions()} />;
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
    footer = <GuardedButton key="stimmt" label="Stimmt so" onPress={() => build(readings)} />;
  } else if (phase.name === 'preview') {
    const { proposal } = phase;
    title = proposal.plan.name;
    body = (
      <>
        <Text style={s.support}>
          {proposal.plan.days.length > 1 && 'Diese Trainings wechseln sich ab, die Wochentage sind frei. '}
          Die Gewichte sind leichte Startwerte oder deine zuletzt benutzten. Du kannst danach alles unter Plan ändern.
        </Text>
        {proposal.missing.length > 0 && (
          <Text style={s.support}>Keine passende Übung gibt es mit deinen Angaben für: {proposal.missing.map((m) => MUSCLE[m]).join(', ')}.</Text>
        )}
        {proposal.plan.days.map((day) => (
          <View key={day.name} style={s.card}>
            {day.place && <Text style={s.small}>{PLACE[day.place]}</Text>}
            <Text style={s.day}>{day.name}</Text>
            {day.exercises.map((e) => (
              <View key={e.exerciseId} style={s.item}>
                <Text style={s.exercise}>{exercises.find((x) => x.id === e.exerciseId)?.name}</Text>
                <View style={s.target}>
                  {e.targetWeightKg > 0 && <Text style={s.weight}>{formatKg(e.targetWeightKg)} kg</Text>}
                  <Text style={s.small}>{targetText(e.exerciseId, e)}</Text>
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
        <GuardedButton key="uebernehmen" label="Plan übernehmen" disabled={saving} onPress={() => adopt(proposal)} />
      </>
    );
  } else if (phase.name === 'failed') {
    title = 'Das hat nicht geklappt';
    body = <Text style={s.support}>{phase.message}</Text>;
    footer = <GuardedButton key="nochmal" label="Erneut versuchen" onPress={() => finishQuestions()} />;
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
  reading: { gap: 12, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  card: { backgroundColor: C.surface, borderRadius: R.surface, paddingHorizontal: 16, paddingTop: 16 },
  day: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, paddingBottom: 12 },
  item: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: C.rule },
  exercise: { flex: 1, minWidth: 0, color: C.ink, fontFamily: F.regular, fontSize: 16, lineHeight: 22 },
  target: { alignItems: 'flex-end' },
  weight: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 24 },
});
