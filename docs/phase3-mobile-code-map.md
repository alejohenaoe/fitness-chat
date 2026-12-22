# Fase 3 — Mapa de código compartido para la app mobile

> Generado: 2026-12-11.
> Decisión: **copiar** (no monorepo). La superficie browser-específica es mínima (solo 2 archivos),
> y la complejidad de un monorepo no está justificada para este tamaño de proyecto.

---

## Criterio de clasificación

| Categoría | Criterio | Acción |
|---|---|---|
| Copiar verbatim | TypeScript puro, sin imports de browser/DOM ni de módulos web-only | Copiar tal cual |
| Adaptar | Lógica correcta pero usa `localStorage`, `import.meta.env`, o similares | Copiar y cambiar solo esas líneas |
| Reescribir | Acoplado a APIs nativas del navegador (Web Audio, Canvas, React Router) | Escribir desde cero para React Native |
| No tocar | Solo usado por la web, sin equivalente en mobile | No copiar |

---

## Archivos a copiar verbatim

Estos archivos son TypeScript puro. Se copian sin ningún cambio a `mobile/src/`.

| Origen (web) | Destino (mobile) |
|---|---|
| `frontend/src/types/index.ts` | `mobile/src/types/index.ts` |
| `frontend/src/utils/days.ts` | `mobile/src/utils/days.ts` |
| `frontend/src/utils/format.ts` | `mobile/src/utils/format.ts` |
| `frontend/src/utils/targets.ts` | `mobile/src/utils/targets.ts` |
| `frontend/src/utils/remaining.ts` | `mobile/src/utils/remaining.ts` |
| `frontend/src/utils/dayRows.ts` | `mobile/src/utils/dayRows.ts` |
| `frontend/src/utils/profileValidation.ts` | `mobile/src/utils/profileValidation.ts` |
| `frontend/src/utils/receipt.ts` | `mobile/src/utils/receipt.ts` |
| `frontend/src/components/auth/errors.ts` | `mobile/src/utils/errors.ts` |
| `frontend/src/constants/meals.ts` | `mobile/src/constants/meals.ts` |

**Nota:** si el archivo web cambia después de esta fase, hay que actualizar la copia mobile manualmente.

---

## Archivos a adaptar

### `frontend/src/services/api.ts` → `mobile/src/services/api.ts`

Dos diferencias:

1. **`localStorage`** → `expo-secure-store` (async).
   - `localStorage.getItem("access_token")` → `await SecureStore.getItemAsync("access_token")`
   - `localStorage.setItem("access_token", ...)` → `await SecureStore.setItemAsync("access_token", ...)`
   - `localStorage.removeItem("access_token")` → `await SecureStore.deleteItemAsync("access_token")`
   - Mismo patrón para `refresh_token`.

2. **`import.meta.env.VITE_API_BASE_URL`** → `process.env.EXPO_PUBLIC_API_BASE_URL`
   - El valor en desarrollo apuntará a la API local o de staging.
   - El valor en producción apuntará a `https://fitnesschat.vercel.app/api/v1/`.

No cambia ninguna lógica de llamadas HTTP ni de interceptores, salvo el cambio 3.

3. **Sesión vencida (Fase 7.2).** `onSessionExpired(fn)` registra un aviso que se llama cuando
   el servidor rechaza la renovación del token (o no hay refresh). Si la renovación falla
   **sin respuesta** (sin red), los tokens se conservan en vez de borrarse. Marcado `// mobile:`.

### `frontend/src/stores/useAppStore.ts` → `mobile/src/stores/useAppStore.ts`

Una diferencia:

- La función `initAuth` lee tokens de `localStorage` para hidratar el store al arrancar.
  En mobile, `initAuth` usará `SecureStore.getItemAsync` (async).
- El resto del store (Zustand, tipos, selectores) se copia sin cambios, salvo:
- **Fase 7.2 (marcado `// mobile:`):** `bootOffline` (si la app abre sin red, `initAuth` conserva
  la sesión en vez de borrarla), `sessionExpired` / `expireSession` (diálogo "Tu sesión venció"),
  y `todayLoading` / `todayLoaded` en `loadTodayData` (esqueleto del chat y reintento al volver la red).

---

## Archivos a reescribir para mobile

Estos archivos usan APIs del navegador y no se pueden adaptar con un reemplazo línea a línea.
Se escriben desde cero en Fase 4 y 5 usando las APIs nativas de Expo.

| Archivo web | Por qué no se adapta | Reemplazo en mobile |
|---|---|---|
| `frontend/src/constants/navigation.tsx` | SVG inline + `react-router-dom` (`to` prop) | expo-router `<Link>` y tab config de expo-router |
| `frontend/src/hooks/useVoiceRecorder.ts` | Web Audio API (`MediaRecorder`, `AudioContext`) | `expo-audio` (Fase 5, paso 2) |
| `frontend/src/hooks/useChat.ts` | `createImageBitmap`, `canvas`, `URL.createObjectURL` | `expo-image-picker`, `expo-image-manipulator` (Fase 5, paso 3) |

---

## Archivos que no se tocan

Componentes React con JSX, estilos CSS, lógica de routing web, Vite config, etc.
Todo lo que vive en `frontend/src/components/`, `frontend/src/pages/`, `frontend/src/App.tsx` y archivos de config (`vite.config.ts`, `tailwind.config.js`, etc.) es exclusivo de la web.

---

## Variable de entorno en mobile

```
# mobile/.env
EXPO_PUBLIC_API_BASE_URL=https://fitnesschat.vercel.app/api/v1

# mobile/.env.local (desarrollo, en .gitignore)
EXPO_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
```

Expo expone automáticamente las variables `EXPO_PUBLIC_*` en `process.env`.

---

## Paquetes nuevos que necesita mobile (a instalar en Fase 4)

| Paquete | Reemplaza | Uso |
|---|---|---|
| `expo-secure-store` | `localStorage` | Tokens JWT (access + refresh) |
| `zustand` | — | Store de estado (mismo que web, mismo API) |
| `@tanstack/react-query` | — | Fetching y cache (mismo que web) |
| `axios` | — | HTTP client (mismo que web) |

---

## Orden de implementación en Fase 4

1. Crear el proyecto Expo en `mobile/` con expo-router y NativeWind.
2. Instalar `expo-secure-store`, `zustand`, `@tanstack/react-query`, `axios`.
3. Copiar los 8 archivos verbatim listados arriba.
4. Escribir `mobile/src/services/api.ts` (adaptado de web, cambios marcados con comentario `// mobile:`).
5. Escribir `mobile/src/stores/useAppStore.ts` (adaptado de web, mismo criterio).
6. Escribir `mobile/src/constants/navigation.tsx` para expo-router.
7. Implementar login y registro usando los archivos copiados/adaptados.

Los archivos de reescritura completa (`useVoiceRecorder`, `useChat`) se hacen en Fase 5.
