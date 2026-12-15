import { useEffect, useState } from 'react';
import { View, Text, Pressable, Keyboard, Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useColors } from '../context/ThemeContext';
import { ON_VOLT } from '../theme/colors';

/** Íconos de las maquetas (trazo de 2 px, 22 × 22). */
function TabIcon({ name, color }: { name: string; color: string }) {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      {name === 'hoy' && (
        <>
          <Circle cx={12} cy={12} r={8} {...stroke} />
          <Path d="M12 7v5l3 2" {...stroke} />
        </>
      )}
      {name === 'progreso' && <Path d="M5 20V12M12 20V5M19 20v-9" {...stroke} />}
      {name === 'diario' && (
        <>
          <Rect x={4} y={5} width={16} height={15} rx={2} {...stroke} />
          <Path d="M4 10h16M9 3v4M15 3v4" {...stroke} />
        </>
      )}
      {name === 'perfil' && (
        <>
          <Circle cx={12} cy={8.5} r={3.8} {...stroke} />
          <Path d="M5 20c1.2-3.6 4-5 7-5s5.8 1.4 7 5" {...stroke} />
        </>
      )}
    </Svg>
  );
}

/** Barra de pestañas de las maquetas: la pestaña activa lleva una píldora volt detrás del ícono. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useColors();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // Android sube la barra junto con el teclado y quedaba encima del campo del chat:
  // se esconde mientras el teclado está abierto (como `tabBarHideOnKeyboard`).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardOpen) return null;

  return (
    <View
      accessibilityRole="tablist"
      className="flex-row border-t border-line bg-paper px-1.5 pt-1.5"
      style={{ paddingBottom: Math.max(insets.bottom, 6) }}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;

        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            className="min-h-[48px] flex-1 items-center gap-[3px] py-1"
          >
            <View className={`rounded-full px-3.5 py-0.5 ${focused ? 'bg-volt' : ''}`}>
              <TabIcon name={route.name} color={focused ? ON_VOLT : colors.muted} />
            </View>
            <Text className={`font-sans-semibold text-[11.5px] ${focused ? 'text-ink' : 'text-muted'}`}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
