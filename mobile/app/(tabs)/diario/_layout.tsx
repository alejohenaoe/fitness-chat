import { Stack } from 'expo-router';

/** Pila propia del Diario: la lista y el detalle de cada día (con gesto de volver en iOS). */
export default function DiarioLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F6F5F1' } }} />;
}
