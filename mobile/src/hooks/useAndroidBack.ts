import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Botón atrás del sistema en Android, solo mientras la pantalla está enfocada y `enabled`.
 * `onBack` devuelve true si lo manejó (no se navega) o false para el comportamiento normal.
 */
export function useAndroidBack(onBack: () => boolean, enabled = true) {
  const handler = useRef(onBack);
  useEffect(() => {
    handler.current = onBack;
  });

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || !enabled) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => handler.current());
      return () => sub.remove();
    }, [enabled]),
  );
}
