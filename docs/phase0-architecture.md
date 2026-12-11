# Fase 0 — Arquitectura e inventario

> Generado: 2026-12-11. Refleja el estado actual del código antes de cualquier cambio de la Fase 0.

---

## Mapa de arquitectura

```
┌─────────────────────────────────────────────────────────────┐
│                        PRODUCCIÓN                           │
│                                                             │
│  Vercel (frontend)          Vercel (backend serverless)     │
│  React SPA / PWA  ◄────►   Django 5.1 / DRF                │
│  (static hosting)           api/index.py como entry point  │
│         │                          │                        │
│         │                   Supabase (PostgreSQL)           │
│         │                          │                        │
│         └──────── Groq API ────────┘                        │
│                (LLM + Whisper)                              │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                     DESARROLLO LOCAL                        │
│                                                             │
│  nginx:80  ──►  frontend-builder (Vite build)              │
│            └──►  backend:8000 (gunicorn 1 worker)          │
│                      └──► db:5432 (PostgreSQL 16)          │
└─────────────────────────────────────────────────────────────┘
```

**Comunicación:** el frontend llama al backend exclusivamente vía REST (`/api/*`).
La autenticación usa JWT (access 60 min, refresh 365 días, rotación + blacklist).
El backend llama a Groq API para texto y visión. El backend llama a USDA API para enriquecer
la info nutricional en escaneos.

**No existe código Expo en ninguna parte del repositorio.**

---

## Inventario de módulos clave

### Backend (`/backend`)

| Archivo / módulo | Qué hace |
|---|---|
| `fitnesschat/settings.py` | Configuración central. JWT, CORS, DB (Supabase con DATABASE_URL o PostgreSQL local), timezone `America/Bogota`. |
| `fitnesschat/urls.py` | Router raíz: monta los 6 grupos de URLs bajo `/api/`. |
| `api/index.py` | Entry point para Vercel serverless (`from fitnesschat.wsgi import application`). |
| `apps/users/models.py` | `UserProfile`: perfil con metas de calorías y macros calculadas científicamente (Mifflin-St Jeor + factores por objetivo). |
| `apps/users/views.py` | Auth (register, login, logout, me, delete), perfil (GET/PUT), dashboard (today, history). |
| `apps/users/serializers.py` | `RegisterSerializer`, `UserSerializer` (incluye profile), `UserProfileSerializer`. |
| `apps/chat/models.py` | `ChatSession` (una por usuario por día) + `ChatMessage` (user/assistant, con `extracted_data` JSON). |
| `apps/chat/views.py` | Sessions, mensajes, `ChatMessageView` (procesa texto → IA → guarda comidas/ejercicios), `ChatTranscribeView`, `ChatScanView`. |
| `apps/nutrition/models.py` | `MealLog` (log de comida ligado a sesión y mensaje), `FoodItem` (base de datos local). |
| `apps/nutrition/views.py` | CRUD de logs de nutrición: hoy, por fecha, semanal, delete (devuelve `daily_update`), progreso. |
| `apps/exercise/models.py` | `ExerciseLog` (log de ejercicio con cálculo MET). |
| `apps/exercise/views.py` | Hoy, por fecha, delete (devuelve `daily_update`), resumen semanal. |
| `apps/ai/service.py` | `AIService`: construye prompt del sistema, llama a Groq (texto con fallback chain, visión con qwen), transcribe audio, parsea JSON. |
| `apps/ai/classifier.py` | Clasificador de intención (historial de entrenamiento). No es el camino crítico del chat actual. |
| `apps/ai/models.py` | `TrainingExample`: ejemplos confirmados por el usuario para reentrenar el clasificador. |
| `apps/nutrition/usda_service.py` | Enriquece comidas con datos USDA FDC después de un escaneo. |
| `apps/chat/date_utils.py` | `user_today()`, `resolve_event_date()`: resuelve fechas relativas ("ayer") respetando la zona horaria del usuario. |

#### Modelos de IA activos

| Rol | Modelo | Proveedor |
|---|---|---|
| Chat (texto) | `openai/gpt-oss-120b` | Groq |
| Fallback 1 | `qwen/qwen3.8-27b` | Groq |
| Fallback 2 | `openai/gpt-oss-20b` | Groq |
| Visión (escaneo) | `qwen/qwen3.8-27b` | Groq |
| Transcripción | `whisper-large-v3-turbo` | Groq |

> El README menciona "Llama 3.3" — es incorrecto. Los modelos reales son los de arriba.

#### Limitación de IA conocida
El sistema prompt solo recibe el mensaje actual + contexto del día (últimas 7 comidas, últimos 3 ejercicios).
**No hay historial de conversación.** Por eso el modelo no puede resolver "añade 2 más de eso".

---

### Frontend (`/frontend`)

| Archivo / módulo | Qué hace |
|---|---|
| `src/main.tsx` | Punto de entrada. Monta `App` con `QueryClientProvider`. |
| `src/App.tsx` | Router principal: rutas `/`, `/progress`, `/profile`, `/sessions`, `/sessions/:date`. Guard de auth. |
| `src/services/api.ts` | Cliente Axios con interceptor de refresh automático (cola de peticiones en vuelo). Tokens en `localStorage`. |
| `src/stores/useAppStore.ts` | Zustand: sesión de usuario, mensajes del chat de hoy, progreso diario, logs de hoy. |
| `src/types/index.ts` | Tipos TypeScript de todos los modelos del dominio. |
| `src/hooks/useChat.ts` | `sendMessage` y `sendScan`: llaman a la API, actualizan el store y el `QueryClient`. |
| `src/hooks/useVoiceRecorder.ts` | Grabación de voz con MediaRecorder, sube a `/chat/transcribe/`. |
| `src/hooks/useLogManager.ts` | Delete de comidas y ejercicios con actualización optimista del store. |
| `src/components/chat/ChatPage.tsx` | Pantalla principal: lista de mensajes + `ChatInput` + `DayScore`. |
| `src/components/chat/ChatInput.tsx` | Input de texto, botón de voz, botón de cámara/galería. |
| `src/components/chat/Receipt.tsx` | Tarjeta de comida o ejercicio en el chat con progreso visual. |
| `src/components/chat/DayScore.tsx` | Resumen del día (calorías, macros) que se actualiza en tiempo real. |
| `src/pages/DiaryPage.tsx` | Lista de días con actividad. |
| `src/pages/DayPage.tsx` | Detalle de un día: comidas y ejercicios con opción de borrar. |
| `src/pages/ProgressPage.tsx` | Gráficas con filtro semana / mes / rango. |
| `src/pages/ProfilePage.tsx` | Ver y editar perfil, metas, logout, eliminar cuenta. |
| `src/components/auth/RegisterFlow.tsx` | Registro multi-paso. |
| `src/components/auth/LoginForm.tsx` | Login. |
| `src/constants/navigation.tsx` | Ítems del menú de navegación. |

#### Dependencias browser-specific (relevantes para Fase 3)
| Uso | API del browser |
|---|---|
| Tokens | `localStorage` |
| Env vars | `import.meta.env` (Vite) |
| Grabación de voz | `MediaRecorder` (Web API) |
| Compresión de imagen | `createImageBitmap` + `canvas.toBlob` |

---

### Infraestructura

| Archivo | Qué hace |
|---|---|
| `docker-compose-prod.yml` | Stack completo: nginx + frontend-builder + backend + db. gunicorn con 1 worker. |
| `docker-compose-dev.yml` | Stack de desarrollo. |
| `nginx/nginx.conf` | Solo HTTP (puerto 80). Proxy `/api/` y `/admin/` al backend, sirve el SPA, sirve `/media/`. Límite de body: 10 MB. |
| `backend/vercel.json` | Rutas de Vercel: todo a `api/index.py`. |
| `frontend/vercel.json` | Config de Vercel para el SPA. |
| `backend/.vercel/project.json` | Proyecto Vercel del backend (`ygn28aaFjf3OdNmMJDkTq2Zo`). |
| `frontend/.vercel/project.json` | Proyecto Vercel del frontend (`8UqzCw8bExkxuM9lXkBWE21X`). |

---

## Tests existentes

Solo existe `backend/apps/users/tests.py` con 6 tests de `recalculate_targets()` (cálculo de metas).
No hay tests de endpoints, de integración, ni de la capa de IA.
