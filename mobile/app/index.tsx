import { Redirect } from 'expo-router';
import { useAppStore } from '../src/stores/useAppStore';

/**
 * La dirección raíz (`/`). La app instalada siempre abre aquí (`fitnesschat:///`); sin esta pantalla
 * Expo Router mostraba «Unmatched Route» por fuera de app/_layout.tsx, y ni AuthGuard ni la pantalla de
 * inicio animada llegaban a montarse (en Expo Go no se notaba). Manda a Hoy si hay sesión o a Entrar.
 */
export default function Index() {
  const initialized = useAppStore((s) => s.initialized);
  const bootOffline = useAppStore((s) => s.bootOffline);
  const user = useAppStore((s) => s.user);

  // Mientras se revisa la sesión, la tapa la pantalla de inicio; sin conexión, la tapa «Sin conexión».
  if (!initialized || (bootOffline && !user)) return null;
  return <Redirect href={user ? '/(tabs)/hoy' : '/(auth)/login'} />;
}
