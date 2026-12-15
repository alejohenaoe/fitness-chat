// mobile: localStorage → expo-secure-store (async getAccessToken / clearTokens)
import { create } from 'zustand';
import { isAxiosError } from 'axios';
import type { User, UserProfile, ChatMessage, DailyProgress, MealLog, ExerciseLog } from '../types';
import api, { getAccessToken, getRefreshToken, setTokens, clearTokens, onSessionExpired } from '../services/api';

const AUTH_TIMEOUT = 30000;

interface AppStore {
  initialized: boolean;
  user: User | null;
  token: string | null;
  refresh: string | null;
  setAuth: (user: User, token: string, refresh: string) => void;
  setProfile: (profile: UserProfile) => void;
  logout: () => void;
  initAuth: () => Promise<void>;
  loadTodayData: () => Promise<void>;

  // mobile: estados de red y sesión
  /** Se abrió la app sin conexión con una sesión guardada: se conserva y se reintenta. */
  bootOffline: boolean;
  /** El servidor rechazó la renovación del token: se avisa y se vuelve al inicio de sesión. */
  sessionExpired: boolean;
  expireSession: () => void;
  /** Cargando la conversación y los totales de hoy (para no mostrar el chat vacío). */
  todayLoading: boolean;
  /** La conversación de hoy ya se trajo bien al menos una vez (si no, se reintenta al volver la red). */
  todayLoaded: boolean;

  currentSessionMessages: ChatMessage[];
  addMessage: (message: ChatMessage) => void;
  updateMessage: (index: number, updates: Partial<ChatMessage>) => void;
  isAiTyping: boolean;
  setAiTyping: (typing: boolean) => void;

  dailyProgress: DailyProgress;
  updateDailyProgress: (data: Partial<DailyProgress>) => void;

  todayMeals: MealLog[];
  todayExercises: ExerciseLog[];
  setTodayMeals: (meals: MealLog[]) => void;
  setTodayExercises: (exercises: ExerciseLog[]) => void;
  removeMeal: (mealId: number) => void;
  removeExercise: (exerciseId: number) => void;
}

export const useAppStore = create<AppStore>((set, get) => ({
  initialized: false,
  user: null, token: null, refresh: null,

  // mobile: SecureStore is async, so initAuth reads tokens with await
  initAuth: async () => {
    const access = await getAccessToken();
    const refresh = await getRefreshToken();
    if (!access || !refresh) {
      set({ initialized: true, bootOffline: false });
      return;
    }

    // mobile: sin respuesta del servidor (sin red o demasiado lenta) no se borra la sesión:
    // se muestra "Sin conexión" con Reintentar.
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      set({ initialized: true, bootOffline: true });
    }, AUTH_TIMEOUT);

    try {
      const { data } = await api.get('/auth/me/');
      if (timedOut) return;
      clearTimeout(timer);
      const currentAccess = await getAccessToken();
      const currentRefresh = await getRefreshToken();
      set({ user: data, token: currentAccess, refresh: currentRefresh, initialized: true, bootOffline: false });
      get().loadTodayData();
    } catch (e) {
      if (timedOut) return;
      clearTimeout(timer);
      if (isAxiosError(e) && !e.response) {
        set({ initialized: true, bootOffline: true });
        return;
      }
      await clearTokens();
      set({ initialized: true, bootOffline: false });
    }
  },

  setAuth: async (user, token, refresh) => {
    await setTokens(token, refresh);
    set({ user, token, refresh });
    get().loadTodayData();
  },

  setProfile: (profile) => set((s) => (s.user ? { user: { ...s.user, profile } } : {})),

  logout: async () => {
    await clearTokens();
    set({
      user: null, token: null, refresh: null,
      currentSessionMessages: [],
      todayMeals: [], todayExercises: [],
      sessionExpired: false, todayLoading: true, todayLoaded: false,
    });
  },

  bootOffline: false,
  sessionExpired: false,
  expireSession: () => {
    if (!get().user || get().sessionExpired) return;
    set({ sessionExpired: true });
  },
  todayLoading: true,
  todayLoaded: false,

  loadTodayData: async () => {
    set({ todayLoading: true });
    try {
      const [sessionRes, meals, exercises, dashboard] = await Promise.allSettled([
        api.get('/chat/sessions/today/'),
        api.get('/nutrition/today/'),
        api.get('/exercise/today/'),
        api.get('/dashboard/today/'),
      ]);

      if (sessionRes.status === 'fulfilled') {
        const sessionId = sessionRes.value.data.id ?? sessionRes.value.data[0]?.id;
        if (sessionId) {
          const { data: messages } = await api.get(`/chat/sessions/${sessionId}/messages/`);
          set({ currentSessionMessages: messages, todayLoaded: true });
        } else {
          set({ currentSessionMessages: [], todayLoaded: true });
        }
      }
      if (meals.status === 'fulfilled') set({ todayMeals: meals.value.data.logs || [] });
      if (exercises.status === 'fulfilled') set({ todayExercises: exercises.value.data.logs || [] });
      if (dashboard.status === 'fulfilled') {
        const d = dashboard.value.data;
        set((s) => ({
          dailyProgress: {
            ...s.dailyProgress,
            caloriesConsumed: d.calories_consumed ?? 0,
            caloriesBurned: d.calories_burned ?? 0,
            netCalories: d.net_calories ?? 0,
            calorieTarget: d.calorie_target ?? 2100,
            progressPct: d.progress_pct ?? 0,
            proteinG: d.protein_g ?? 0,
            carbsG: d.carbs_g ?? 0,
            fatG: d.fat_g ?? 0,
            mealsLogged: d.meals ?? [],
            exercisesLogged: d.exercises ?? [],
          },
        }));
      }
    } catch {
      // silent fail — datos del día son opcionales al arrancar
    } finally {
      set({ todayLoading: false });
    }
  },

  currentSessionMessages: [],
  addMessage: (message) => set((s) => ({ currentSessionMessages: [...s.currentSessionMessages, message] })),
  updateMessage: (index, updates) =>
    set((s) => ({
      currentSessionMessages: s.currentSessionMessages.map((m, i) =>
        i === index ? { ...m, ...updates } : m
      ),
    })),
  isAiTyping: false,
  setAiTyping: (typing) => set({ isAiTyping: typing }),

  dailyProgress: {
    caloriesConsumed: 0, caloriesBurned: 0, netCalories: 0,
    calorieTarget: 2100, progressPct: 0,
    proteinG: 0, carbsG: 0, fatG: 0,
    mealsLogged: [], exercisesLogged: [],
  },
  updateDailyProgress: (data) =>
    set((s) => ({
      dailyProgress: {
        ...s.dailyProgress, ...data,
        mealsLogged: data.mealsLogged ?? s.dailyProgress.mealsLogged,
        exercisesLogged: data.exercisesLogged ?? s.dailyProgress.exercisesLogged,
      },
    })),

  todayMeals: [],
  todayExercises: [],
  setTodayMeals: (meals) => set({ todayMeals: meals }),
  setTodayExercises: (exercises) => set({ todayExercises: exercises }),
  removeMeal: (mealId) => set((s) => ({ todayMeals: s.todayMeals.filter((m) => m.id !== mealId) })),
  removeExercise: (exerciseId) =>
    set((s) => ({ todayExercises: s.todayExercises.filter((e) => e.id !== exerciseId) })),
}));

// mobile: api.ts avisa cuando el servidor rechaza la renovación del token.
onSessionExpired(() => useAppStore.getState().expireSession());
