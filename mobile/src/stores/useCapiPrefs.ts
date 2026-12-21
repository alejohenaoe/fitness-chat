// Preferencias de Capi guardadas en el teléfono (no en la cuenta, como la apariencia).
// - remindAtMeta: el aviso sobre el campo de escritura con la meta cumplida (Perfil, V1-8/V1-9).
// - peekShownOn: el día en que ya salió ese aviso (sale una vez al día).
import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { format } from 'date-fns';

const KEYS = { remindAtMeta: 'capi_remind_at_meta', peekShownOn: 'capi_peek_shown_on' } as const;

const todayKey = () => format(new Date(), 'yyyy-MM-dd');

interface CapiPrefs {
  /** Ya se leyó lo guardado (antes de eso no sale el aviso). */
  loaded: boolean;
  remindAtMeta: boolean;
  peekShownOn: string | null;
  load: () => Promise<void>;
  setRemindAtMeta: (on: boolean) => void;
  markPeekShown: () => void;
}

export const useCapiPrefs = create<CapiPrefs>((set, get) => ({
  loaded: false,
  remindAtMeta: true,
  peekShownOn: null,
  load: async () => {
    if (get().loaded) return;
    const [remind, shownOn] = await Promise.all([
      SecureStore.getItemAsync(KEYS.remindAtMeta).catch(() => null),
      SecureStore.getItemAsync(KEYS.peekShownOn).catch(() => null),
    ]);
    // Encendido de entrada: solo se apaga si el usuario lo apagó.
    set({ loaded: true, remindAtMeta: remind !== 'off', peekShownOn: shownOn });
  },
  setRemindAtMeta: (on) => {
    set({ remindAtMeta: on });
    SecureStore.setItemAsync(KEYS.remindAtMeta, on ? 'on' : 'off').catch(() => {});
  },
  markPeekShown: () => {
    const today = todayKey();
    set({ peekShownOn: today });
    SecureStore.setItemAsync(KEYS.peekShownOn, today).catch(() => {});
  },
}));

/** ¿Puede salir hoy el aviso sobre el campo? */
export const selectCanPeek = (s: CapiPrefs) => s.loaded && s.remindAtMeta && s.peekShownOn !== todayKey();
