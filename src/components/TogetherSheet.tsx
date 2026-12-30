import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { PlanDay, SharedDay } from '../db/types';
import { setupOf } from '../lib/daySetup';
import { formatKg } from '../lib/format';
import { PLACE, SPARES } from '../lib/labels';
import { ladderOf, targetText } from '../lib/ladders';
import { decodeShared, encodeShared, type CodeProblem } from '../lib/shareCode';
import { goalReps } from '../lib/progression';
import { C, F, R } from '../lib/theme';
import { shareDay, sharePlan, type OwnDay, type OwnItem } from '../lib/together';
import { dayMinutes } from '../lib/workout';
import { type Scanned, useStorePart } from '../store/useAppStore';
import { CodeScanner, type ScanNote } from './CodeScanner';
import { QrCode } from './QrCode';
import { KeepAwake, Sheet } from './Sheet';
import { BigButton, Chip } from './ui';

const CAPTION = 'Zusammen trainieren';
const WHERE: Record<SharedDay['place'], string> = { gym: 'im Studio', dumbbells: 'mit Kurzhanteln', none: 'ohne Geräte' };
const PROBLEM: Record<CodeProblem, ScanNote> = {
  foreign: { title: 'Das ist kein Code aus Fitaroo', text: 'Öffne auf dem anderen Handy „Zusammen trainieren“.' },
  newer: { title: 'Dir fehlt ein Update', text: 'Der Code kommt aus einer neueren App. Das Update findest du in den Einstellungen.' },
};
const FAILED: ScanNote = { title: 'Das hat nicht geklappt', text: 'Geh zurück und scanne den Code noch einmal.' };
const exerciseCount = (n: number) => (n === 1 ? '1 Übung' : `${n} Übungen`);

/** Gleiches Training auf zwei Handys: Code zeigen, Code scannen, Gescanntes prüfen und übernehmen. */
export function TogetherSheet({ planned, onAdopted, onClose }: { planned: PlanDay; onAdopted: (kind: Scanned['kind']) => void; onClose: () => void }) {
  const [scanning, setScanning] = useState(false);
  const [found, setFound] = useState<Scanned | null>(null);
  const { exercises, readScan } = useStorePart('exercises', 'readScan');
  const back = () => { setScanning(false); setFound(null); };

  if (found) return <Preview found={found} onAdopted={onAdopted} onBack={back} onClose={onClose} />;
  if (scanning) {
    return (
      <CodeScanner caption={CAPTION} onBack={back} onClose={onClose} onScan={async (text) => {
        const shared = decodeShared(text, exercises);
        if (typeof shared === 'string') return PROBLEM[shared];
        try {
          setFound(await readScan(shared));
          return null;
        } catch (e) {
          console.warn('Der Code konnte nicht gelesen werden.', e);
          return FAILED;
        }
      }} />
    );
  }
  return <ShowCode planned={planned} onScan={() => setScanning(true)} onClose={onClose} />;
}

function ShowCode({ planned, onScan, onClose }: { planned: PlanDay; onScan: () => void; onClose: () => void }) {
  const { plan, changes, exercises, markTogether } = useStorePart('plan', 'changes', 'exercises', 'markTogether');
  useEffect(markTogether, [markTogether]);
  const { width } = useWindowDimensions();
  const day = plan && shareDay(plan, planned, changes, exercises);
  const whole = plan && sharePlan(plan);
  const [wanted, setWanted] = useState<'day' | 'plan'>('day');
  const shared = wanted === 'plan' ? whole : day ?? whole;
  const name = shared?.kind === 'day' ? shared.day.name : shared?.name;
  return (
    <Sheet caption={CAPTION} title={shared ? 'Zeig diesen Code' : 'Scanne den anderen Code'} onBack={onClose} onClose={onClose} footer={<BigButton label="Code scannen" onPress={onScan} />}>
      {shared && name && (
        <>
          <KeepAwake tag="code" />
          {day && whole && (
            <View style={s.chips}>
              <Chip label="Nur heute" selected={shared.kind === 'day'} onPress={() => setWanted('day')} />
              <Chip label="Ganzer Plan" selected={shared.kind === 'plan'} onPress={() => setWanted('plan')} />
            </View>
          )}
          <View style={[s.card, s.code]}>
            <QrCode text={encodeShared(shared)} maxSize={width - 64} label={`Code für ${name}`} />
            <Text style={s.day}>{name}</Text>
            <Text style={s.support}>{shared.kind === 'day' ? `${exerciseCount(shared.day.items.length)} ${WHERE[shared.day.place]}`
              : `${shared.days.length === 1 ? '1 Training' : `${shared.days.length} Trainings`} im Wechsel`}</Text>
          </View>
          <Text style={s.support}>Auf dem anderen Handy: Zusammen trainieren, dann „Code scannen“.</Text>
          {shared.kind === 'plan' && plan?.days.some((d) => d.cardio) && <Text style={s.support}>Ausdauertage sind nicht dabei.</Text>}
          <Hint icon="lock-closed-outline" text="Deine Gewichte, Beschwerden und dein Verlauf sind nicht im Code." />
        </>
      )}
      {!shared && <Text style={s.support}>In deinem Plan stehen noch keine Übungen, die du zeigen könntest.</Text>}
    </Sheet>
  );
}

function Preview({ found, onAdopted, onBack, onClose }: { found: Scanned; onAdopted: (kind: Scanned['kind']) => void; onBack: () => void; onClose: () => void }) {
  const { adoptDay, adoptPlan, sets } = useStorePart('adoptDay', 'adoptPlan', 'sets');
  const [failed, setFailed] = useState(false);
  const days = found.kind === 'day' ? [found.day] : found.days;
  const items = days.flatMap((d) => d.items);
  const weighted = items.filter((i) => i.targetWeightKg > 0);
  const fresh = weighted.filter((i) => !i.known).length;

  const adopt = async () => {
    try {
      await (found.kind === 'day' ? adoptDay(found.dayIndex, found.changes) : adoptPlan(found.plan, {}));
      onAdopted(found.kind);
    } catch (e) {
      console.warn('Das gemeinsame Training konnte nicht übernommen werden.', e);
      setFailed(true);
    }
  };

  if (items.length === 0) {
    return (
      <Sheet caption={CAPTION} title="Das passt heute nicht zu dir" onBack={onBack} onClose={onClose}>
        <Text style={s.support}>Alle Übungen im Code belasten eine Stelle, die du schonst, und einen Ersatz gibt es nicht.</Text>
      </Sheet>
    );
  }
  return (
    <Sheet caption={CAPTION} title={found.kind === 'day' ? `Heute zusammen: ${found.day.name}` : 'Gemeinsamer Plan'} onBack={onBack} onClose={onClose}
      footer={<BigButton label={found.kind === 'day' ? 'Übernehmen' : 'Plan übernehmen'} onPress={adopt} />}>
      {failed && <Text style={[s.support, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      {found.kind === 'day' ? <DayCard day={found.day} /> : found.days.map((d, i) => <PlanCard key={i} day={d} />)}
      {weighted.length > 0 && (
        <Hint icon="barbell-outline" text={`${fresh === 0 ? 'Gewichte aus deinem letzten Training.' : fresh === weighted.length ? 'Du beginnst mit leichten Gewichten.'
          : 'Gewichte aus deinem letzten Training, bei neuen Übungen leichte.'} Im Training änderst du sie wie immer.`} />
      )}
      {found.kind === 'day' && setupOf(found.changes).lighter && <Text style={s.support}>„Leichter“ bleibt eingeschaltet.</Text>}
      {found.kind === 'day' ? <Text style={s.support}>Gilt nur für heute. Dein Plan bleibt, wie er ist.</Text>
        : <Hint icon="swap-horizontal-outline" text="Ersetzt deinen jetzigen Plan. Dein Verlauf und dein Wochenziel bleiben." />}
      {found.kind === 'plan' && sets.length > 0 && <Text style={s.support}>Dein heutiges Training endet damit. Die Sätze bleiben im Verlauf.</Text>}
    </Sheet>
  );
}

const kgText = (i: OwnItem) => (i.targetWeightKg > 0 ? `${formatKg(i.targetWeightKg)} kg` : null);

function DayCard({ day }: { day: OwnDay }) {
  return (
    <View style={s.card}>
      <View style={s.head}>
        <Ionicons name="location-outline" size={20} color={C.accent} />
        <Text style={[s.strong, s.flex]}>{PLACE[day.place]}</Text>
        <Text style={s.support}>ca. {dayMinutes(day.items)} Min.</Text>
      </View>
      {day.items.map((i) => <Line key={i.exercise.id} item={i} right={[targetText(i.exercise.id, goalReps(i.exercise, i)), kgText(i)]} />)}
      <Dropped day={day} />
    </View>
  );
}

/** So viele Übungen zeigt eine Karte im Plan zuerst. Was für die Person geändert ist, steht immer da. */
const SHORT = 3;

function PlanCard({ day }: { day: OwnDay }) {
  const [open, setOpen] = useState(false);
  const short = day.items.filter((i, n) => n < SHORT || i.instead);
  // Für eine einzige Zeile lohnt sich das Ausklappen nicht.
  const all = open || day.items.length - short.length <= 1;
  return (
    <View style={s.card}>
      <View style={s.head}>
        <Text style={[s.day, s.flex]}>{day.name}</Text>
        <Text style={s.support}>ca. {dayMinutes(day.items)} Min.</Text>
      </View>
      {(all ? day.items : short).map((i) => <Line key={i.exercise.id} item={i} right={[kgText(i)]} />)}
      {!all && (
        <Pressable accessibilityRole="button" accessibilityLabel={`${day.items.length - short.length} weitere Übungen zeigen`} onPress={() => setOpen(true)}
          style={({ pressed }) => [s.item, pressed && { opacity: 0.6 }]}>
          <Text style={[s.support, s.flex]}>und {day.items.length - short.length} weitere</Text>
          <Ionicons name="chevron-down" size={20} color={C.muted} />
        </Pressable>
      )}
      <Dropped day={day} />
    </View>
  );
}

function insteadText({ exercise, instead }: OwnItem): string | null {
  if (!instead) return null;
  if (instead.joint) return `Statt ${instead.name}, schont ${SPARES[instead.joint]}`;
  const ladder = ladderOf(exercise.id);
  return ladder && ladder.steps.some((id) => id === instead.id) ? `Deine Stufe statt ${instead.name}` : `Schon begonnen, statt ${instead.name}`;
}

function Line({ item, right }: { item: OwnItem; right: (string | null)[] }) {
  const note = insteadText(item);
  return (
    <View style={s.item} accessible>
      <View style={s.flex}>
        <Text style={s.name}>{item.exercise.name}</Text>
        {note && <Text style={s.note}>{note}</Text>}
      </View>
      <View>{right.map((text, i) => text && <Text key={i} style={s.target}>{text}</Text>)}</View>
    </View>
  );
}

const Dropped = ({ day }: { day: OwnDay }) => day.dropped.map((d) => (
  <View key={d.name} style={s.item}><Text style={[s.support, s.flex]}>{d.name} fällt weg. Das schont {SPARES[d.joint]}, einen Ersatz gibt es nicht.</Text></View>
));

const Hint = ({ icon, text }: { icon: ComponentProps<typeof Ionicons>['name']; text: string }) => (
  <View style={s.hint}>
    <Ionicons name={icon} size={20} color={C.accent} />
    <Text style={[s.support, s.flex]}>{text}</Text>
  </View>
);

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { backgroundColor: C.surface, borderRadius: R.surface, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  code: { alignItems: 'center', gap: 2, paddingBottom: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12 },
  day: { color: C.ink, fontFamily: F.semi, fontSize: 20, lineHeight: 26 },
  strong: { color: C.ink, fontFamily: F.semi, fontSize: 15, lineHeight: 20 },
  support: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  item: { minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: C.rule },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 17, lineHeight: 23 },
  note: { color: C.highlight, fontFamily: F.semi, fontSize: 14, lineHeight: 20 },
  target: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 20, textAlign: 'right' },
  hint: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
});
