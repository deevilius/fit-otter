import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Figure } from '../components/Figure';
import { ScreenHeader } from '../components/ui';
import { MOVES } from '../lib/figure';
import { C, F, R } from '../lib/theme';

const TEXT: Record<keyof typeof MOVES, { name: string; cue: string }> = {
  wall_push_up: { name: 'Liegestütz an der Wand', cue: 'Mach dich steif wie ein Brett.' },
  bw_squat: { name: 'Kniebeuge', cue: 'Setz dich nach hinten, als stünde da ein Stuhl.' },
  seated_row: { name: 'Rudern am Kabelzug', cue: 'Zieh die Ellenbogen nach hinten, der Rücken bleibt ruhig.' },
};

/** Probe der Übungsfigur, nur über die Adresse /figures erreichbar. Entfällt, sobald die Figuren im Training stehen. */
export default function FigureScreen() {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={s.screen}>
      <ScreenHeader title="Figur-Probe" />
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: bottom + 16 }]}>
        {(Object.keys(MOVES) as (keyof typeof MOVES)[]).map((id) => (
          <View key={id} style={s.card}>
            <Text style={s.name} accessibilityRole="header">{TEXT[id].name}</Text>
            <Figure move={MOVES[id]} label={`Figur macht vor: ${TEXT[id].name}`} height={250} />
            <Text style={s.cue}>{TEXT[id].cue}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 16 },
  card: { alignItems: 'center', gap: 8, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  name: { color: C.ink, fontFamily: F.semi, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  cue: { color: C.muted, fontFamily: F.regular, fontSize: 17, lineHeight: 24, textAlign: 'center' },
});
