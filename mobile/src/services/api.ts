// mobile: localStorage → expo-secure-store (async); import.meta.env → process.env
import axios, { isAxiosError } from 'axios';
import * as SecureStore from 'expo-secure-store';

const BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000/api/v1';

const api = axios.create({ baseURL: BASE_URL, timeout: 20000 });

// mobile: SecureStore is async — these helpers are async unlike the web versions
export const getAccessToken = (): Promise<string | null> =>
  SecureStore.getItemAsync('access_token');
export const getRefreshToken = (): Promise<string | null> =>
  SecureStore.getItemAsync('refresh_token');

export const setTokens = async (
  access: string | null,
  refresh?: string | null,
): Promise<void> => {
  if (access) await SecureStore.setItemAsync('access_token', access);
  else await SecureStore.deleteItemAsync('access_token');
  if (refresh !== undefined) {
    if (refresh) await SecureStore.setItemAsync('refresh_token', refresh);
    else await SecureStore.deleteItemAsync('refresh_token');
  }
};

export const clearTokens = async (): Promise<void> => {
  await SecureStore.deleteItemAsync('access_token');
  await SecureStore.deleteItemAsync('refresh_token');
};

api.interceptors.request.use(async (config) => {
  const token = await getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// mobile: aviso de sesión vencida (lo registra el store). Solo cuando el servidor rechaza
// la renovación: sin red no se cierra la sesión.
let sessionExpiredHandler: (() => void) | null = null;
export const onSessionExpired = (fn: () => void) => {
  sessionExpiredHandler = fn;
};

let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = [];

const processQueue = (error: unknown, token: string | null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token!);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const orig = error.config;
    const isAuthCall = /\/auth\/(login|register)\//.test(orig?.url ?? '');
    if (error.response?.status === 401 && !orig._retried && !isAuthCall) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          orig.headers.Authorization = `Bearer ${token}`;
          return axios(orig);
        });
      }

      orig._retried = true;
      isRefreshing = true;

      const refresh = await getRefreshToken();
      if (!refresh) {
        isRefreshing = false;
        processQueue(error, null);
        sessionExpiredHandler?.();
        return Promise.reject(error);
      }
      try {
        const { data } = await axios.post(`${BASE_URL}/auth/token/refresh/`, { refresh });
        await setTokens(data.access, data.refresh);
        processQueue(null, data.access);
        orig.headers.Authorization = `Bearer ${data.access}`;
        return axios(orig);
      } catch (err) {
        processQueue(err, null);
        // mobile: si el servidor respondió (token vencido o revocado), la sesión terminó.
        // Si no respondió (sin red), se conservan los tokens para reintentar después.
        if (isAxiosError(err) && err.response) {
          await clearTokens();
          sessionExpiredHandler?.();
        }
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  },
);

export default api;
