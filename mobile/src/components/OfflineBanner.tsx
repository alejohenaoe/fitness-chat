import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useColors } from '../context/ThemeContext';
import { recheckConnection, useOnline } from '../services/network';

/** Aviso de las maquetas cuando no hay conexión, arriba de cada pantalla, con "Reintentar". */
export function OfflineBanner() {
  const online = useOnline();
  const colors = useColors();
  const [checking, setChecking] = useState(false);

  if (online) return null;

  const retry = async () => {
    setChecking(true);
    try {
      await recheckConnection();
    } finally {
      setChecking(false);
    }
  };

  return (
    <View
      accessibilityRole="alert"
      className="mx-2.5 mb-1.5 flex-row items-center gap-2 rounded-xl bg-danger-soft px-3 py-1.5"
    >
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path
          d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M14.5 10.4A10 10 0 0 1 19 13M12 20h.01"
          stroke={colors.dangerInk}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
      <Text className="flex-1 font-sans text-[13px] text-danger-ink">Sin conexión. Revisa tu red para enviar mensajes.</Text>
      <Pressable
        onPress={retry}
        disabled={checking}
        accessibilityRole="button"
        hitSlop={6}
        className="min-h-[36px] justify-center"
        style={{ opacity: checking ? 0.5 : 1 }}
      >
        <Text className="font-sans-bold text-[13px] text-danger-ink underline">Reintentar</Text>
      </Pressable>
    </View>
  );
}
