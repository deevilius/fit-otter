import { Redirect, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CardioView } from '../components/CardioView';
import { DayCoach } from '../components/DayCoach';
import { EffortView } from '../components/EffortView';
import { GuideSheet } from '../components/GuideContent';
import { IntroView } from '../components/IntroView';
import { Taro } from '../components/Taro';
import { TogetherSheet } from '../components/TogetherSheet';
import { OverviewSheet } from '../components/OverviewSheet';
import { ProblemSheet } from '../components/ProblemSheet';
import { RestBuzz, RestView } from '../components/RestView';
import { SwapKey, SwapSheet } from '../components/SwapSheet';
import { SetView } from '../components/SetView';
import { KeepAwake } from '../components/Sheet';
import { BackKey, BigButton, useGuardedPress, useUsableHeight } from '../components/ui';
import { GUIDES } from '../content/exercises';
import type { Cardio, DayChange, Joint, Plan, PlanDay, PlanExercise } from '../db/types';
import { canChoose, sharedOf } from '../lib/daySetup';
import { formatKg } from '../lib/format';
import { JOINT } from '../lib/labels';
import { afterIntro, type AfterIntro } from '../lib/ladders';
import { lighter, weightStep } from '../lib/progression';
import { recapOf } from '../lib/recap';
import { finishedTaro, groundFor, moodFor, type Moment } from '../lib/taro';
import { C, F, R } from '../lib/theme';
import { codeChanged, swappedToday } from '../lib/together';
import {
  exerciseDone, exercisePosition, finishesExercise, nextOpenSet, setCount, setsOf, suggestSet, viewFor, type Effort, type SetRef, type WorkoutView,
} from '../lib/workout';
import { useAppStore, useToday, useStorePart } from '../store/useAppStore';

export default function TodayScreen() {
  const { plan, today, dayIndex, changes, cardio } = useStorePart('plan', 'today', 'dayIndex', 'changes', 'cardio');
  const day = useToday();
  const [coaching, setCoaching] = useState(false);
  const planned = plan?.days.find((d) => d.dayIndex === dayIndex);
  if (!plan) return <Redirect href="/onboarding" />;
  if (!day || !planned) return null;
  if (day.cardio) return <CardioDay key={`${plan.id}-${cardio?.date ?? today}-${dayIndex}`} plan={plan} day={day} target={day.cardio} />;
  const key = workoutKey(plan.id, today, dayIndex, changes);
  return (
    <>
      {/* Beim Wechsel von Plan, Datum oder Trainingstag und nach einer Anpassung beginnt die Auswahl von vorn. */}
      <Workout key={key} viewKey={key} plan={plan} planned={planned} day={day} onCoach={() => setCoaching(true)} />
      {coaching && <DayCoach planned={planned} onClose={() => setCoaching(false)} />}
    </>
  );
}

/** Mehr würde den Abschluss zur Tabelle machen. Alles Weitere steht unter „Fortschritt“. */
const MAX_GAINS = 3;

const workoutKey = (planId: string, today: string, dayIndex: number, changes: DayChange[]) => `${planId}-${today}-${dayIndex}-${JSON.stringify(changes)}`;

/** Ausdauertage aus älteren Plänen. */
function CardioDay({ plan, day, target }: { plan: Plan; day: PlanDay; target: Cardio }) {
  const { today, cardio, selectDay } = useStorePart('today', 'cardio', 'selectDay');
  const insets = useSafeAreaInsets();
  const [overview, setOverview] = useState(false);
  return (
    <KeyboardAvoidingView behavior="padding" style={[s.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom, backgroundColor: groundFor(cardio?.finished ? 'finished' : 'set') }]}>
      <View style={s.header}><BackKey /></View>
      <CardioView viewKey={`ausdauer-${plan.id}-${cardio?.date ?? today}-${day.dayIndex}`} day={day} target={target} log={cardio} />
      <View style={s.bar}><BarKey label="Übersicht" onPress={() => setOverview(true)} /></View>
      {overview && (
        <OverviewSheet plan={plan} day={day} sets={[]} onClose={() => setOverview(false)}
          onExercise={() => {}} onAddSet={() => {}} onDay={(dayIndex) => { setOverview(false); void selectDay(dayIndex); }} />
      )}
    </KeyboardAvoidingView>
  );
}

/** Zeigt immer nur eines: einen Satz, „Wie war’s?“, die Pause oder den Abschluss. */
function Workout({ viewKey, plan, planned, day, onCoach }: { viewKey: string; plan: Plan; planned: PlanDay; day: PlanDay; onCoach: () => void }) {
  const { today, sets, previous, latest, pain, changes, selectDay, resetDay, saveSet, deleteSet, setPain, setEffort, changeWorkoutView, startRest, exercises, learned, profile, finishIntro, togetherOn } = useStorePart('today', 'sets', 'previous', 'latest', 'pain', 'changes', 'selectDay', 'resetDay', 'saveSet', 'deleteSet', 'setPain', 'setEffort', 'changeWorkoutView', 'startRest', 'exercises', 'learned', 'profile', 'finishIntro', 'togetherOn');
  const insets = useSafeAreaInsets();
  const recap = recapOf(sets, latest);
  const gains = recap.gains.slice(0, MAX_GAINS);
  const taro = finishedTaro(useUsableHeight() - (gains.length > 0 ? 70 + 54 * gains.length : 0));
  const anyPain = Object.values(pain).some(Boolean);
  // Liegt im Store: Ein Blick auf die Startseite darf Pause, Rückfrage und zusätzliche Sätze nicht vergessen.
  const { chosen, current, extra, asking, rest, draft } = viewFor(useAppStore((st) => st.workoutView), viewKey);
  const change = useCallback((patch: Partial<Omit<WorkoutView, 'key'>>) => changeWorkoutView(viewKey, patch), [changeWorkoutView, viewKey]);
  const [sheet, setSheet] = useState<'overview' | 'problem' | 'guide' | 'together' | 'swap' | null>(null);
  const [failed, setFailed] = useState(false);

  const find = (id?: string | null) => day.exercises.find((e) => e.exercise.id === id);
  // Die gewählte Übung kann inzwischen im Plan getauscht oder entfernt sein.
  const open: WorkoutView['chosen'] = chosen && find(chosen.exerciseId) ? chosen : nextOpenSet(day.exercises, sets, extra, current);
  const openItem = find(open?.exerciseId);
  // In der Pause geht es noch um die Übung davor, außer sie ist inzwischen getauscht.
  const rested = find(rest?.after.exerciseId);
  const subject = find(asking ?? (rested?.replaced ? null : rested?.exercise.id) ?? open?.exerciseId ?? current);
  const { position, total } = exercisePosition(day.exercises, subject?.exercise.id ?? '');
  const subjectPain = subject ? pain[subject.exercise.id] ?? null : null;

  const nothingPlanned = planned.exercises.length === 0 && day.exercises.length === 0;
  const guide = subject && GUIDES[subject.exercise.id];
  // Kennenlernen nur vor dem ersten Satz, und nicht, wenn die Übung heute schon wehtut.
  const introducing = !!open && !!openItem && !openItem.replaced && !!guide && !subjectPain && !learned.includes(open.exerciseId) && setsOf(sets, open.exerciseId).length === 0;

  const show = (ref: WorkoutView['chosen'], exerciseId: string) => {
    change({ chosen: ref, current: exerciseId, asking: null, rest: null, draft: null });
    setFailed(false);
    setSheet(null);
  };

  const attempt = async (task: () => Promise<void>) => {
    try {
      await task();
      setFailed(false);
      return true;
    } catch (e) {
      console.warn('Das Training konnte nicht gespeichert werden.', e);
      setFailed(true);
      return false;
    }
  };

  const save = async (item: PlanExercise, ref: SetRef, weightKg: number, reps: number) => {
    const before = setsOf(sets, ref.exerciseId).find((l) => l.setNumber === ref.setNumber);
    const finishes = finishesExercise(item, sets, ref.setNumber, extra[ref.exerciseId]);
    // Bis alles gespeichert ist, bleibt dieser Satz stehen. Sonst blitzt der nächste kurz auf.
    change({ chosen: ref });
    if (!await attempt(() => saveSet({ exerciseId: ref.exerciseId, setNumber: ref.setNumber, weightKg, reps, rir: before?.rir ?? null, eased: item.eased }))) return;
    show(null, ref.exerciseId);
    if (before) return;
    if (finishes) change({ asking: ref.exerciseId });
    if (nextOpenSet(day.exercises, useAppStore.getState().sets, extra, ref.exerciseId)) {
      startRest(viewKey, ref);
    }
  };

  const undo = async () => {
    const after = rest?.after;
    const logged = after && setsOf(sets, after.exerciseId).find((l) => l.setNumber === after.setNumber);
    if (after && (!logged || await attempt(() => deleteSet(logged.id)))) show({ ...after, start: logged }, after.exerciseId);
  };

  const answer = async (id: string, effort: Effort) => {
    if (await attempt(() => setEffort(id, effort))) change({ asking: null });
  };

  const learn = async (item: PlanExercise, after: AfterIntro) => {
    if (!await attempt(() => finishIntro(item, after))) return;
    // Kam eine Anpassung für heute dazu, gilt schon ein neuer Schlüssel. Die Übung bleibt trotzdem offen.
    const now = useAppStore.getState();
    const id = after?.type === 'step' ? after.to.id : item.exercise.id;
    changeWorkoutView(workoutKey(plan.id, now.today, now.dayIndex, now.changes), { chosen: null, current: id, extra, asking: null, rest: null, draft: null });
    setSheet(null);
  };

  const swapped = swappedToday(planned, changes, exercises);
  /** Mit den neuen Übungen gilt ein neuer Schlüssel. Pause, Rückfrage und zusätzliche Sätze laufen weiter. */
  const carryOn = (current?: string) => {
    const now = useAppStore.getState();
    changeWorkoutView(workoutKey(plan.id, now.today, now.dayIndex, now.changes), { chosen: null, current, extra, asking, rest, draft: null });
  };
  const adopted = (kind: 'day' | 'plan') => {
    setSheet(null);
    if (kind === 'plan') return router.dismissTo('/training');
    carryOn(current);
  };
  // In der Pause geht es um die Übung, die als Nächstes kommt.
  const swappable = !asking && openItem && canChoose(openItem, sets) ? openItem : null;

  const endRest = useCallback(() => change({ rest: null }), [change]);

  const askingItem = find(asking);
  let view;
  let moment: Moment = 'set';
  if (askingItem) {
    moment = 'effort';
    view = <EffortView key={`frage-${asking}`} name={askingItem.exercise.name} pain={!!subjectPain} failed={failed} onSkip={() => { change({ asking: null }); setFailed(false); }}
      onAnswer={(effort) => answer(askingItem.exercise.id, effort)} />;
  } else if (rest && open && openItem) {
    moment = 'rest';
    view = <RestView key="pause" endsAt={rest.endsAt} next={`${openItem.exercise.name}, Satz\u00a0${open.setNumber}`} pain={!!subjectPain} failed={failed}
      onExtend={() => change({ rest: { ...rest, endsAt: rest.endsAt + 30_000 } })} onDone={endRest}
      onUndo={rested?.replaced ? undefined : undo} />;
  } else if (introducing && open && openItem && guide) {
    const { exercise, targetWeightKg: kg } = openItem;
    const painful = [...profile.joints ?? [], ...Object.values(pain).filter((j): j is Joint => !!j)];
    view = <IntroView key={`neu-${exercise.id}`} exercise={exercise} weightKg={kg} guide={guide} formatKg={formatKg} failed={failed} onDone={(after) => learn(openItem, after)}
      decide={(level) => afterIntro(level, openItem, planned.exercises.some((e) => e.id === openItem.id) ? { exercises: [...planned.exercises, ...day.exercises] } : day, exercises, painful,
        { more: kg + weightStep(exercise, kg), less: lighter(exercise, kg) })} />;
  } else if (open && openItem) {
    const id = open.exerciseId;
    const logged = setsOf(sets, id);
    const done = logged.find((l) => l.setNumber === open.setNumber);
    const setKey = `${id}-${open.setNumber}`;
    view = <SetView key={`${id}-${open.setNumber}-${openItem.targetWeightKg}-${openItem.targetRepsMin}`} item={openItem} setNumber={open.setNumber}
      count={setCount(openItem, sets, extra[id] ?? 0)} logged={logged} last={finishesExercise(openItem, sets, open.setNumber, extra[id])}
      start={done ?? open.start ?? suggestSet(openItem, open.setNumber, logged, previous[id] ?? [])}
      draft={draft?.set === setKey ? draft : null} onDraft={(weight, reps) => change({ draft: { set: setKey, weight, reps } })}
      pain={!!subjectPain} failed={failed} onSelect={(setNumber) => show({ exerciseId: id, setNumber }, id)}
      onSave={(weightKg, reps) => save(openItem, open, weightKg, reps)}
      onDrop={(extra[id] ?? 0) > 0 && open.setNumber > openItem.targetSets
        ? () => { change({ extra: { ...extra, [id]: extra[id] - 1 } }); show(null, id); } : undefined}
      onRemove={async (setId) => { change({ chosen: open }); await attempt(() => deleteSet(setId)); }} />;
  } else {
    const text = nothingPlanned ? 'Für diesen Tag sind keine Übungen geplant. Füge im Plan welche hinzu.'
      : day.exercises.length === 0 ? 'Für heute ist keine Übung übrig. Ein anderer Trainingstag passt vielleicht besser.' : null;
    moment = text ? 'empty' : 'finished';
    view = (
      <>
        <ScrollView style={s.flex} contentContainerStyle={s.finished}>
          {taro > 0 && !anyPain && <Taro mood={moodFor(moment)} height={taro} />}
          {text ? <Text style={s.support}>{text}</Text> : (
            <>
              <View>
                <Text style={s.finishedTitle} accessibilityRole="header">Geschafft für heute!</Text>
                <Text style={s.support}>{recap.sets === 1 ? '1 Satz' : `${recap.sets} Sätze`} in {recap.exercises === 1 ? 'einer Übung' : `${recap.exercises} Übungen`}</Text>
              </View>
              {gains.length > 0 && (
                <View style={s.gains}>
                  <Text style={s.support}>Besser als letztes Mal</Text>
                  {gains.map(({ exerciseId, text }) => (
                    <View key={exerciseId} accessible>
                      <Text style={s.gain}>{text}</Text>
                      <Text style={s.support}>{exercises.find((e) => e.id === exerciseId)?.name}</Text>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
        <View style={s.main}>
          {nothingPlanned ? <BigButton key="plan" label="Plan öffnen" onPress={() => router.navigate('/plan')} />
            : <BigButton key="start" label="Zur Startseite" onPress={() => router.dismissTo('/')} />}
        </View>
      </>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[s.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom, backgroundColor: groundFor(moment) }]}>
      {rest && <RestBuzz endsAt={rest.endsAt} />}
      {rest && <KeepAwake tag="pause" until={rest.endsAt} />}
      <View style={s.header}>
        <BackKey />
        <View style={s.progress}>
          <Text style={s.support}>{position > 0 ? `Übung ${position} von ${total}` : day.name}</Text>
          <View style={s.track}>
            {day.exercises.filter((e) => !e.replaced).map((e) => (
              <View key={e.id} style={[s.segment, e === subject && s.segmentNow, exerciseDone(e, sets) && s.segmentDone]} />
            ))}
          </View>
        </View>
        {swappable && <SwapKey name={swappable.exercise.name} onPress={() => setSheet('swap')} />}
      </View>

      {view}

      {!askingItem && (
        <View style={s.bar}>
          <BarKey label="Übersicht" onPress={() => setSheet('overview')} />
          {guide && (!introducing || rest) && <BarKey label="Wie geht das?" onPress={() => setSheet('guide')} />}
          {(subject || !nothingPlanned) && <BarKey label={subjectPain ? `Schmerz: ${JOINT[subjectPain]}` : 'Problem?'} onPress={() => setSheet('problem')} />}
        </View>
      )}

      {sheet === 'overview' && (
        <OverviewSheet plan={plan} day={day} sets={sets} current={subject} onClose={() => setSheet(null)} swapped={swapped}
          together={{
            support: (togetherOn === today || sharedOf(changes)) && codeChanged(plan, planned, changes, exercises) ? 'Du hast getauscht. Zeig den neuen Code.' : 'Gleiches Training auf zwei Handys.',
            onPress: () => setSheet('together'),
          }}
          onExercise={(item) => {
            const id = item.exercise.id;
            show(nextOpenSet([item], sets, extra) ?? { exerciseId: id, setNumber: setCount(item, sets, extra[id] ?? 0) }, id);
          }}
          onAddSet={(item) => {
            const id = item.exercise.id;
            change({ extra: { ...extra, [id]: setCount(item, sets, extra[id] ?? 0) + 1 - item.targetSets } });
            show(null, id);
          }}
          onDay={(dayIndex) => { setSheet(null); void selectDay(dayIndex); }} />
      )}
      {sheet === 'together' && <TogetherSheet planned={planned} onAdopted={adopted} onClose={() => setSheet(null)} />}
      {sheet === 'guide' && guide && <GuideSheet name={subject.exercise.name} guide={guide} onClose={() => setSheet(null)} />}
      {sheet === 'swap' && swappable && <SwapSheet planned={planned} item={swappable} onSwapped={carryOn} onClose={() => setSheet(null)} />}
      {sheet === 'problem' && (
        <ProblemSheet swap={swappable ? { name: swappable.exercise.name, onPress: () => setSheet('swap') } : undefined}
          exerciseName={subject?.exercise.name} pain={subjectPain} adjusted={changes.some((c) => c.type !== 'spare')} onClose={() => setSheet(null)}
          onPain={(joint) => { setSheet(null); if (subject) void setPain(subject.exercise.id, joint); }}
          onCoach={!nothingPlanned ? () => { setSheet(null); onCoach(); } : undefined}
          onReset={() => { setSheet(null); void resetDay(); }} />
      )}
    </KeyboardAvoidingView>
  );
}

// Nach „Überspringen“ erscheinen diese Tasten unter dem Finger, deshalb die Sperre.
const BarKey = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={useGuardedPress(onPress)} style={({ pressed }) => [s.barKey, pressed && { opacity: 0.6 }]}>
    <Text style={s.barText} numberOfLines={2}>{label}</Text>
  </Pressable>
);

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 4, gap: 12 },
  progress: { flex: 1, minWidth: 0, gap: 8 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  track: { flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.track },
  segmentNow: { borderWidth: 2, borderColor: C.accent, backgroundColor: C.surface },
  segmentDone: { borderWidth: 0, backgroundColor: C.accent },
  flex: { flex: 1 },
  gains: { alignSelf: 'stretch', gap: 8, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  gain: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  finished: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 24 },
  finishedTitle: { color: C.ink, fontFamily: F.semi, fontSize: 32, lineHeight: 40, textAlign: 'center' },
  main: { paddingHorizontal: 16 },
  bar: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  barKey: { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, borderRadius: R.control, backgroundColor: C.surface },
  barText: { color: C.ink, fontFamily: F.semi, fontSize: 16, lineHeight: 20, textAlign: 'center' },
});
