import { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { PlanDay } from '../db/types';
import {
  applyDayChanges, dayMeaningsFor, describeRequest, findMinutes, proposeDay, readClearly, readDayNote, soundsIll, soundsSerious, soundsTired, unknownPain,
  type DayMeaning, type DayProposal, type DayReading, type DayRequest,
} from '../lib/dayRules';
import { placeToday } from '../lib/daySetup';
import { ownDumbbells, withDumbbells } from '../lib/dumbbells';
import { C, F, R } from '../lib/theme';
import { useStorePart } from '../store/useAppStore';
import { Sheet } from './Sheet';
import { Button, Chip } from './ui';

const MEANING_LABEL: Record<DayMeaning, string> = { pain: 'Schonen', avoid: 'Geht heute nicht', only: 'Nur das', other: 'Egal' };

type Phase =
  | { name: 'input' }
  | { name: 'confirm'; readings: DayReading[] }
  | { name: 'cards'; request: DayRequest; lastKg: Record<string, number> };

/** Passt das heutige Training an das an, was die Person schreibt. Was die Regeln nicht eindeutig verstehen, bestätigt sie. */
export function DayCoach({ planned, onClose }: { planned: PlanDay; onClose: () => void }) {
  const { exercises, plan, changes, sets, knownWeights, adjustDay, profile } = useStorePart('exercises', 'plan', 'changes', 'sets', 'knownWeights', 'adjustDay', 'profile');
  const [note, setNote] = useState('');
  const [phase, setPhase] = useState<Phase>({ name: 'input' });
  const [settled, setSettled] = useState<string[]>([]);
  const [accepted, setAccepted] = useState(0);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  // Ein doppelter Tipp soll nicht die Karte oder den Knopf treffen, der gerade erst erschienen ist.
  const guard = () => {
    busy.current = true;
    return new Promise<void>((done) => { setTimeout(done, 600); });
  };

  const showCards = async (readings: DayReading[]) => {
    const known = await knownWeights();
    // Auch ohne Vorschlag gemerkt: Ein späterer Ortswechsel soll keine Übung bringen, die dieselbe Stelle belastet.
    const joints = [...new Set(readings.filter((r) => r.meaning === 'pain' && !r.sore).flatMap((r) => r.term.joints))];
    if (joints.length > 0) await adjustDay([{ type: 'spare', joints }]).catch((e) => console.warn('Die Beschwerden konnten nicht gemerkt werden.', e));
    setSettled([]);
    setAccepted(0);
    setFailed(false);
    void guard().then(() => { busy.current = false; });
    setPhase({
      name: 'cards',
      request: { readings, minutes: findMinutes(note), tired: soundsTired(note) },
      lastKg: Object.fromEntries(Object.entries(known).map(([id, { kg }]) => [id, kg])),
    });
  };

  const read = () => {
    const readings = readDayNote(note, exercises);
    if (readClearly(note, exercises).every((r) => r.meaning !== null)) return void showCards(readings);
    void guard().then(() => { busy.current = false; });
    setPhase({ name: 'confirm', readings });
  };

  const back = () => {
    if (phase.name === 'input') return onClose();
    setPhase({ name: 'input' });
  };

  if (phase.name === 'input') {
    return (
      <Sheet caption="Coach" title="Was ist heute anders?" onBack={back} onClose={onClose}
        footer={<Button label="Training anpassen" disabled={!note.trim()} onPress={read} />}>
        <Text style={s.support}>Schreib, was wehtut, wie viel Zeit du noch hast oder welches Gerät fehlt. Dein Plan bleibt, wie er ist.</Text>
        <TextInput style={s.input} value={note} onChangeText={setNote} multiline maxLength={300} accessibilityLabel="Was ist heute anders?"
          placeholder="Schulter zwickt, habe nur 35 Minuten" placeholderTextColor={C.outline} />
      </Sheet>
    );
  }

  if (phase.name === 'confirm') {
    const { readings } = phase;
    return (
      <Sheet caption="Coach" title="Habe ich dich richtig verstanden?" onBack={back} onClose={onClose}
        footer={<Button label="Stimmt so" onPress={() => { if (!busy.current) void showCards(readings); }} />}>
        {readings.map(({ term, meaning, sore }, i) => (
          <View key={term.word} style={s.card}>
            <Text style={s.name}>„{term.word}“</Text>
            <View style={s.chips}>
              {dayMeaningsFor(term).map((m) => (
                <Chip key={m} label={MEANING_LABEL[m]} selected={m === meaning}
                  onPress={() => setPhase({ name: 'confirm', readings: readings.map((r, j) => (j === i ? { term, meaning: m, sore } : r)) })} />
              ))}
            </View>
          </View>
        ))}
      </Sheet>
    );
  }

  const { request, lastKg } = phase;
  // Auch hier gilt die Sperre: Sonst schließt ein doppelter Tipp die Warnung, bevor man sie gelesen hat.
  const unlessBusy = (action: () => void) => () => { if (!busy.current) action(); };
  if (soundsSerious(note)) {
    return (
      <Sheet caption="Coach" title="Trainiere heute bitte nicht" onBack={back} onClose={onClose} footer={<Button label="Schließen" onPress={unlessBusy(onClose)} />}>
        <Text style={s.support}>
          Schmerzen in der Brust, Atemnot oder Schwindel können ernst sein. Lass das ärztlich abklären. Bei starken oder plötzlichen Beschwerden ruf
          sofort die 112 an.{'\n\n'}Ist es nur Muskelkater, geh zurück und schreib das dazu.
        </Text>
      </Sheet>
    );
  }

  const unknown = unknownPain(note, request.readings);
  const today = applyDayChanges(planned, changes, exercises);
  const proposals = plan ? proposeDay(plan, today, sets, withDumbbells(exercises, placeToday(plan, planned.dayIndex, changes), ownDumbbells(profile)), request, lastKg, settled, profile.joints ?? []) : [];
  const understood = describeRequest(request);
  const decide = async (decided: DayProposal[], accept: boolean) => {
    if (busy.current) return;
    const pause = guard();
    try {
      if (accept) await adjustDay(decided.map((p) => p.change));
      setFailed(false);
      setSettled((before) => [...before, ...decided.map((p) => p.key)]);
      if (accept) setAccepted((n) => n + decided.length);
    } catch (e) {
      console.warn('Die Anpassung konnte nicht gespeichert werden.', e);
      setFailed(true);
    }
    await pause;
    busy.current = false;
  };

  const title = proposals.length > 0 ? 'Mein Vorschlag für heute'
    : accepted > 0 ? 'Dein Training ist angepasst'
      : settled.length > 0 ? 'Alles bleibt wie geplant'
        : understood && unknown.length === 0 ? 'Dein Training passt schon' : 'Das habe ich nicht verstanden';
  return (
    <Sheet caption="Coach" title={title} onBack={back} onClose={onClose}
      footer={proposals.length > 1 ? <Button label="Alle annehmen" onPress={() => decide(proposals, true)} />
        : proposals.length === 0 && <Button label={understood ? 'Zum Training' : 'Text ändern'} onPress={unlessBusy(understood ? onClose : back)} />}>
      {understood ? <Text style={s.support}>Verstanden: {understood}. Die Anpassungen gelten nur heute.</Text>
        : unknown.length === 0 && <Text style={s.support}>Nenn eine Körperstelle, eine Übung, ein Gerät oder deine Zeit, zum Beispiel „Knie zwickt“ oder „nur 30 Minuten“.</Text>}
      {unknown.length > 0 && (
        <Text style={[s.support, { color: C.ink }]}>
          {unknown[0] ? `Zu „${unknown.join('“ und „')}“ kenne ich keine passenden Übungen.` : 'Ich habe nicht erkannt, wo es wehtut.'} Lass heute alles weg, was dort
          wehtut.
        </Text>
      )}
      {(unknown.length > 0 || request.readings.some((r) => r.meaning === 'pain' && !r.sore)) && <Text style={s.support}>Kläre Schmerzen, die bleiben, bitte ärztlich ab.</Text>}
      {soundsIll(note) && <Text style={s.support}>Wenn du krank bist, mach heute lieber Pause.</Text>}
      {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      {proposals.map((p) => (
        <View key={p.key} style={s.card}>
          <Text style={s.name}>{p.title}</Text>
          <View>{p.lines.map((line) => <Text key={line} style={s.change}>{line}</Text>)}</View>
          <Text style={s.support}>{p.reason}</Text>
          <View style={s.actions}>
            <Button compact kind="text" label="Ablehnen" accessibilityLabel={`${p.title}: Vorschlag ablehnen`} onPress={() => decide([p], false)} />
            <Button compact label="Annehmen" accessibilityLabel={`${p.title}: Vorschlag annehmen`} onPress={() => decide([p], true)} />
          </View>
        </View>
      ))}
    </Sheet>
  );
}

const s = StyleSheet.create({
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  input: {
    minHeight: 120, padding: 16, borderRadius: R.surface, borderWidth: 1, borderColor: C.outline, backgroundColor: C.surface,
    color: C.ink, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlignVertical: 'top',
  },
  card: { gap: 12, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 18, lineHeight: 24 },
  change: { color: C.highlight, fontFamily: F.semi, fontSize: 16, lineHeight: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', gap: 8 },
});
