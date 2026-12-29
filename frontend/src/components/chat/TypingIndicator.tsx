import { Capi, useCapiSize } from '../capi/Capi';
import { CAPI_GRID, CAPI_STATES } from '../capi/frames';
import { selectGordo, useCapi } from '../../stores/useCapi';

/**
 * Ancho de Capi pensando en el chat (como en la app). Capi V2 trae su propio globo con los tres puntos,
 * sin texto al lado: a este tamaño cada píxel del dibujo mide ~1 px y los puntos se leen.
 */
const CAPI_W = 37;

/** Capi pensando, con su globo, mientras llega la respuesta. */
export const TypingIndicator = () => {
  const gordo = useCapi(selectGordo);
  const anim = CAPI_STATES[gordo ? 'gordo' : 'normal'].piensa;
  const size = useCapiSize(CAPI_W);
  // El globo sale de la caja de Capi hacia la derecha: se le guarda ese espacio.
  const globe = (anim.gridW - anim.offsetX - CAPI_GRID.w) * size.px;
  return (
    <div className="flex items-end p-0.5" role="status" aria-label="Capi está pensando">
      <Capi state="piensa" gordo={gordo} width={CAPI_W} style={{ marginRight: Math.max(0, globe) }} />
    </div>
  );
};
