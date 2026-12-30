import { DUMBBELL_KG } from '../lib/dumbbells';
import { formatKg } from '../lib/format';
import { Choices, Section } from './Choices';

const OPTIONS = DUMBBELL_KG.map((value) => ({ value, label: formatKg(value) }));

/** Welche Kurzhanteln es zu Hause gibt. `now`: Die Auswahl gilt schon für den jetzigen Plan. */
export const DumbbellSection = ({ selected, now = false, onToggle }: { selected: number[]; now?: boolean; onToggle: (kg: number) => void }) => (
  <Section title={now ? 'Deine Kurzhanteln in kg' : 'Welche Gewichte in kg?'} support={`Für eine Hantel, bei verstellbaren jede Stufe. ${now ? 'Gilt zu Hause ab sofort.' : 'Weißt du es nicht, lass es frei.'}`}>
    <Choices options={OPTIONS} selected={(kg) => selected.includes(kg)} onPress={onToggle} />
  </Section>
);
