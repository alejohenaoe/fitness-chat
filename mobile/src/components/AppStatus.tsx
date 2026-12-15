import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '../stores/useAppStore';
import { showToast } from '../stores/useToast';
import { useOnline } from '../services/network';
import { useColors } from '../context/ThemeContext';

/** "Tu sesión venció" (texto de las maquetas): al aceptar se vuelve al inicio de sesión. */
export function SessionExpiredDialog() {
  const expired = useAppStore((s) => s.sessionExpired);
  const logout = useAppStore((s) => s.logout);

  useEffect(() => {
    if (!expired) return;
    Alert.alert(
      'Tu sesión venció',
      'Por seguridad, vuelve a entrar para seguir registrando.',
      [{ text: 'Entrar de nuevo', onPress: () => logout() }],
      { cancelable: false },
    );
  }, [expired, logout]);

  return null;
}

/**
 * Al volver la conexión: aviso "Conexión recuperada" y se reintenta lo que no cargó
 * (la conversación de hoy, o el arranque si la app abrió sin red). Las consultas de
 * Progreso y Diario las repite TanStack Query solo (ver services/network.ts).
 */
export function ConnectionWatcher() {
  const online = useOnline();
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    if (!wasOffline.current) return;
    wasOffline.current = false;
    showToast('Conexión recuperada');
    const s = useAppStore.getState();
    if (s.bootOffline) s.initAuth();
    else if (s.user && !s.todayLoaded && !s.todayLoading) s.loadTodayData();
  }, [online]);

  return null;
}

/** Pantalla de arranque cuando la app abre sin conexión: la sesión se conserva. */
export function BootOffline() {
  const bootOffline = useAppStore((s) => s.bootOffline);
  const initAuth = useAppStore((s) => s.initAuth);
  const colors = useColors();
  const [busy, setBusy] = useState(false);

  if (!bootOffline) return null;

  const retry = async () => {
    setBusy(true);
    try {
      await initAuth();
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView
      className="bg-paper"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <View className="flex-1 justify-center px-6" accessibilityViewIsModal>
        <Text className="font-num-bold text-[30px] uppercase leading-[32px] text-ink" accessibilityRole="header">
          Sin conexión
        </Text>
        <Text className="mt-2 font-sans text-[15px] leading-[21px] text-ink-2">
          No pudimos conectar con FitnessChat. Revisa tu red e intenta de nuevo; tu sesión sigue guardada.
        </Text>
        <Pressable
          onPress={retry}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ busy }}
          className="mt-6 min-h-[52px] flex-row items-center justify-center gap-2 rounded-2xl bg-ink"
          style={{ opacity: busy ? 0.75 : 1 }}
        >
          {busy && <ActivityIndicator color={colors.paper} size="small" />}
          <Text className="font-sans-bold text-base text-paper">{busy ? 'Conectando…' : 'Reintentar'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
