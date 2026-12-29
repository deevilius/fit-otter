export type StopId = 'uluru' | 'bali' | 'fuji' | 'great_wall' | 'taj_mahal' | 'kilimanjaro' | 'giza' | 'paris' | 'lofoten' | 'new_york' | 'grand_canyon' | 'machu_picchu';

/** Ein Ort auf Taros Weltreise. */
export interface Stop {
  id: StopId;
  name: string;
  country: string;
  /** Ergänzt „Noch 2 Etappen …“. */
  until: string;
  /** Was Taro auf die Postkarte schreibt. */
  story: string;
}

// Die Reihenfolge ist die Reiseroute. Neue Orte nur anhängen: Der Ort ergibt sich aus der Zahl der Trainingstage.
export const STOPS: Stop[] = [
  { id: 'uluru', name: 'Uluru', country: 'Australien', until: 'bis zum Uluru',
    story: 'Hier geht es los! Abends leuchtet der Fels rot. Hinaufklettern darf niemand mehr, denn für die Anangu ist er heilig. Mir recht, ich wollte sowieso nur schauen.' },
  { id: 'bali', name: 'Bali', country: 'Indonesien', until: 'bis nach Bali',
    story: 'Reisfelder wie Treppenstufen! Die Bauern teilen sich das Wasser seit Jahrhunderten gerecht auf. Klotz wollte baden. Klotz schwimmt nicht.' },
  { id: 'fuji', name: 'Fuji', country: 'Japan', until: 'bis zum Fuji',
    story: '3.776 Meter hoch und meistens hinter Wolken. Heute hat er sich gezeigt. Ich habe gewinkt, er nicht.' },
  { id: 'great_wall', name: 'Chinesische Mauer', country: 'China', until: 'bis zur Chinesischen Mauer',
    story: 'Alle Abschnitte zusammen sind über 21.000 Kilometer lang. Gebaut wurde sie Stück für Stück, über Jahrhunderte. Ich bin ein kleines Stück gehüpft und zähle das als Erfolg.' },
  { id: 'taj_mahal', name: 'Taj Mahal', country: 'Indien', until: 'bis zum Taj Mahal',
    story: 'Ein Großmogul hat das Taj Mahal für seine verstorbene Frau bauen lassen. Der weiße Marmor sieht morgens anders aus als abends. Ich bin für beides geblieben.' },
  { id: 'kilimanjaro', name: 'Kilimandscharo', country: 'Tansania', until: 'bis zum Kilimandscharo',
    story: 'Der höchste Berg Afrikas. Die Bergführer sagen „pole pole“, das heißt „langsam, langsam“. Endlich verstehen sie mich.' },
  { id: 'giza', name: 'Pyramiden von Gizeh', country: 'Ägypten', until: 'bis zu den Pyramiden',
    story: 'Rund 4.500 Jahre alt und noch gut in Form. Die größte besteht aus über zwei Millionen Steinblöcken. Klotz fühlt sich hier unter Verwandten.' },
  { id: 'paris', name: 'Paris', country: 'Frankreich', until: 'bis nach Paris',
    story: 'Der Eiffelturm sollte nach 20 Jahren wieder abgebaut werden. Er steht immer noch. Ich habe die Treppe genommen und oben ein Croissant verdient.' },
  { id: 'lofoten', name: 'Lofoten', country: 'Norwegen', until: 'bis zu den Lofoten',
    story: 'In klaren Winternächten tanzt hier das Polarlicht. Es war kalt, also habe ich mitgetanzt. Mit einem Beutel voller Klotz ist das auch Training.' },
  { id: 'new_york', name: 'New York', country: 'USA', until: 'bis nach New York',
    story: 'Die Freiheitsstatue war ein Geschenk aus Frankreich und kam in Einzelteilen mit dem Schiff. Sie hält seit 1886 den Arm hoch. Ich habe es kurz probiert. Respekt.' },
  { id: 'grand_canyon', name: 'Grand Canyon', country: 'USA', until: 'bis zum Grand Canyon',
    story: 'Bis zu 1,8 Kilometer tief, und der Colorado gräbt seit Millionen Jahren daran. Immer ein bisschen, nie auf einmal. Schlauer Fluss.' },
  { id: 'machu_picchu', name: 'Machu Picchu', country: 'Peru', until: 'bis nach Machu Picchu',
    story: 'Die Inka haben hier Steine so genau aneinandergesetzt, dass sie ohne Mörtel halten. Ein Lama hat mich lange angesehen. Wir verstehen uns.' },
];

export type OutfitId = 'bandana' | 'sunglasses' | 'straw_hat' | 'bow_tie' | 'beanie' | 'flowers' | 'cap' | 'glasses' | 'scarf' | 'explorer_hat' | 'party_hat' | 'crown';

/** Outfits in der Reihenfolge, in der Taro sie bekommt. Neue nur anhängen. */
export const OUTFITS: { id: OutfitId; name: string }[] = [
  { id: 'bandana', name: 'Halstuch' },
  { id: 'sunglasses', name: 'Sonnenbrille' },
  { id: 'straw_hat', name: 'Strohhut' },
  { id: 'bow_tie', name: 'Fliege' },
  { id: 'beanie', name: 'Bommelmütze' },
  { id: 'flowers', name: 'Blumenkranz' },
  { id: 'cap', name: 'Kappe' },
  { id: 'glasses', name: 'Runde Brille' },
  { id: 'scarf', name: 'Ringelschal' },
  { id: 'explorer_hat', name: 'Abenteurerhut' },
  { id: 'party_hat', name: 'Partyhut' },
  { id: 'crown', name: 'Krone' },
];
