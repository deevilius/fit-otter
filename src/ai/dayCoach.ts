import type { Exercise } from '../db/types';
import { dayMeaningsFor, hurts, likelyMeaning, readClearly, type DayMeaning, type DayReading } from '../lib/dayRules';
import { clauseOf } from '../lib/noteTerms';
import { parse } from './planCoach';
import type { Complete } from './types';

const MEANING: Record<DayMeaning, string> = { pain: 'schonen', avoid: 'geht nicht', only: 'nur das', other: 'nur erwähnt' };

const PROMPT = `Jemand steht vor dem Krafttraining und schreibt, was heute anders ist. Entscheide, was der Begriff für heute bedeutet:
"${MEANING.pain}": die Stelle schmerzt, ist müde, steif oder gereizt
"${MEANING.avoid}": Übung, Gerät oder Muskel soll oder kann heute nicht benutzt werden
"${MEANING.only}": nur dieses Gerät gibt es heute
"${MEANING.other}": nichts davon

Text: meine Schulter ist heute komisch
Begriff: Schulter
{"bedeutung":"${MEANING.pain}"}

Text: vor dem Latzug steht eine Schlange
Begriff: Latzug
{"bedeutung":"${MEANING.avoid}"}

Text: bin im Hotel, da gibt es Kurzhanteln
Begriff: Kurzhanteln
{"bedeutung":"${MEANING.only}"}

Text: freue mich auf Bankdrücken
Begriff: Bankdrücken
{"bedeutung":"${MEANING.other}"}`;

/** Fragt die KI zu allem, was die Regeln nicht eindeutig deuten. Die Person prüft diese Deutung danach. */
export async function readUnclear(complete: Complete | null, note: string, exercises: Exercise[]): Promise<DayReading[]> {
  const readings: DayReading[] = [];
  for (const { term, meaning, sore } of readClearly(note, exercises)) {
    let result = meaning ?? undefined;
    // Bei Schmerzwörtern entscheidet die Person, nicht die KI.
    if (!result && complete && !hurts(note, term)) {
      const options = dayMeaningsFor(term);
      const { bedeutung } = parse(await complete([
        { role: 'system', content: PROMPT },
        { role: 'user', content: `Text: ${clauseOf(note, term)}\nBegriff: ${term.word}` },
      ], {
        type: 'object',
        properties: { bedeutung: { type: 'string', enum: options.map((m) => MEANING[m]) } },
        required: ['bedeutung'],
        additionalProperties: false,
      }, 30));
      result = options.find((m) => MEANING[m] === bedeutung);
    }
    readings.push({ term, meaning: result ?? likelyMeaning(note, term), sore });
  }
  return readings;
}
