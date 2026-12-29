// Preferencias de Capi guardadas en este navegador (no en la cuenta). Versión web de
// mobile/src/stores/useCapiPrefs.ts: localStorage en vez de SecureStore, con la misma forma (load asíncrono).
// - remindAtMeta: el aviso sobre el campo de escritura con la meta cumplida (Perfil).
// - peekShownOn: el día en que ya salió ese aviso (sale una vez al día).
// - wasGordito: si Capi estaba gordito la última vez; al volver a normal da un saltito de feliz.
import { create } from 'zustand';
import { format } from 'date-fns';

const KEYS = { remindAtMeta: 'capi_remind_at_meta', peekShownOn: 'capi_peek_shown_on', wasGordito: 'capi_was_gordito' } as const;

const todayKey = () => format(new Date(), 'yyyy-MM-dd');

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Navegación privada o almacenamiento lleno: se queda solo en memoria.
  }
};

interface CapiPrefs {
  /** Ya se leyó lo guardado (antes de eso no sale el aviso). */
  loaded: boolean;
  remindAtMeta: boolean;
  peekShownOn: string | null;
  wasGordito: boolean;
  load: () => Promise<void>;
  setRemindAtMeta: (on: boolean) => void;
  markPeekShown: () => void;
  setWasGordito: (on: boolean) => void;
}

export const useCapiPrefs = create<CapiPrefs>((set, get) => ({
  loaded: false,
  remindAtMeta: true,
  peekShownOn: null,
  wasGordito: false,
  load: async () => {
    if (get().loaded) return;
    // Encendido de entrada: solo se apaga si el usuario lo apagó.
    set({
      loaded: true,
      remindAtMeta: read(KEYS.remindAtMeta) !== 'off',
      peekShownOn: read(KEYS.peekShownOn),
      wasGordito: read(KEYS.wasGordito) === 'yes',
    });
  },
  setRemindAtMeta: (on) => {
    set({ remindAtMeta: on });
    write(KEYS.remindAtMeta, on ? 'on' : 'off');
  },
  markPeekShown: () => {
    const today = todayKey();
    set({ peekShownOn: today });
    write(KEYS.peekShownOn, today);
  },
  setWasGordito: (on) => {
    set({ wasGordito: on });
    write(KEYS.wasGordito, on ? 'yes' : 'no');
  },
}));

/** ¿Puede salir hoy el aviso sobre el campo? */
export const selectCanPeek = (s: CapiPrefs) => s.loaded && s.remindAtMeta && s.peekShownOn !== todayKey();
