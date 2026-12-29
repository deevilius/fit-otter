import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { OutfitId } from '../content/journey';
import { C } from '../lib/theme';

const Stroke = ({ d, color = C.ink, width = 4 }: { d: string; color?: string; width?: number }) => (
  <Path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
);

const Flower = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <G transform={`translate(${x} ${y})`}>
    {[0, 72, 144, 216, 288].map((turn) => <Circle key={turn} cx={0} cy={-6} r={5} fill={color} transform={`rotate(${turn})`} />)}
    <Circle r={3.6} fill={C.ground} />
  </G>
);

/**
 * Was Taro trägt. Alles hängt am Kopf und liegt in dessen Koordinaten, so passt es in jeder Haltung.
 * Große Flächen haben nie die Farbe eines Grunds (`ground`, `rest`, `cheer`), sonst verschwinden sie darauf.
 */
export function Outfit({ id }: { id: OutfitId }) {
  switch (id) {
    case 'bandana':
      return (
        <G>
          <Path d="M94 150L120 178L146 150Z" fill={C.problem} />
          <Path d="M88 134Q120 156 152 134L149 149Q120 166 91 149Z" fill={C.problem} />
          {[[101, 151], [120, 156], [139, 151], [120, 167]].map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={2.4} fill={C.surface} />)}
        </G>
      );
    case 'sunglasses':
      return (
        <G>
          <Stroke d="M76 66L82 62M164 66L158 62M112 60Q120 55 128 60" width={5} />
          <Path d="M81 54Q97 48 114 53Q114 73 98 73Q82 73 81 54Z" fill={C.rest} stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
          <Path d="M159 54Q143 48 126 53Q126 73 142 73Q158 73 159 54Z" fill={C.rest} stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
          <Stroke d="M90 66L98 57M135 66L143 57" color={C.surface} width={3.5} />
        </G>
      );
    case 'straw_hat':
      return (
        <G>
          <Ellipse cx={120} cy={56} rx={68} ry={12} fill={C.well} stroke={C.pouch} strokeWidth={3} />
          <Path d="M88 54C88 16 152 16 152 54Q120 63 88 54Z" fill={C.well} stroke={C.pouch} strokeWidth={3} />
          <Path d="M88 45Q120 54 152 45V54Q120 63 88 54Z" fill={C.problem} />
        </G>
      );
    case 'bow_tie':
      return (
        <G>
          <Path d="M120 152L92 138Q86 152 92 166Z" fill={C.tongue} />
          <Path d="M120 152L148 138Q154 152 148 166Z" fill={C.tongue} />
          <Stroke d="M99 146L110 151M99 158L110 153M141 146L130 151M141 158L130 153" color={C.problem} width={2.5} />
          <Rect x={113} y={145} width={14} height={14} rx={5} fill={C.problem} />
        </G>
      );
    case 'beanie':
      return (
        <G>
          <Circle cx={120} cy={16} r={12} fill={C.pouch} />
          <Path d="M80 62C80 10 160 10 160 62Z" fill={C.problem} />
          <Stroke d="M104 26Q99 40 100 54M136 26Q141 40 140 54M120 23V54" color={C.furDark} width={3} />
          <Rect x={74} y={51} width={92} height={18} rx={9} fill={C.surface} />
          <Stroke d="M90 56V64M105 56V64M120 56V64M135 56V64M150 56V64" color={C.rule} width={3} />
        </G>
      );
    case 'flowers':
      return (
        <G>
          <Stroke d="M80 66Q120 44 160 66" color={C.cheer} width={7} />
          <Flower x={82} y={64} color={C.surface} />
          <Flower x={101} y={56} color={C.tongue} />
          <Flower x={120} y={53} color={C.surface} />
          <Flower x={139} y={56} color={C.tongue} />
          <Flower x={158} y={64} color={C.surface} />
        </G>
      );
    case 'cap':
      return (
        <G>
          <Path d="M80 62C78 16 160 14 160 62Q120 50 80 62Z" fill={C.tongue} />
          <Stroke d="M120 25V53M102 29Q95 42 96 56M138 29Q145 42 144 56" color={C.problem} width={2.5} />
          <Circle cx={120} cy={24} r={5} fill={C.problem} />
          <Path d="M96 57Q138 42 186 60Q194 68 180 69Q134 60 98 68Q90 64 96 57Z" fill={C.problem} />
        </G>
      );
    case 'glasses':
      return (
        <G>
          <Circle cx={93} cy={90} r={18} fill="none" stroke={C.ink} strokeWidth={4.5} />
          <Circle cx={147} cy={90} r={18} fill="none" stroke={C.ink} strokeWidth={4.5} />
          <Stroke d="M111 88Q120 82 129 88" width={4.5} />
        </G>
      );
    case 'scarf':
      return (
        <G>
          <Path d="M78 150L98 154L94 200L75 197Z" fill={C.highlight} />
          <Path d="M77.5 163L97 166L96 176L76.5 173ZM76 184L95.5 187L94.5 197L75 194Z" fill={C.surface} />
          <Path d="M84 132Q120 158 156 132Q166 146 152 156Q120 174 88 156Q74 146 84 132Z" fill={C.highlight} />
          <Stroke d="M100 144L97 158M120 149V163M140 144L143 158" color={C.surface} width={8} />
        </G>
      );
    case 'explorer_hat':
      return (
        <G>
          <Path d="M88 52C86 14 106 12 120 21C134 12 154 14 152 52Z" fill={C.furDark} />
          <Path d="M87 42Q120 52 153 42V54Q120 62 87 54Z" fill={C.ground} />
          <Path d="M54 50Q74 64 120 57Q166 64 186 50Q178 74 120 70Q62 74 54 50Z" fill={C.furDark} />
          <Stroke d="M62 58Q82 68 120 63Q158 68 178 58" color={C.pouch} width={3} />
        </G>
      );
    case 'party_hat':
      return (
        <G>
          <Path d="M120 3L92 57Q120 67 148 57Z" fill={C.highlight} />
          <Stroke d="M109 23L128 17M103 33L135 24M96 50L142 40" color={C.ground} width={5} />
          <Circle cx={120} cy={2} r={8} fill={C.tongue} />
        </G>
      );
    case 'crown':
      return (
        <G>
          <Path d="M86 62L80 24L101 40L120 14L139 40L160 24L154 62Q120 50 86 62Z" fill={C.ground} stroke={C.furDark} strokeWidth={4} strokeLinejoin="round" />
          <Circle cx={120} cy={45} r={5} fill={C.problem} />
          <Circle cx={100} cy={50} r={3.5} fill={C.rest} />
          <Circle cx={140} cy={50} r={3.5} fill={C.rest} />
        </G>
      );
  }
}
