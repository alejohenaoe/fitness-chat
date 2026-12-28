import { PixelRatio, View } from 'react-native';
import { Capi, capiSize } from '../capi/Capi';
import { CAPI_GRID, CAPI_STATES } from '../capi/frames';
import { selectGordo, useCapi } from '../../stores/useCapi';

/**
 * Ancho de Capi pensando en el chat. Capi V2 trae su propio globo con los tres puntos (sin texto
 * al lado, decidido el 2026-12-26): a este tamaño cada píxel del dibujo mide ~1 pt y los puntos se leen.
 */
const CAPI_W = 37;

/**
 * Capi pensando, con su globo, mientras llega la respuesta. Se ve también con el teclado abierto,
 * cuando la barra (y su Capi) no se ve.
 */
export function TypingIndicator() {
  const gordo = useCapi(selectGordo);
  const anim = CAPI_STATES[gordo ? 'gordo' : 'normal'].piensa;
  const size = capiSize(CAPI_W);
  // El globo sale de la caja de Capi hacia la derecha: se le guarda ese espacio.
  const globe = ((anim.gridW - anim.offsetX - CAPI_GRID.w) * size.k) / PixelRatio.get();
  return (
    <View
      className="flex-row items-end p-0.5"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Capi está pensando"
    >
      <Capi state="piensa" gordo={gordo} width={CAPI_W} style={{ marginRight: Math.max(0, globe) }} />
    </View>
  );
}
