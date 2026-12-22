import '../global.css';
import { useEffect, useMemo } from 'react';
import type React from 'react';
import { Stack, router, useSegments, ThemeProvider as NavThemeProvider, DarkTheme, DefaultTheme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../src/services/network';
import {
  useFonts,
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  Barlow_700Bold,
} from '@expo-google-fonts/barlow';
import {
  BarlowCondensed_400Regular,
  BarlowCondensed_500Medium,
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
} from '@expo-google-fonts/barlow-condensed';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { useAppStore } from '../src/stores/useAppStore';
import { Toaster } from '../src/components/Toaster';
import { BootOffline, ConnectionWatcher, SessionExpiredDialog } from '../src/components/AppStatus';
// Fase C.5: mantiene la pantalla de inicio nativa hasta que la animada esté pintada.
import { AnimatedSplash } from '../src/components/capi/AnimatedSplash';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

function AuthGuard() {
  const { initialized, user, bootOffline } = useAppStore();
  const segments = useSegments();

  // Al salir de una cuenta no deben quedar en caché los datos de la anterior.
  useEffect(() => {
    if (!user) queryClient.clear();
  }, [user]);

  useEffect(() => {
    // Sin conexión al abrir, la sesión se conserva: no se manda al inicio de sesión.
    if (!initialized || bootOffline) return;
    const inAuth = segments[0] === '(auth)';
    if (!user && !inAuth) router.replace('/(auth)/login');
    if (user && inAuth) router.replace('/(tabs)/hoy');
  }, [initialized, user, segments, bootOffline]);

  return null;
}

/** Fondo de las pantallas y barra de estado según el modo, para que no parpadeen al navegar. */
function ThemedNavigation({ children }: { children: React.ReactNode }) {
  const { scheme, colors } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = useMemo(
    () => ({
      ...base,
      colors: { ...base.colors, background: colors.paper, card: colors.paper, border: colors.line, text: colors.ink, primary: colors.ink },
    }),
    [base, colors],
  );
  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  const initAuth = useAppStore((s) => s.initAuth);
  const initialized = useAppStore((s) => s.initialized);

  const [fontsLoaded] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowCondensed_400Regular,
    BarlowCondensed_500Medium,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
  });

  useEffect(() => { initAuth(); }, []);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ThemedNavigation>
            <AuthGuard />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
            </Stack>
            <BootOffline />
            <Toaster />
            <ConnectionWatcher />
            <SessionExpiredDialog />
            {/* Pantalla de inicio animada: Capi saluda y se va cuando ya se sabe si hay sesión. */}
            <AnimatedSplash ready={initialized} />
          </ThemedNavigation>
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
