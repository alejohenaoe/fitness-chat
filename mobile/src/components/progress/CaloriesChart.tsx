import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { formatKcal } from '../../utils/format';
import { useColors } from '../../context/ThemeContext';

export type ChartDay = { date: string; label: string; value: number; today: boolean };

const H = 170, BASE = 140, TOP = 20, LEFT = 34;
const FONT = 'BarlowCondensed_400Regular', FONT_BOLD = 'BarlowCondensed_700Bold';

/**
 * Calorías netas por día con la línea de la meta, dibujado como en la maqueta (mismo
 * cálculo que la web). La escala sube de 1.000 en 1.000 hasta cubrir el día más alto y la
 * meta. El día de hoy va en volt con borde punteado: está en curso.
 */
export function CaloriesChart({ days, target }: { days: ChartDay[]; target: number }) {
  const [W, setW] = useState(0);
  const { ink: INK, muted: MUTED, line: LINE, volt: VOLT } = useColors();
  const max = Math.max(3000, Math.ceil(Math.max(target, ...days.map((d) => d.value)) / 1000) * 1000);
  const y = (kcal: number) => BASE - (Math.max(0, kcal) / max) * (BASE - TOP);
  const ticks = Array.from({ length: max / 1000 }, (_, i) => (i + 1) * 1000);
  const slot = (W - LEFT) / Math.max(days.length, 1);
  const barW = Math.min(26, slot * 0.7);
  const labelEvery = days.length > 10 ? 7 : 1;
  const last = days.length - 1;
  // En el mes se rotula cada 7 días y hoy; se omite una etiqueta si quedaría encima de la de hoy.
  const showLabel = (i: number, today: boolean) => today || (i % labelEvery === 0 && (labelEvery === 1 || last - i >= 3));

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Calorías netas por día con la meta de ${formatKcal(target)}`}
    >
      {W > 0 && (
        <Svg width={W} height={H}>
          {ticks.map((t) => (
            <Line key={`g${t}`} x1={LEFT} x2={W} y1={y(t)} y2={y(t)} stroke={LINE} strokeWidth={1} />
          ))}
          <Line x1={LEFT} x2={W} y1={BASE} y2={BASE} stroke={INK} strokeWidth={1} />
          {ticks.map((t) => (
            <SvgText key={`t${t}`} x={0} y={y(t) + 4} fill={MUTED} fontSize={12} fontFamily={FONT}>
              {formatKcal(t)}
            </SvgText>
          ))}
          {days.map((d, i) => {
            const cx = LEFT + slot * i + slot / 2;
            return (
              <G key={d.date}>
                {d.value > 0 && (
                  <Rect
                    x={cx - barW / 2}
                    y={y(d.value)}
                    width={barW}
                    height={BASE - y(d.value)}
                    rx={Math.min(3, barW / 3)}
                    fill={d.today ? VOLT : INK}
                    stroke={d.today ? INK : undefined}
                    strokeWidth={d.today ? 1 : undefined}
                    strokeDasharray={d.today ? '3 2' : undefined}
                  />
                )}
                {showLabel(i, d.today) && (
                  <SvgText
                    x={cx}
                    y={158}
                    textAnchor="middle"
                    fontSize={12}
                    fill={d.today ? INK : MUTED}
                    fontFamily={d.today ? FONT_BOLD : FONT}
                  >
                    {d.label}
                  </SvgText>
                )}
              </G>
            );
          })}
          <Line x1={LEFT} x2={W} y1={y(target)} y2={y(target)} stroke={INK} strokeWidth={1.5} strokeDasharray="4 3" />
          <SvgText x={W - 2} y={y(target) - 5} textAnchor="end" fontSize={12} fill={INK} fontFamily={FONT_BOLD}>
            {`Meta ${formatKcal(target)}`}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}
