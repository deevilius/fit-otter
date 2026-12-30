import { Redirect, router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Section } from '../components/Choices';
import { Button, ScreenHeader } from '../components/ui';
import { formatCount } from '../lib/format';
import type { MissingField } from '../lib/nutrition';
import { C, F, R } from '../lib/theme';
import { useNeeds } from '../store/useAppStore';

const FIELD: Record<MissingField, string> = { heightCm: 'Größe', weight: 'Gewicht', birthYear: 'Geburtsjahr', sex: 'Geschlecht', everyday: 'Alltag' };

/** Im Profil stehen dann die Angaben für die Ernährung oben. */
const toBody = () => router.navigate({ pathname: '/profile', params: { first: 'body' } });

export default function NutritionScreen() {
  const needs = useNeeds();
  const insets = useSafeAreaInsets();
  if (!needs) return <Redirect href="/onboarding" />;
  const toProfile = (label: string) => <Button label={label} onPress={toBody} />;
  return (
    <View style={s.screen}>
      <ScreenHeader title="Ernährung" />
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 24 }]}>
        {needs.status === 'missing' && (
          <Section title="Ein paar Angaben fehlen" support={`Für deine Richtwerte braucht die App noch: ${needs.fields.map((f) => FIELD[f]).join(', ')}. Danach musst du nichts mehr eintragen.`}>
            {toProfile('Zum Profil')}
          </Section>
        )}
        {needs.status === 'minor' && (
          <Section title="Richtwerte erst für Erwachsene" support="Wer noch wächst, braucht andere Mengen. Frag dazu am besten in einer Arztpraxis nach. Die App zeigt Richtwerte ab dem Jahr, in dem du 19 wirst.">
            {toProfile('Geburtsjahr ändern')}
          </Section>
        )}
        {needs.status === 'ok' && (
          <>
            <View style={s.values}>
              <Value value={formatCount(needs.kcal)} unit="kcal" label="Energie pro Tag" />
              <Value value={formatCount(needs.proteinG)} unit="g" label="Eiweiß pro Tag" />
            </View>
            {needs.underweight && (
              <Section title="Dein Gewicht ist niedrig" support="Für deine Größe liegt es unter dem üblichen Bereich. Lass dich in deiner Arztpraxis beraten, bevor du dich nach diesen Werten richtest." />
            )}
            <Section title="So entstehen die Werte">
              <Text style={s.text}>
                Grundlage sind Größe, Gewicht, Alter, Geschlecht und Alltag aus deinem Profil. Dein Krafttraining und deine eingetragene Bewegung der letzten vier Wochen zählen im Schnitt mit etwa {formatCount(needs.trainingKcal)} kcal pro Tag.
              </Text>
              <Text style={s.text}>
                {needs.deficitKcal > 0 ? `Weil du abnehmen möchtest, sind rund ${formatCount(needs.deficitKcal)} kcal abgezogen.` : 'Mit dieser Menge bleibt dein Gewicht ungefähr gleich.'}
                {needs.strength ? ' Beim Eiweiß ist dein Krafttraining berücksichtigt.' : ''}
              </Text>
              <Button kind="text" label="Angaben ändern" onPress={toBody} />
            </Section>
            <Text style={s.note}>
              Das sind grobe Schätzungen für gesunde Erwachsene, keine Beratung. Sie gelten nicht in Schwangerschaft und Stillzeit, bei Krankheiten wie Nierenschwäche oder Diabetes und nicht bei einer Essstörung. Frag dann in deiner Arztpraxis.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const Value = ({ value, unit, label }: { value: string; unit: string; label: string }) => (
  <View style={s.value} accessible>
    <Text style={s.number}>{value} <Text style={s.unit}>{unit}</Text></Text>
    <Text style={s.note}>{label}</Text>
  </View>
);

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.ground },
  content: { paddingHorizontal: 16, gap: 16 },
  values: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  value: { flexGrow: 1, flexBasis: '40%', gap: 4, padding: 16, borderRadius: R.surface, backgroundColor: C.surface },
  number: { color: C.ink, fontFamily: F.semi, fontSize: 36, lineHeight: 44 },
  unit: { fontSize: 20 },
  text: { color: C.ink, fontFamily: F.regular, fontSize: 16, lineHeight: 23 },
  note: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
});
