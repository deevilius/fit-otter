import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Choices, Section } from '../components/Choices';
import { DumbbellSection } from '../components/DumbbellSection';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { REMIND_TEXT } from '../components/ReminderChoice';
import { Taro } from '../components/Taro';
import { BigButton, BigRow, Chip, useUsableHeight } from '../components/ui';
import { GUIDES } from '../content/exercises';
import type { Exercise } from '../db/types';
import { toggledKg, withDumbbells } from '../lib/dumbbells';
import { formatKg } from '../lib/format';
import { JOINT, MUSCLE, PLACE, VENUE, WHY } from '../lib/labels';
import { targetText } from '../lib/ladders';
import { answered, DAYS, enduranceTip, focusFor, interviewFrom, MINUTES, profileFrom, pullTip, startAnswers, toggled, STEPS, type Answers, type Step } from '../lib/onboarding';
import type { Proposal } from '../lib/planRules';
import { goalReps } from '../lib/progression';
import type { Mood } from '../lib/taro';
import { C, F, R } from '../lib/theme';
import { canRemind } from '../reminders/notifier';
import { useAppStore, useStorePart } from '../store/useAppStore';

const entries = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

const TITLE: Record<Step, string> = {
  welcome: 'Hallo, ich bin Taro!',
  why: 'Was wünschst du dir?',
  place: 'Wo trainierst du?',
  joints: 'Tut dir etwas weh?',
  goal: 'Wie viel passt in deine Woche?',
  plan: 'Dein Plan steht!',
};
/** Wo es um Beschwerden geht, bleibt Taro weg. */
const TARO: Partial<Record<Step, Mood>> = { why: 'ask', place: 'ready', goal: 'think', plan: 'cheer' };

/** Kennenlernen beim ersten Start und Fragen für einen neuen Plan. Endet mit dem persönlichen Plan. */
export default function OnboardingScreen() {
  const { plan: activePlan, profile, exercises, onboarded, sets, lastTrained, proposePlan, adoptPlan, postponeOnboarding } = useStorePart('plan', 'profile', 'exercises', 'onboarded', 'sets', 'lastTrained', 'proposePlan', 'adoptPlan', 'postponeOnboarding');
  const insets = useSafeAreaInsets();
  const usable = useUsableHeight();
  // Beim Übernehmen ändert sich der Stand, diese Ansicht soll dabei bleiben, wie sie ist.
  const [again] = useState(onboarded);
  const [plan] = useState(activePlan);
  const steps = STEPS.filter((x) => x !== 'welcome' || !again);
  const [step, setStep] = useState<Step>(steps[0]);
  const [answers, setAnswers] = useState<Answers>(() => startAnswers(profile, plan, onboarded));
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Der Plan ist übernommen, offen ist nur noch die Frage nach Erinnerungen. */
  const [adopted, setAdopted] = useState<{ start: boolean } | null>(null);

  const at = steps.indexOf(step);
  const patch = (next: Partial<Answers>) => setAnswers((now) => ({ ...now, ...next }));

  const close = () => {
    postponeOnboarding();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const leave = (start: boolean) => {
    router.dismissTo('/');
    if (start) router.navigate('/workout');
  };

  // Ein Doppeltipp soll nicht zwei Fragen überspringen.
  const wentBack = useRef(0);
  const back = () => {
    if (adopted) {
      leave(adopted.start);
      return true;
    }
    if (Date.now() - wentBack.current < 400) return true;
    wentBack.current = Date.now();
    setError(null);
    if (at > 0) setStep(steps[at - 1]);
    else if (plan) close();
    else return false; // Ganz am Anfang verlässt Zurück die App.
    return true;
  };

  // Die Zurück-Taste von Android geht wie der Pfeil eine Frage zurück.
  const latestBack = useRef(back);
  useEffect(() => { latestBack.current = back; });
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => latestBack.current());
    return () => sub.remove();
  }, []));

  const next = async () => {
    setError(null);
    if (step !== 'goal') return setStep(steps[at + 1]);
    const interview = interviewFrom(answers, profile);
    if (!interview) return setStep('why');
    try {
      setProposal(await proposePlan(interview, focusFor(answers.whys), answers.dumbbells ? answers.dumbbellKg : []));
      setStep('plan');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  // Beide Tasten übernehmen den Plan, aber nur einmal.
  const adopting = useRef(false);
  const adopt = async (start: boolean) => {
    if (!proposal || adopting.current) return;
    adopting.current = true;
    setError(null);
    try {
      await adoptPlan(proposal.plan, profileFrom(answers, profile));
    } catch (e) {
      console.warn('Der Plan konnte nicht gespeichert werden.', e);
      adopting.current = false;
      return setError('Der Plan konnte nicht gespeichert werden. Versuch es noch einmal.');
    }
    if (canRemind && useAppStore.getState().remind === null) setAdopted({ start });
    else leave(start);
  };

  if (adopted) return <ReminderQuestion onDone={() => leave(adopted.start)} />;

  const mood = TARO[step];
  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        {at > 0 ? <Key label="Zurück" icon="arrow-back" onPress={back} /> : <View style={s.key} />}
        <View style={s.track} accessible accessibilityLabel={`Schritt ${at + 1} von ${steps.length}`}>
          {steps.map((x, i) => <View key={x} style={[s.part, i <= at && s.partDone]} />)}
        </View>
        {/* Ohne Plan gibt es nichts, wohin man zurückkönnte. */}
        {plan ? <Key label="Schließen" icon="close" onPress={close} /> : <View style={s.key} />}
      </View>

      <ScrollView key={step} contentContainerStyle={[s.content, step === 'welcome' && s.welcome]}>
        {step === 'welcome' && <Taro mood="cheer" height={Math.max(140, Math.min(260, usable - 480))} />}
        <View style={s.titleRow}>
          <Text style={[s.title, step === 'welcome' && s.center]} accessibilityRole="header">{TITLE[step]}</Text>
          {mood && <Taro mood={mood} height={96} />}
        </View>

        {step === 'welcome' && (
          <Text style={[s.support, s.center]}>
            {lastTrained !== null ? 'Fitaroo ist jetzt neu, und ich trainiere mit dir. Wir stellen deinen Plan einmal frisch zusammen. Deine Trainings und Gewichte bleiben.'
              : 'Ich trainiere mit dir und zeige dir jede Übung. Beantworte vier kurze Fragen, dann steht dein erstes Training.'}
          </Text>
        )}

        {step === 'why' && (
          <>
            <Text style={s.support}>Du kannst mehrere Ziele auswählen.</Text>
            {entries(WHY).map(({ value, label }) => (
              <BigRow multi key={value} label={label} selected={answers.whys.includes(value)} onPress={() => setAnswers((now) => ({ ...now, whys: toggled(now.whys, value) }))} />
            ))}
          </>
        )}

        {step === 'place' && (
          <>
            {entries(VENUE).map(({ value, label }) => (
              <BigRow key={value} label={label} selected={answers.venue === value} onPress={() => patch({ venue: value })} />
            ))}
            {answers.venue !== null && answers.venue !== 'gym' && (
              <Section title="Hast du zu Hause Kurzhanteln?">
                <Choices options={[{ value: 'yes', label: 'Ja' }, { value: 'no', label: 'Nein' }]} selected={(v) => answers.dumbbells === (v === 'yes')}
                  onPress={(v) => patch({ dumbbells: v === 'yes' })} />
              </Section>
            )}
            {answers.venue !== null && answers.venue !== 'gym' && answers.dumbbells && (
              <DumbbellSection selected={answers.dumbbellKg} onToggle={(kg) => setAnswers((now) => ({ ...now, dumbbellKg: toggledKg(now.dumbbellKg, kg) }))} />
            )}
            {answers.venue === 'both' && <Text style={s.support}>Dein Plan gilt fürs Studio. Bist du zu Hause, tauschst du die Übungen für den Tag mit einem Tipp.</Text>}
          </>
        )}

        {step === 'joints' && (
          <>
            <Text style={s.support}>Tipp an, was dir Beschwerden macht. Übungen, die diese Stellen stark belasten, lässt dein Plan weg.</Text>
            <View style={s.chips}>
              {entries(JOINT).map(({ value, label }) => (
                <Chip key={value} label={label} selected={answers.joints.includes(value)}
                  onPress={() => setAnswers((now) => ({ ...now, joints: now.joints.includes(value) ? now.joints.filter((j) => j !== value) : [...now.joints, value] }))} />
              ))}
            </View>
            <Section title="Frag vorher in deiner Arztpraxis" support="Bei Schmerzen in der Brust, Schwindel, einer Herzerkrankung, nach einer frischen Operation oder in der Schwangerschaft. Auch bei Schmerzen, die nicht weggehen." />
          </>
        )}

        {step === 'goal' && (
          <>
            <Section title="Trainings pro Woche" support="An welchen Tagen, ist egal. Auch ein Spaziergang ab 10 Minuten zählt.">
              <Choices options={DAYS.map((value) => ({ value, label: String(value) }))} selected={(n) => answers.days === n} onPress={(days) => patch({ days })} />
            </Section>
            <Section title="Dauer eines Trainings">
              <Choices options={MINUTES.map((value) => ({ value, label: `${value} Minuten` }))} selected={(n) => answers.minutes === n} onPress={(minutes) => patch({ minutes })} />
            </Section>
          </>
        )}

        {step === 'plan' && proposal && <PlanPreview proposal={proposal} exercises={exercises} dumbbellKg={answers.dumbbells ? answers.dumbbellKg : []} tip={enduranceTip(answers.whys)} pull={pullTip(proposal.plan.days[0].place === 'none' ? 'none' : null, answers.joints)} both={answers.venue === 'both'} replaces={plan?.name ?? null}
          known={lastTrained !== null} begun={sets.length > 0} />}
      </ScrollView>

      <View style={[s.footer, { paddingBottom: insets.bottom + 16 }]}>
        {error && <Text style={[s.support, { color: C.problem }]}>{error}</Text>}
        {step === 'plan' ? (
          <>
            <BigButton key="start" label="Jetzt starten" onPress={() => adopt(true)} />
            <BigButton key="later" kind="text" label="Später trainieren" onPress={() => adopt(false)} />
          </>
        ) : (
          <BigButton key={step} label={step === 'welcome' ? 'Los geht’s' : step === 'joints' && answers.joints.length === 0 ? 'Keine Beschwerden' : 'Weiter'}
            disabled={!answered(step, answers)} onPress={next} />
        )}
      </View>
    </View>
  );
}

/** Letzte Frage, wenn der Plan schon steht. Ohne Antwort bleibt es still. */
function ReminderQuestion({ onDone }: { onDone: () => void }) {
  const setRemind = useAppStore((st) => st.setRemind);
  const insets = useSafeAreaInsets();
  const answer = async (on: boolean) => {
    // Klappt es nicht, geht es trotzdem weiter. In den Einstellungen lässt es sich nachholen.
    await setRemind(on).catch((e) => console.warn('Die Erinnerung konnte nicht gespeichert werden.', e));
    onDone();
  };
  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[s.content, s.welcome]}>
        <Taro mood="ask" height={180} />
        <Text style={[s.title, s.alone]} accessibilityRole="header">Soll ich dich erinnern?</Text>
        <Text style={[s.support, s.center]}>{REMIND_TEXT} Du kannst es in den Einstellungen jederzeit ändern.</Text>
      </ScrollView>
      <View style={[s.footer, { paddingBottom: insets.bottom + 16 }]}>
        <BigButton label="Ja, gern" onPress={() => answer(true)} />
        <BigButton kind="text" label="Nein, danke" onPress={() => answer(false)} />
      </View>
    </View>
  );
}

/** Das erste Training mit Figuren, danach kurz, was sonst noch im Plan steht. */
function PlanPreview({ proposal: { plan, missing, onlyMinutes }, exercises, dumbbellKg, tip, pull, both, replaces, known, begun }: {
  proposal: Proposal; dumbbellKg: number[]; exercises: Exercise[]; tip: string | null; pull: string | null; both: boolean; replaces: string | null; known: boolean; begun: boolean;
}) {
  const [first, ...others] = plan.days;
  const here = withDumbbells(exercises, first.place === 'dumbbells' ? 'dumbbells' : null, dumbbellKg);
  return (
    <>
      <View style={s.card}>
        <Text style={s.small}>{known ? 'Dein nächstes Training' : 'Dein erstes Training'}{first.place ? `, ${PLACE[first.place]}` : ''}</Text>
        <Text style={s.day}>{first.name}</Text>
        {first.exercises.map((e) => {
          const exercise = here.find((x) => x.id === e.exerciseId);
          if (!exercise) return null;
          return (
            <View key={e.exerciseId} style={s.item}>
              <ExerciseThumb id={e.exerciseId} height={64} />
              <View style={s.flex}>
                <Text style={s.name}>{exercise.name}</Text>
                <Text style={s.small}>{e.targetWeightKg > 0 ? `${formatKg(e.targetWeightKg)} kg, ` : ''}{targetText(e.exerciseId, goalReps(exercise, e))}</Text>
              </View>
            </View>
          );
        })}
      </View>
      {others.length > 0 && <Text style={s.support}>Danach im Wechsel: {others.map((d) => `„${d.name}“`).join(', ')}.</Text>}
      {onlyMinutes !== null && <Text style={s.support}>Mit deinen Angaben bleiben wenige Übungen übrig. Ein Training dauert deshalb nur etwa {onlyMinutes} Minuten, und die Übungen wiederholen sich.</Text>}
      <Text style={s.support}>
        {plan.days.every((d) => d.exercises.every((e) => GUIDES[e.exerciseId])) && 'Vor jeder neuen Übung zeige ich dir, wie sie geht. '}
        {known ? 'Du startest leicht oder mit deinen letzten Gewichten' : 'Alles startet leicht'}{both ? ', und den Ort wechselst du für den Tag mit einem Tipp' : ''}.
        {missing.length > 0 && ` Nicht dabei, weil es mit deinen Angaben keine passende Übung gibt: ${missing.map((m) => MUSCLE[m]).join(', ')}.`}
      </Text>
      {pull && <Text style={s.support}>{pull}</Text>}
      {tip && <Text style={s.support}>{tip} Fang mit 10 Minuten an und trag es unter „Training“ ein, dann zählt es für dein Wochenziel.</Text>}
      {replaces && <Text style={s.support}>Ersetzt „{replaces}“. Deine Trainings bleiben gespeichert.{begun && ' Dein begonnenes Training von heute endet damit.'}</Text>}
    </>
  );
}

const Key = ({ label, icon, onPress }: { label: string; icon: 'arrow-back' | 'close'; onPress: () => unknown }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { onPress(); }} style={({ pressed }) => [s.key, s.keyOn, pressed && { opacity: 0.6 }]}>
    <Ionicons name={icon} size={26} color={C.ink} />
  </Pressable>
);

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  alone: { flex: 0, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  key: { width: 48, height: 48 },
  keyOn: { borderRadius: R.control, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  track: { flex: 1, flexDirection: 'row', gap: 6 },
  part: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.track },
  partDone: { backgroundColor: C.accent },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 12 },
  welcome: { alignItems: 'center', justifyContent: 'center', gap: 16 },
  titleRow: { minHeight: 96, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, minWidth: 0, color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 34 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 23 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 4 },
  card: { paddingHorizontal: 16, paddingTop: 16, borderRadius: R.surface, backgroundColor: C.surface },
  day: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, paddingBottom: 12 },
  item: { minHeight: 80, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.rule },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 17, lineHeight: 23 },
  footer: { gap: 8, paddingHorizontal: 16, paddingTop: 12 },
});
