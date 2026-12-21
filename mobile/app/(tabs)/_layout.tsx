import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useSegments } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '../../src/components/TabBar';
import { CapiBubble, useSyncDaysOver } from '../../src/components/capi/CapiCompanion';
import { CapiLeadAndCelebration } from '../../src/components/capi/CapiMoments';
import { useCapi } from '../../src/stores/useCapi';
import { useAppStore } from '../../src/stores/useAppStore';
import { useCapiPrefs } from '../../src/stores/useCapiPrefs';

export default function TabsLayout() {
  // D11: Capi saluda la primera vez que ve una sesión (al entrar, al registrarse o al abrir la app
  // con la sesión guardada). Va aquí y no en la barra porque la barra se desmonta con el teclado.
  const userId = useAppStore((s) => s.user?.id);
  const greetedFor = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (userId == null || greetedFor.current === userId) return;
    greetedFor.current = userId;
    useCapi.getState().play('saluda');
  }, [userId]);

  // Gordito (D3): días pasados de la meta, para la barra, los momentos y Capi grande.
  useSyncDaysOver(userId != null);

  // Preferencias de Capi guardadas en el teléfono (el aviso sobre el campo de escritura).
  useEffect(() => {
    useCapiPrefs.getState().load();
  }, []);

  // Capi camina al cambiar de pestaña (no al abrir la app).
  const tab = (useSegments() as string[])[1];
  const lastTab = useRef(tab);
  useEffect(() => {
    if (tab && lastTab.current && tab !== lastTab.current) useCapi.getState().play('camina');
    lastTab.current = tab;
  }, [tab]);

  return (
    // Cada toque cuenta para que Capi no se duerma (no interfiere con los toques de la pantalla).
    <View style={{ flex: 1 }} onTouchStart={() => useCapi.getState().touch()}>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
        <Tabs.Screen name="hoy" options={{ title: 'Hoy' }} />
        <Tabs.Screen name="progreso" options={{ title: 'Progreso' }} />
        <Tabs.Screen name="diario" options={{ title: 'Diario' }} />
        <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
      </Tabs>
      <CapiBubble />
      {/* Comer, correr y la celebración grande, encima de todo (también de la barra). */}
      <CapiLeadAndCelebration />
    </View>
  );
}
