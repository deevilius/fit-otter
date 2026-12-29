import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Guide } from '../content/exercises';
import type { Exercise } from '../db/types';
import { isHold, type AfterIntro, type Level } from '../lib/ladders';
import { introFigure } from '../lib/taro';
import { C, F } from '../lib/theme';
import { Figure } from './Figure';
import { GuideContent } from './GuideContent';
import { BigButton, useUsableHeight } from './ui';

type Phase = { name: 'look' } | { name: 'try' } | { name: 'check'; index: 0 | 1; tip: boolean } | { name: 'level' } | { name: 'result'; after: AfterIntro };

const RESULT = {
  step: (to: string) => ({ title: to, text: 'Diese Stufe passt besser zu dir. Schau sie dir kurz an.' }),
  weight: (kg: string) => ({ title: `${kg} kg`, text: 'Damit geht es weiter. Du kannst das Gewicht bei jedem Satz ändern.' }),
  fewer: { title: 'Mach einfach weniger', text: 'Fünf saubere Wiederholungen reichen am Anfang. Jede zählt.' },
  shorter: { title: 'Halt einfach kürzer', text: 'Zehn saubere Sekunden reichen am Anfang. Jede zählt.' },
};

/** Kennenlernen vor dem ersten Satz: ansehen, ausprobieren, selbst prüfen und die passende Stufe finden. */
export function IntroView({ exercise, weightKg, guide, decide, formatKg, failed, onDone }: {
  exercise: Exercise; weightKg: number; guide: Guide; decide: (level: Level) => AfterIntro; formatKg: (kg: number) => string; failed: boolean;
  onDone: (after: AfterIntro) => Promise<void>;
}) {
  const [phase, setPhase] = useState<Phase>({ name: 'look' });
  const height = introFigure(useUsableHeight());
  const hold = isHold(exercise.id);
  const machine = exercise.equipment === 'machine' || exercise.equipment === 'cable';
  const weightHint = weightKg > 0 ? (machine ? `Stell ${formatKg(weightKg)} kg ein. ` : `Nimm ${formatKg(weightKg)} kg. `)
    : exercise.equipment === 'bodyweight' ? '' : 'Fang mit wenig Gewicht an. ';
  // Ein doppelter Tipp darf das Kennenlernen nicht zweimal abschließen.
  const busy = useRef(false);
  const finish = async (after: AfterIntro) => {
    if (busy.current) return;
    busy.current = true;
    try { await onDone(after); } finally { busy.current = false; }
  };
  const afterCheck = (index: 0 | 1) => setPhase(index === 0 ? { name: 'check', index: 1, tip: false } : { name: 'level' });
  const choose = async (level: Level) => {
    const after = decide(level);
    if (after) setPhase({ name: 'result', after });
    else await finish(null);
  };

  let caption = 'Neu für dich';
  let title = exercise.name;
  let body = null;
  let figure = true;
  let keys;
  if (phase.name === 'look') {
    figure = false;
    body = <GuideContent name={exercise.name} guide={guide} height={Math.min(height, 190)} />;
    keys = (
      <>
        <BigButton key="probieren" label="Ausprobieren" onPress={() => setPhase({ name: 'try' })} />
        <BigButton key="bekannt" kind="text" label="Kenne ich schon" onPress={() => finish(null)} />
      </>
    );
  } else if (phase.name === 'try') {
    caption = 'Probier es aus';
    title = hold ? 'Halt 10 Sekunden' : 'Mach 5 Wiederholungen';
    body = <Text style={s.lead}>{weightHint}{guide.cue}</Text>;
    keys = (
      <>
        <BigButton key="gemacht" label="Gemacht" onPress={() => setPhase({ name: 'check', index: 0, tip: false })} />
        <BigButton key="ansehen" kind="text" label="Noch einmal ansehen" onPress={() => setPhase({ name: 'look' })} />
      </>
    );
  } else if (phase.name === 'check') {
    const { index, tip } = phase;
    caption = `Selbst-Check ${index + 1} von 2`;
    title = tip ? 'Tipp' : guide.checks[index].question;
    body = tip ? <Text style={s.lead}>{guide.checks[index].tip}</Text> : null;
    keys = tip ? (
      <>
        <BigButton key={`nochmal-${index}`} label="Noch einmal probieren" onPress={() => setPhase({ name: 'try' })} />
        <BigButton key={`weiter-${index}`} kind="text" label="Weiter" onPress={() => afterCheck(index)} />
      </>
    ) : (
      <>
        <BigButton key={`ja-${index}`} kind="plain" label="Ja" onPress={() => afterCheck(index)} />
        <BigButton key={`nein-${index}`} kind="plain" label="Nein" onPress={() => setPhase({ name: 'check', index, tip: true })} />
      </>
    );
  } else if (phase.name === 'level') {
    caption = 'Fast fertig';
    title = 'Wie schwer war das?';
    keys = (
      <>
        <BigButton key="leicht" kind="plain" label="Zu leicht" onPress={() => choose('easy')} />
        <BigButton key="passt" kind="plain" label="Passt" onPress={() => choose('right')} />
        <BigButton key="schwer" kind="plain" label="Zu schwer" onPress={() => choose('hard')} />
      </>
    );
  } else {
    const { after } = phase;
    const result = after?.type === 'step' ? RESULT.step(after.to.name) : after?.type === 'weight' ? RESULT.weight(formatKg(after.kg)) : hold ? RESULT.shorter : RESULT.fewer;
    caption = after?.type === 'step' ? 'Neue Stufe' : 'Alles klar';
    title = result.title;
    figure = after?.type !== 'step';
    body = <Text style={s.lead}>{result.text}</Text>;
    keys = <BigButton key="los" label="Weiter" onPress={() => finish(after)} />;
  }

  return (
    <>
      <ScrollView key={phase.name} style={s.flex} contentContainerStyle={[s.content, phase.name !== 'look' && s.centered]}>
        <View>
          <Text style={s.caption}>{caption}</Text>
          <Text style={s.title} accessibilityRole="header">{title}</Text>
        </View>
        {figure && <View style={s.stage}><Figure move={guide.move} label={`Figur macht vor: ${exercise.name}`} height={height} /></View>}
        {body}
        {failed && <Text style={[s.lead, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
      </ScrollView>
      <View style={s.footer}>{keys}</View>
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingVertical: 12, gap: 16 },
  centered: { justifyContent: 'center' },
  stage: { alignItems: 'center' },
  caption: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 34, textAlign: 'center' },
  lead: { color: C.ink, fontFamily: F.regular, fontSize: 19, lineHeight: 26, textAlign: 'center' },
  footer: { paddingHorizontal: 16, paddingTop: 8, gap: 8 },
});
