import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { StopId } from '../content/journey';
import { C } from '../lib/theme';

const Line = ({ d, color, width = 3 }: { d: string; color: string; width?: number }) => (
  <Path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
);
const Sky = ({ color }: { color: string }) => <Rect width={320} height={200} fill={color} />;
const Cloud = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <Path transform={`translate(${x} ${y}) scale(${size})`} d="M-26 8C-36 8 -36 -6 -24 -6C-22 -18 -4 -20 0 -10C8 -18 24 -12 22 -2C34 -2 34 8 24 8Z" fill={C.surface} />
);
const Lama = () => (
  <G transform="translate(190 158)">
    <Path d="M-16 0V18M-9 2V18M7 2V18M14 0V18" stroke={C.pouch} strokeWidth={4.5} strokeLinecap="round" />
    <Ellipse cx={0} cy={-3} rx={20} ry={11} fill={C.surface} />
    <Path d="M10 -6C12 -20 11 -28 13 -34L16 -40L18 -34L28 -31Q30 -26 26 -25L21 -24C22 -14 22 -6 18 0Z" fill={C.surface} />
    <Circle cx={20} cy={-30} r={1.8} fill={C.ink} />
  </G>
);
const Pine = ({ x, y, color = C.highlight }: { x: number; y: number; color?: string }) => <Path transform={`translate(${x} ${y})`} d="M0 -22L9 -6H4L12 6H-12L-4 -6H-9Z" fill={color} />;

// Jede Szene ist 320 × 200 groß. Rechts unten bleibt Platz, dort steht Taro.
const SCENES: Record<StopId, ReactNode> = {
  uluru: (
    <G>
      <Sky color={C.pouch} />
      <Circle cx={64} cy={56} r={24} fill={C.ground} />
      <Path d="M0 142L18 138C24 108 44 92 78 88C124 80 190 82 224 96C250 106 262 122 270 138L320 142V200H0Z" fill={C.fur} />
      <Line d="M66 98Q56 116 52 136M96 92Q88 114 88 137M130 90Q126 112 130 138M166 90Q168 112 172 138M200 95Q208 114 212 137" color={C.furDark} width={5} />
      <Path d="M0 138Q160 128 320 140V200H0Z" fill={C.ghost} />
      <Path d="M20 166Q26 152 34 166ZM84 178Q92 160 102 178ZM150 160Q157 147 166 160ZM196 184Q204 168 214 184Z" fill={C.highlight} />
    </G>
  ),
  bali: (
    <G>
      <Sky color={C.rest} />
      <Cloud x={210} y={36} />
      <Path d="M0 96Q60 44 128 88Q210 52 320 100V200H0Z" fill={C.highlight} />
      <Path d="M0 124Q80 98 160 120T320 116V200H0Z" fill={C.cheer} />
      <Line d="M0 138Q80 112 160 134T320 130M0 154Q90 128 170 151T320 147M0 171Q100 146 180 169T320 165M0 189Q110 166 190 188T320 184" color={C.surface} width={4} />
      <Path d="M70 118H102V142H70Z" fill={C.fur} />
      <Path d="M80 126H92V142H80Z" fill={C.furDark} />
      <Path d="M56 120Q86 108 116 120L104 106H68ZM62 104Q86 94 110 104L99 91H73ZM68 89Q86 81 104 89L95 77H77ZM74 75Q86 69 98 75L86 56Z" fill={C.ink} />
      <Line d="M142 146Q146 118 140 92" color={C.furDark} width={5} />
      <Line d="M140 92Q124 80 116 94M140 92Q132 76 122 78M140 92Q150 74 162 82M140 92Q158 88 162 102" color={C.ink} width={5} />
    </G>
  ),
  fuji: (
    <G>
      <Sky color={C.belly} />
      <Circle cx={226} cy={52} r={24} fill={C.tongue} />
      <Path d="M10 146C62 128 84 72 104 50Q122 42 140 50C160 74 184 128 238 146Z" fill={C.highlight} />
      <Path d="M81 86C90 72 98 57 104 50Q122 42 140 50C146 57 154 71 164 87L150 80L139 95L124 79L110 96L97 80Z" fill={C.surface} />
      <Rect y={146} width={320} height={54} fill={C.rest} />
      <Line d="M30 162H80M110 174H176M56 187H104M204 160H240" color={C.surface} width={3} />
      <Line d="M0 24Q38 26 74 12M34 25Q48 38 62 38" color={C.furDark} width={5} />
      {[[16, 20], [32, 30], [46, 14], [62, 40], [74, 12], [50, 34], [22, 36]].map(([x, y]) => (
        <G key={`${x}-${y}`}><Circle cx={x} cy={y} r={7} fill={C.tongue} /><Circle cx={x} cy={y} r={2.4} fill={C.surface} /></G>
      ))}
    </G>
  ),
  great_wall: (
    <G>
      <Sky color={C.ground} />
      <Cloud x={64} y={34} size={0.8} />
      <Path d="M0 104Q50 60 104 96Q168 44 226 92Q276 70 320 96V200H0Z" fill={C.cheer} />
      <Path d="M0 142Q70 106 150 140T320 134V200H0Z" fill={C.highlight} />
      <Line d="M-8 184Q58 172 84 142T166 92Q196 74 226 88T330 82" color={C.furDark} width={21} />
      <Line d="M-8 183Q58 171 84 141T166 91Q196 73 226 87T330 81" color={C.pouch} width={14} />
      <Path d="M64 112H110V160H64Z" fill={C.pouch} />
      <Path d="M58 100H68V106H76V100H86V106H94V100H104V106H108V100H116V116H58Z" fill={C.ghost} />
      <Path d="M79 134Q87 122 95 134V160H79Z" fill={C.furDark} />
      <Path d="M154 72H184V100H154ZM150 64H158V69H165V64H173V69H180V64H188V75H150Z" fill={C.ghost} />
      <Pine x={24} y={158} color={C.cheer} /><Pine x={140} y={186} color={C.cheer} /><Pine x={176} y={170} color={C.cheer} />
    </G>
  ),
  taj_mahal: (
    <G>
      <Sky color={C.tongue} />
      <Circle cx={250} cy={44} r={20} fill={C.ground} />
      <Path d="M30 72H40V140H30ZM194 72H204V140H194ZM27 72Q35 56 43 72ZM191 72Q199 56 207 72Z" fill={C.surface} />
      <Path d="M58 98H176V140H58Z" fill={C.surface} />
      <Path d="M96 84C80 64 104 50 117 34C130 50 154 64 138 84Z" fill={C.surface} />
      <Path d="M94 82H140V100H94ZM64 98Q74 78 84 98ZM150 98Q160 78 170 98Z" fill={C.surface} />
      <Line d="M117 34V24M96 84H138M58 98H176M64 98Q74 80 84 98M150 98Q160 80 170 98" color={C.pouch} />
      <Path d="M102 140V116Q117 98 132 116V140ZM68 140V122Q76 112 84 122V140ZM150 140V122Q158 112 166 122V140Z" fill={C.pouch} />
      <Rect y={138} width={320} height={62} fill={C.cheer} />
      <Path d="M100 142H134L156 200H78Z" fill={C.rest} />
      <Line d="M110 158H124M102 176H132" color={C.surface} />
      <Pine x={66} y={160} /><Pine x={168} y={160} /><Pine x={44} y={184} /><Pine x={190} y={184} />
    </G>
  ),
  kilimanjaro: (
    <G>
      <Sky color={C.ground} />
      <Path d="M0 140C52 124 78 84 104 70Q148 58 190 70C220 88 254 124 320 138V200H0Z" fill={C.outline} />
      <Path d="M88 82Q98 72 104 70Q148 58 190 70Q198 75 206 82L192 80L182 93L168 78L152 92L138 78L122 94L110 79Z" fill={C.surface} />
      <Line d="M20 98H78M210 106H290" color={C.surface} width={8} />
      <Path d="M0 142Q160 130 320 142V200H0Z" fill={C.ghost} />
      <Line d="M62 174Q64 144 54 122M62 150Q72 134 84 126" color={C.furDark} width={6} />
      <Path d="M14 124C16 106 40 100 58 104C78 98 104 106 108 122Q60 130 14 124Z" fill={C.highlight} />
      <Line d="M20 186l4 -9M27 186l1 -10M34 186l-3 -8M120 180l4 -9M127 180l1 -10M176 188l4 -9M183 188l1 -10M190 188l-3 -8" color={C.fur} />
    </G>
  ),
  giza: (
    <G>
      <Sky color={C.rest} />
      <Circle cx={54} cy={42} r={20} fill={C.ground} />
      <Path d="M142 146L200 78L262 146Z" fill={C.pouch} /><Path d="M200 78L262 146H214Z" fill={C.ghost} />
      <Path d="M20 154L108 44L196 154Z" fill={C.pouch} /><Path d="M108 44L196 154H130Z" fill={C.ghost} />
      <Line d="M80 80H98M64 100H104M94 118H122M48 120H72M58 138H98M36 140H42" color={C.ghost} />
      <Path d="M0 150Q80 138 170 150T320 142V200H0Z" fill={C.well} />
      <Line d="M20 176Q60 166 104 176M130 188Q170 178 208 188" color={C.pouch} />
      <Line d="M26 172Q32 142 24 116" color={C.furDark} width={6} />
      <Line d="M24 116Q8 106 0 120M24 116Q14 98 4 100M24 116Q32 96 44 102M24 116Q42 108 48 122" color={C.highlight} width={6} />
    </G>
  ),
  paris: (
    <G>
      <Sky color={C.pouch} />
      <Cloud x={52} y={46} size={0.9} /><Cloud x={212} y={34} size={0.7} />
      <Path d="M0 150V118H22V106H46V126H66V112H84V150ZM168 150V116H188V104H214V122H238V108H262V126H286V114H320V150Z" fill={C.ghost} />
      <Path d="M125 14H131L134 60L142 98L172 158H152Q128 122 104 158H84L114 98L122 60Z" fill={C.ink} />
      <Path d="M122 70H134L138 92H118Z" fill={C.pouch} />
      <Line d="M112 98H144M100 126H156M118 62H138" color={C.ink} width={7} />
      <Line d="M119 90L136 72M137 90L120 72" color={C.ink} width={2.5} />
      <Path d="M0 156Q160 142 320 156V200H0Z" fill={C.cheer} />
      <Path d="M112 200L122 154H134L152 200Z" fill={C.belly} />
      <Path d="M20 172a15 13 0 0 1 30 0ZM62 184a15 13 0 0 1 30 0ZM170 178a15 13 0 0 1 30 0Z" fill={C.highlight} />
    </G>
  ),
  lofoten: (
    <G>
      <Sky color={C.ink} />
      <Path d="M0 62C50 20 90 84 150 44S250 20 320 50V76C260 46 214 72 160 82S60 62 0 98Z" fill={C.cheer} opacity={0.85} />
      <Path d="M0 50C70 2 130 52 190 24S280 10 320 22V34C270 26 230 38 190 46S90 34 0 72Z" fill={C.rest} opacity={0.6} />
      {[[24, 22], [96, 14], [150, 20], [232, 60], [286, 88], [66, 104]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={2} fill={C.surface} />)}
      <Path d="M0 146L36 96L62 124L104 70L148 128L178 100L226 146L262 118L320 146V160H0Z" fill={C.highlight} />
      <Path d="M36 96L23 114L34 110L42 117L48 109ZM104 70L88 91L99 88L107 98L117 88ZM178 100L166 111L176 110L184 116L190 111Z" fill={C.surface} />
      <Rect y={146} width={320} height={54} fill={C.outline} />
      <Path d="M44 134H92V162H44Z" fill={C.problem} /><Path d="M38 136L68 114L98 136Z" fill={C.surface} />
      <Path d="M54 142H64V152H54ZM74 142H84V152H74Z" fill={C.ground} />
      <Line d="M50 162V178M68 162V178M86 162V178" color={C.furDark} width={5} />
      <Line d="M116 172H160M20 188H44M140 188H196" color={C.cheer} />
    </G>
  ),
  new_york: (
    <G>
      <Sky color={C.ground} />
      <Path d="M150 150V96H170V72H192V104H206V52H216V40H220V52H230V112H246V84H270V104H290V76H320V150Z" fill={C.outline} />
      <Path d="M178 84h6v6h-6zM178 98h6v6h-6zM214 66h6v6h-6zM214 82h6v6h-6zM254 96h6v6h-6zM300 90h6v6h-6z" fill={C.ground} />
      <Rect y={148} width={320} height={52} fill={C.rest} />
      <Path d="M40 172Q100 152 164 172V200H40Z" fill={C.highlight} />
      <Path d="M76 134H126V166H76ZM68 160H134V174H68Z" fill={C.pouch} />
      <Path d="M88 134C88 104 90 84 96 74H112C120 86 122 108 122 134Z" fill={C.cheer} />
      <Line d="M112 80L128 40" color={C.cheer} width={9} />
      <Path d="M121 38H137L133 28H125Z" fill={C.furDark} /><Path d="M129 28Q120 18 130 6Q140 18 129 28Z" fill={C.problem} />
      <Circle cx={104} cy={60} r={12} fill={C.cheer} />
      <Path d="M90 56L82 46L94 50L94 38L102 47L108 36L111 48L122 42L117 54Q104 46 90 56Z" fill={C.cheer} />
      <Path d="M82 88H96V108H82Z" fill={C.surface} />
      <Line d="M106 86Q100 108 104 132M114 92Q112 112 114 132" color={C.highlight} width={2.5} />
      <Line d="M10 164H34M176 178H226M8 186H28" color={C.surface} />
    </G>
  ),
  grand_canyon: (
    <G>
      <Sky color={C.rest} />
      <Cloud x={160} y={34} />
      <Path d="M0 84H320V200H0Z" fill={C.pouch} />
      <Path d="M0 102H320V200H0Z" fill={C.ghost} />
      <Path d="M140 84L152 102H168L174 84Z" fill={C.rest} />
      <Path d="M0 74H92L98 94H112L118 118H130L136 146H148L152 200H0Z" fill={C.fur} />
      <Path d="M0 74H92L95 84H0ZM0 108H115L118 118H0ZM0 146H136L139 158H0Z" fill={C.furDark} />
      <Path d="M320 68H226L220 92H204L198 118H188L182 146H172L168 200H320Z" fill={C.fur} />
      <Path d="M320 68H226L223 80H320ZM320 106H201L198 118H320ZM320 146H182L179 158H320Z" fill={C.furDark} />
      <Path d="M152 200Q166 176 156 158Q150 140 160 118Q170 142 168 158Q176 180 170 200Z" fill={C.highlight} />
      <Path d="M20 74Q26 60 34 74ZM56 74Q62 62 70 74Z" fill={C.highlight} />
    </G>
  ),
  machu_picchu: (
    <G>
      <Sky color={C.rest} />
      <Path d="M150 130L200 84L250 118L320 90V200H120Z" fill={C.outline} />
      <Path d="M62 138C82 104 94 44 118 28C142 40 150 100 184 138Z" fill={C.highlight} />
      <Path d="M118 28C130 60 128 100 140 138H184C150 100 142 40 118 28Z" fill={C.ink} />
      <Line d="M34 86H84M152 74H206" color={C.surface} width={9} />
      <Path d="M0 130Q100 112 200 136T320 140V200H0Z" fill={C.cheer} />
      <Path d="M14 134V116L26 106L38 116V134ZM48 132V112L61 101L74 112V132ZM84 134V118L95 109L106 118V134Z" fill={C.rule} />
      <Path d="M22 134V122H30V134ZM57 132V119H65V132ZM91 134V124H99V134Z" fill={C.ink} />
      <Line d="M0 146Q80 134 160 148M0 163Q80 151 150 165M0 181Q80 169 156 183" color={C.outline} width={5} />
      <Lama />
    </G>
  ),
};

/** Gezeichnete Ansicht eines Orts. Der Name steht daneben, deshalb für Screenreader unsichtbar. */
export const Postcard = ({ id, width }: { id: StopId; width: number }) => (
  <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
    <Svg width={width} height={(width * 200) / 320} viewBox="0 0 320 200">{SCENES[id]}</Svg>
  </View>
);
