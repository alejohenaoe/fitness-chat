// TEMPORAL (Fase C): menú de prueba para ver a Capi gordito y cada estado sin esperar a los datos.
// Se abre manteniendo presionado a Capi en la barra, solo en desarrollo. Se quita al cerrar la Fase C.
// (DevSettings.addMenuItem no sirve: Expo Go no muestra opciones propias en su menú.)
import { Alert } from 'react-native';
import { showToast } from '../../stores/useToast';
import { useCapi } from '../../stores/useCapi';
import { CAPI_STATES, type CapiState } from './frames';

const STATES = Object.keys(CAPI_STATES.normal) as CapiState[];

export function openCapiDevMenu() {
  if (!__DEV__) return;
  const { devGordo, devState } = useCapi.getState();
  const gordoLabel = devGordo === null ? 'automático' : devGordo ? 'sí' : 'no';
  Alert.alert(
    'Prueba de Capi',
    `Gordito: ${gordoLabel} · Estado: ${devState ?? 'automático'}`,
    [
      {
        text: 'Gordito sí/no',
        onPress: () => {
          const next = devGordo === null ? true : devGordo ? false : null;
          useCapi.getState().setDev({ devGordo: next });
          showToast(`Capi gordito: ${next === null ? 'automático' : next ? 'sí' : 'no'}`);
        },
      },
      {
        text: 'Siguiente estado',
        onPress: () => {
          const i = devState === null ? -1 : STATES.indexOf(devState);
          const next = i + 1 < STATES.length ? STATES[i + 1] : null;
          useCapi.getState().setDev({ devState: next });
          showToast(`Capi: ${next ?? 'automático'}`);
        },
      },
      {
        text: 'Todo automático',
        style: 'cancel',
        onPress: () => {
          useCapi.getState().setDev({ devGordo: null, devState: null });
          showToast('Capi: automático');
        },
      },
    ],
    { cancelable: true },
  );
}
