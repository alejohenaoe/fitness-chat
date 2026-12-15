import { create } from 'zustand';

type Toast = { id: number; text: string };

interface ToastStore {
  toast: Toast | null;
  show: (text: string) => void;
  hide: (id: number) => void;
}

/** Aviso breve de toda la app (uno a la vez; el nuevo reemplaza al anterior). Lo pinta <Toaster />. */
export const useToast = create<ToastStore>((set) => ({
  toast: null,
  show: (text) => set({ toast: { id: Date.now(), text } }),
  hide: (id) => set((s) => (s.toast?.id === id ? { toast: null } : {})),
}));

export const showToast = (text: string) => useToast.getState().show(text);
