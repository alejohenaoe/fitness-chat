// TEMPORAL (Fase C): menú de prueba para ver a Capi gordito y cada estado sin esperar a los datos.
// Se abre manteniendo presionado a Capi en la barra, solo en desarrollo. Se quita al cerrar la Fase C.
// (DevSettings.addMenuItem no sirve: Expo Go no muestra opciones propias en su menú.)
import { Alert } from 'react-native';
import { showToast } from '../../stores/useToast';
import { selectGordo, useCapi } from '../../stores/useCapi';
import { useCapiPrefs } from '../../stores/useCapiPrefs';
import { celebrationFor, type CelebrationInput } from '../../utils/capiCelebration';
import { CAPI_RUNNER, CAPI_STATES, type CapiState } from './frames';

const STATES = Object.keys(CAPI_STATES.normal) as CapiState[];

/** Momentos de ejemplo (meta 2.000 kcal), sin llamar a la IA ni crear registros. */
const SAMPLE: CelebrationInput = {
  foodsNew: 1, exercisesNew: 0, before: { consumed: 1200, burned: 0 }, after: { consumed: 1700, burned: 0 },
  target: 2000, hadRowsToday: true, metaShownToday: false,
};
const MOMENTS: Record<string, Partial<CelebrationInput>> = {
  'Comida (píldora)': {},
  'Meta (trofeo)': { after: { consumed: 1900, burned: 0 } },
  'Ejercicio (grande)': { foodsNew: 0, exercisesNew: 1, after: { consumed: 1200, burned: 170 } },
  'Anotar (meta cumplida)': { before: { consumed: 1900, burned: 0 }, after: { consumed: 2000, burned: 0 } },
};
/** Simula la meta cumplida y deja que el aviso sobre el campo vuelva a salir hoy. */
const PEEK_TEST = 'Aviso del campo';
const NAMES = [...Object.keys(MOMENTS), PEEK_TEST];

function testPeek() {
  useCapi.getState().setDev({ devMeta: true });
  useCapiPrefs.setState({ peekShownOn: null, remindAtMeta: true });
  showToast('Escribe algo en Registrar para ver a Capi sobre el campo');
}

function playMoment(name: string) {
  if (name === PEEK_TEST) return testPeek();
  const capi = useCapi.getState();
  capi.play('feliz');
  capi.celebrate(celebrationFor({ ...SAMPLE, ...MOMENTS[name] }), CAPI_RUNNER[selectGordo(capi) ? 'gordo' : 'normal'].crossMs);
}

function openMomentsMenu(page = 0) {
  // Android admite como mucho 3 botones en una alerta: dos momentos y «Más…».
  const names = NAMES.slice(page * 2, page * 2 + 2);
  const more = page * 2 + 2 < NAMES.length;
  Alert.alert(
    'Momentos de Capi',
    'Ejemplos con una meta de 2.000 kcal. No crean registros.',
    [
      ...names.map((name) => ({ text: name, onPress: () => playMoment(name) })),
      ...(more ? [{ text: 'Más…', onPress: () => openMomentsMenu(page + 1) }] : []),
    ],
    { cancelable: true },
  );
}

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
      // Gordito y estado vuelven solos a «automático» al terminar su ciclo.
      { text: 'Momentos…', onPress: () => openMomentsMenu() },
    ],
    { cancelable: true },
  );
}
