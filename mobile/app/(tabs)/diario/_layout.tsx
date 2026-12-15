import { Stack } from 'expo-router';
import { useColors } from '../../../src/context/ThemeContext';

/** Pila propia del Diario: la lista y el detalle de cada día (con gesto de volver en iOS). */
export default function DiarioLayout() {
  const colors = useColors();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }} />;
}
