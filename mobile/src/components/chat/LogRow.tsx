import { useRef, type ReactNode } from 'react';
import { Platform, Pressable, Text } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Svg, { Path } from 'react-native-svg';

export function TrashIcon({ color, size = 15 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/**
 * Registro del marcador que se desliza para mostrar "Borrar" (maquetas): a la izquierda en
 * iOS, hacia cualquier lado en Android. Tocarlo también abre o cierra la opción, y el lector
 * de pantalla ofrece la acción "Borrar" sin tener que deslizar.
 */
export function SwipeRow({
  label, a11yLabel, disabled, onDelete, children,
}: {
  label: string;
  a11yLabel: string;
  disabled?: boolean;
  onDelete: () => void;
  children: ReactNode;
}) {
  const ref = useRef<SwipeableMethods>(null);
  const isOpen = useRef(false);

  const del = () => {
    ref.current?.close();
    onDelete();
  };

  const action = () => (
    <Pressable
      onPress={del}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Borrar ${label}`}
      className="w-[84px] flex-row items-center justify-center gap-1.5 bg-danger"
    >
      <TrashIcon color="#FFFFFF" />
      <Text className="font-sans-bold text-sm text-white">Borrar</Text>
    </Pressable>
  );

  return (
    <Swipeable
      ref={ref}
      enabled={!disabled}
      friction={2}
      leftThreshold={40}
      rightThreshold={40}
      overshootLeft={false}
      overshootRight={false}
      renderRightActions={action}
      renderLeftActions={Platform.OS === 'android' ? action : undefined}
      onSwipeableWillOpen={() => (isOpen.current = true)}
      onSwipeableWillClose={() => (isOpen.current = false)}
    >
      <Pressable
        onPress={() => (isOpen.current ? ref.current?.close() : ref.current?.openRight())}
        accessibilityLabel={a11yLabel}
        accessibilityHint="Desliza para mostrar la opción Borrar"
        accessibilityActions={[{ name: 'delete', label: 'Borrar' }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && !disabled && del()}
        className="flex-1 flex-row items-center gap-2.5 bg-night py-[9px]"
        style={{ minHeight: 44 }}
      >
        {children}
      </Pressable>
    </Swipeable>
  );
}
