import { Text, View } from 'react-native';
import { Capi } from '../capi/Capi';
import { selectGordo, useCapi } from '../../stores/useCapi';

/**
 * «Capi está pensando…» con un Capi pequeño pensando (maqueta, Fase C.4). Se ve también con el
 * teclado abierto, cuando la barra (y su Capi) no se ve.
 */
export function TypingIndicator() {
  const gordo = useCapi(selectGordo);
  return (
    <View
      className="flex-row items-end gap-2 p-0.5"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Capi está pensando"
    >
      <Capi state="piensa" gordo={gordo} width={25.4} />
      <Text className="pb-[3px] font-sans text-[13px] text-muted">Capi está pensando…</Text>
    </View>
  );
}
