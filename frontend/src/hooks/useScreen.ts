import { useSyncExternalStore } from 'react';

/** Una media query de CSS, al día (se actualiza al cambiar el tamaño de la ventana). */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
  );
}

/** Computador: desde `lg` (1024 px) la app usa la barra lateral en vez de la barra de abajo. */
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)');

function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}
/** Hay conexión (como useOnline del celular). */
export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine);
