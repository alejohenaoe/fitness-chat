import type { ReactNode } from 'react';
import { View, Text } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { formatKcal } from '../../utils/format';
import { useColors } from '../../context/ThemeContext';

/** Título grande de pantalla (Progreso, Diario, Perfil), como en la maqueta. */
export function ScreenTitle({ children }: { children: ReactNode }) {
  return (
    <Text className="font-num-bold text-[30px] uppercase leading-[32px] text-ink" accessibilityRole="header">
      {children}
    </Text>
  );
}

/** Encabezado de sección: "MACROS PROMEDIO ........ meta de tu perfil". */
export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <View className="mb-2 flex-row items-baseline justify-between gap-3">
      <Text className="font-num-bold text-[13px] uppercase tracking-[1.3px] text-ink" accessibilityRole="header">
        {children}
      </Text>
      {typeof aside === 'string' ? (
        <Text className="font-sans-semibold text-[12.5px] text-muted">{aside}</Text>
      ) : (
        aside
      )}
    </View>
  );
}

/** Cifra principal de la pantalla: etiqueta, número grande y una línea de contexto. */
export function Kpi({ label, value, sub }: { label: string; value: number | null; sub: ReactNode }) {
  return (
    <View>
      <Text className="font-num-semibold text-[12.5px] uppercase tracking-[1.5px] text-muted">{label}</Text>
      <View className="flex-row items-baseline">
        <Text className="font-num-bold text-[66px] leading-[66px] text-ink">
          {value === null ? '—' : formatKcal(value)}
        </Text>
        <Text className="ml-1 font-num-semibold text-[20px] text-muted">kcal</Text>
      </View>
      <Text className="mt-1 font-sans text-[13.5px] leading-[19px] text-ink-2">{sub}</Text>
    </View>
  );
}

/** Texto en negrita dentro de un párrafo (equivale a <b> en la web). */
export function B({ children }: { children: ReactNode }) {
  return <Text className="font-sans-semibold text-ink">{children}</Text>;
}

const MACRO_ROWS = [
  { key: 'protein', label: 'Proteína', color: 'bg-protein' },
  { key: 'carbs', label: 'Carbohidratos', color: 'bg-carbs' },
  { key: 'fat', label: 'Grasas', color: 'bg-fat' },
] as const;

type Macros = { protein: number; carbs: number; fat: number };

/** Macros contra la meta del perfil, con la barra del color de cada macro. */
export function MacroRows({ values, goals }: { values: Macros; goals: Macros }) {
  return (
    <View className="gap-3">
      {MACRO_ROWS.map((m) => {
        const pct = goals[m.key] > 0 ? Math.min(100, (values[m.key] / goals[m.key]) * 100) : 0;
        return (
          <View key={m.key}>
            <View className="flex-row items-center gap-2">
              <View className={`h-[9px] w-[9px] rounded-full ${m.color}`} />
              <Text className="flex-1 font-sans text-[14.5px] text-ink">{m.label}</Text>
              <Text className="font-num-semibold text-lg text-ink">
                {Math.round(values[m.key])}{' '}
                <Text className="font-num-medium text-sm text-muted">/ {goals[m.key]} g</Text>
              </Text>
            </View>
            <View className="mt-[5px] h-1.5 overflow-hidden rounded-md bg-line-2">
              <View className={`h-full rounded-md ${m.color}`} style={{ width: `${pct}%` }} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Línea punteada entre la etiqueta y el valor, como en un recibo.
 * Se dibuja con SVG porque iOS no pinta bordes punteados en un solo lado.
 */
export function Leader({ color }: { color?: string }) {
  const colors = useColors();
  return (
    <Svg height={2} style={{ flex: 1, minWidth: 12, marginHorizontal: 6, marginBottom: 5 }}>
      <Line x1="0" y1="1" x2="100%" y2="1" stroke={color ?? colors.leader} strokeWidth={1.5} strokeDasharray="1.5 3" strokeLinecap="round" />
    </Svg>
  );
}

export type LedgerRow = { key: string; lead?: string; label: string; value: string };

/** Lista tipo recibo: "Lun  Pesas, tren superior ........ 310". */
export function Ledger({ rows, wideLead }: { rows: LedgerRow[]; wideLead?: boolean }) {
  return (
    <View>
      {rows.map((r) => (
        <View key={r.key} className="flex-row items-end border-b border-line py-[7px]">
          {r.lead !== undefined && (
            <Text className="font-num text-[14.5px] text-muted" style={{ width: wideLead ? 40 : 32 }}>
              {r.lead}
            </Text>
          )}
          <Text className="flex-shrink font-sans text-[14.5px] text-ink" numberOfLines={1}>
            {r.label}
          </Text>
          <Leader />
          <Text className="font-num-semibold text-[17px] text-ink">{r.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <Text className="font-sans text-[14.5px] leading-[20px] text-muted">{children}</Text>;
}
