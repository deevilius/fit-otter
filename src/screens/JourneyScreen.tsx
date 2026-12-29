import { Redirect } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Section } from '../components/Choices';
import { Postcard } from '../components/Postcard';
import { Taro, TaroHead } from '../components/Taro';
import { ScreenHeader } from '../components/ui';
import { OUTFITS, STOPS, type OutfitId } from '../content/journey';
import { journeyOf, newsOf, outfitsOf, STAGES, wayText } from '../lib/journey';
import { C, F, R } from '../lib/theme';
import { weekGoal } from '../lib/week';
import { useAppStore } from '../store/useAppStore';

/** Taros Weltreise: die Postkarte vom letzten Ort, der Weg zum nächsten, alle Karten und Outfits. */
export default function JourneyScreen() {
  const { journey, plan, trainedDates, wear, markJourneySeen } = useAppStore();
  const insets = useSafeAreaInsets();
  const width = Math.min(useWindowDimensions().width - 32, 560);
  const { visited, next, done } = journeyOf(journey.days);
  const outfits = outfitsOf(journey.weeks);
  // Beim Öffnen gilt alles als angesehen. Was neu war, bleibt bis zum Verlassen markiert.
  const [news] = useState(() => newsOf(journey));
  const [open, setOpen] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    markJourneySeen().catch((e) => console.warn('Die Postkarten konnten nicht als angesehen gemerkt werden.', e));
  }, [markJourneySeen]);

  if (!plan) return <Redirect href="/onboarding" />;
  const here = visited[visited.length - 1];
  const stop = visited.find((x) => x.id === open) ?? here;
  const isNew = news.stops.includes(stop);
  const week = weekGoal(plan, trainedDates);
  const third = (width - 32 - 16) / 3;

  const put = async (id: OutfitId | null) => {
    try {
      await wear(id);
      setFailed(false);
    } catch (e) {
      console.warn('Das Outfit konnte nicht gespeichert werden.', e);
      setFailed(true);
    }
  };

  return (
    <View style={s.screen}>
      <ScreenHeader title="Taros Weltreise" />
      <ScrollView ref={scroll} contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={[s.card, { width }]}>
          <View>
            <Postcard id={stop.id} width={width} />
            <View style={s.taro}><Taro mood={isNew ? 'cheer' : 'ready'} height={width * 0.38} /></View>
          </View>
          <View style={s.letter}>
            <Text style={s.small}>{isNew ? 'Neue Postkarte aus' : stop === here ? 'Taro ist gerade hier:' : 'Postkarte aus'} {stop.country === 'USA' && (isNew || stop !== here) ? 'den USA' : stop.country}</Text>
            <Text style={s.title} accessibilityRole="header">{stop.name}</Text>
            <Text style={s.story}>{stop.story}</Text>
          </View>
        </View>

        <View style={{ width }}>
          <Section title={wayText(journey.days)}
            support={next ? 'Jeder Tag mit Training oder Bewegung ist eine Etappe, auch die kurzen. Pausen machen nichts, Taro wartet.'
              : 'Taro ruht sich aus. Kommen neue Orte dazu, zählen deine Trainings weiter.'}>
            {next && (
              <View style={s.track} accessible accessibilityLabel={`${done} von ${STAGES} Etappen geschafft`}>
                {Array.from({ length: STAGES }, (_, i) => <View key={i} style={[s.stage, i < done && s.stageDone]} />)}
              </View>
            )}
          </Section>
        </View>

        <View style={{ width }}>
          <Section title="Postkarten" support={`${visited.length} von ${STOPS.length} gesammelt.${visited.length > 1 ? ' Tippe auf eine, um sie zu lesen.' : ''}`}>
            <View style={s.grid}>
              {visited.map((x) => (
                <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`Postkarte ${x.name}${news.stops.includes(x) ? ', neu' : ''}`}
                  accessibilityState={{ selected: x === stop }} onPress={() => { setOpen(x.id); scroll.current?.scrollTo({ y: 0 }); }}
                  style={({ pressed }) => [s.tile, { width: third }, x === stop && s.tileOn, pressed && s.pressed]}>
                  <View style={s.stamp}><Postcard id={x.id} width={third - 6} /></View>
                  {news.stops.includes(x) && <Text style={s.new}>Neu</Text>}
                  <Text style={s.label}>{x.name}</Text>
                </Pressable>
              ))}
            </View>
          </Section>
        </View>

        <View style={{ width }}>
          <Section title="Taros Outfits" support={outfits.length === OUTFITS.length ? 'Taro hat alles, was in den Beutel passt.'
            : journey.thisWeek ? 'Für diese Woche hat Taro schon etwas bekommen. Nächste Woche gibt es wieder etwas.'
              : `Schaffst du dein Wochenziel, bekommt Taro etwas Neues zum Anziehen. Diese Woche: ${week.done} von ${week.goal}.`}>
            {failed && <Text style={[s.story, { color: C.problem }]}>Das konnte nicht gespeichert werden. Versuch es noch einmal.</Text>}
            {outfits.length > 0 && (
              <View style={s.grid}>
                {[...outfits].reverse().map((o) => (
                  <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={`${o.name}${news.outfits.includes(o) ? ', neu' : ''}`}
                    accessibilityState={{ selected: journey.outfit === o.id }} onPress={() => put(o.id)}
                    style={({ pressed }) => [s.tile, { width: third }, journey.outfit === o.id && s.tileOn, pressed && s.pressed]}>
                    <TaroHead mood="ready" height={80} outfit={o.id} />
                    {news.outfits.includes(o) && <Text style={s.new}>Neu</Text>}
                    <Text style={s.label}>{o.name}</Text>
                  </Pressable>
                ))}
                <Pressable accessibilityRole="button" accessibilityLabel="Ohne Outfit" accessibilityState={{ selected: journey.outfit === null }} onPress={() => put(null)}
                  style={({ pressed }) => [s.tile, { width: third }, journey.outfit === null && s.tileOn, pressed && s.pressed]}>
                  <TaroHead mood="ready" height={80} outfit={null} />
                  <Text style={s.label}>Ohne</Text>
                </Pressable>
              </View>
            )}
          </Section>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  content: { paddingHorizontal: 16, gap: 16, alignItems: 'center' },
  card: { borderRadius: R.surface, backgroundColor: C.surface, overflow: 'hidden' },
  taro: { position: 'absolute', right: 8, bottom: 6 },
  letter: { padding: 16, gap: 4 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  title: { color: C.ink, fontFamily: F.semi, fontSize: 28, lineHeight: 34 },
  story: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 24 },
  track: { flexDirection: 'row', gap: 8 },
  stage: { flex: 1, height: 12, borderRadius: R.pill, backgroundColor: C.track },
  stageDone: { backgroundColor: C.accent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { alignItems: 'center', gap: 6, paddingBottom: 8, borderRadius: R.control, borderWidth: 3, borderColor: C.surface, backgroundColor: C.surface },
  tileOn: { borderColor: C.accent },
  stamp: { borderRadius: R.key, overflow: 'hidden' },
  label: { color: C.ink, fontFamily: F.semi, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  new: { paddingHorizontal: 8, borderRadius: R.pill, overflow: 'hidden', backgroundColor: C.accent, color: C.onAccent, fontFamily: F.semi, fontSize: 12, lineHeight: 18 },
  pressed: { opacity: 0.6 },
});
