import NetInfo, { useNetInfo, type NetInfoState } from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';

/**
 * Con conexión salvo que el sistema diga lo contrario: al abrir la app NetInfo aún no sabe
 * (`null`) y no queremos mostrar "Sin conexión" por un instante.
 * `isInternetReachable === false` cubre el wifi conectado pero sin internet.
 */
export const isOnline = (s: Pick<NetInfoState, 'isConnected' | 'isInternetReachable'>) =>
  s.isConnected !== false && s.isInternetReachable !== false;

// TanStack Query pausa las consultas sin red y las repite solas cuando vuelve.
onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((s) => setOnline(isOnline(s))));

export const useOnline = () => isOnline(useNetInfo());

/** Vuelve a preguntar al sistema por la conexión (botón "Reintentar"). */
export const recheckConnection = () => NetInfo.refresh();
