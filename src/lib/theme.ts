// Farben, Schriften und Radien der App. Die Grundfarbe zeigt, wo man gerade ist: normal, in der Pause oder am Ziel.
// Die Farben stammen aus Sanzo Wadas Farbkatalog „Haishoku Sōkan“ (1933–34), dahinter steht der Name im Nachdruck.
export const C = {
  ground: '#FCD384', // Mischung aus Cream Yellow und Naples Yellow
  rest: '#78CDD0', // Calamine Blue
  cheer: '#96D1AA', // Cobalt Green
  surface: '#FFFFFF',
  well: '#F5ECC2', // Sulpher Yellow
  rule: '#DCE1E2', // Neutral Gray, aufgehellt
  outline: '#70727C', // Deep Violet / Plumbeous
  /** Unausgefülltes auf `ground`, etwa Tage ohne Training. */
  ghost: '#D8A37B', // Ochraceous Salmon
  /** Leere Abschnitte einer Fortschrittsleiste und Taros Schatten, passend zu jedem Grund. */
  track: 'rgba(18, 53, 78, 0.22)',
  ink: '#12354E', // Dark Tyrian Blue
  muted: '#34454C', // Slate Color
  problem: '#802626', // Pale Burnt Lake
  /** Füllung von Haupttasten und Auswahl, `onAccent` ist die Schrift darauf. */
  accent: '#12354E', onAccent: '#FFFFFF',
  /** Hervorgehobene Änderungen auf Karten, Taros Stirnband und Schweißtropfen. */
  highlight: '#064F6E', // Vandar Poel’s Blue
  fur: '#AE5224', // Burnt Sienna
  furDark: '#793327', // Hay’s Russet
  belly: '#F5ECC2', // Sulpher Yellow
  /** Beutel und Innenseite der Ohren. */
  pouch: '#EEB480', // Pinkish Cinnamon
  tongue: '#F58E84', // Coral Red
};
export const F = { regular: 'PublicSans_400Regular', semi: 'Fredoka_600SemiBold' };
export const R = { surface: 24, control: 18, key: 14, pill: 999 };
