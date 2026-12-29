// Farben, Schriften und Radien der App. Die Grundfarbe zeigt, wo man gerade ist: normal, in der Pause oder am Ziel.
export const C = {
  ground: '#FFC83D', rest: '#C9BBFA', cheer: '#8FDCB4',
  surface: '#FFFFFF', well: '#FFF1C9', rule: '#E6E1F0', outline: '#7A6E94',
  /** Unausgefülltes auf `ground`, etwa Tage ohne Training. */
  ghost: '#E0A71E',
  /** Leere Abschnitte einer Fortschrittsleiste, passend zu jedem Grund. */
  track: 'rgba(35, 25, 66, 0.22)',
  ink: '#231942', muted: '#4A3D66', problem: '#8E0F24',
  /** Füllung von Haupttasten und Auswahl, `onAccent` ist die Schrift darauf. */
  accent: '#231942', onAccent: '#FFFFFF',
  /** Hervorgehobene Änderungen auf Karten. */
  highlight: '#5A3BC8',
  /** Schweißtropfen und das Wasser, auf dem Olli treibt. */
  water: '#1F6FD6', ripple: '#8FBFF5',
  fur: '#8B4E2F', furDark: '#6B3720', belly: '#FFE7C2', tongue: '#F27B7B',
};
export const F = { regular: 'PublicSans_400Regular', semi: 'Fredoka_600SemiBold' };
export const R = { surface: 24, control: 18, key: 14, pill: 999 };
