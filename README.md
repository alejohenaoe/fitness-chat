# FitnessChat

Aplicación de seguimiento nutricional y de ejercicio asistida por IA. El usuario escribe (o dicta) en lenguaje natural lo que comió o entrenó; el modelo extrae los datos, los guarda y los refleja en el marcador del día.

- **Web (PWA):** https://fitnesschat.vercel.app
- **API:** https://fitnesschat-api.vercel.app/api/v1/

## Stack

| Capa | Tecnología |
|---|---|
| Backend | Django 5.2 LTS · Django REST Framework 3.16 · SimpleJWT 5.5 · PostgreSQL |
| IA | Groq API (GPT OSS 120B / Qwen 3.8 27B / Whisper) |
| Web | React 18 · TypeScript · Vite 6 · Tailwind CSS · Zustand 5 · TanStack Query 5 · PWA (`vite-plugin-pwa`) |
| Mobile (en pruebas, sin publicar) | Expo SDK 58 · Expo Router · NativeWind · Reanimated · react-native-svg · expo-secure-store · jest-expo · EAS Build |
| Producción | Vercel (web + backend como función de Python) · Supabase (solo Postgres) |
| Local | Docker Compose (Postgres 16 + backend + web) |

## Funcionalidades

- **Chat con dos modos** — *Registrar* (extrae comidas y ejercicios y los guarda) o *Preguntar* (responde sin guardar nada). El modo lo elige el usuario en la interfaz.
- **Historial y correcciones** — la IA ve los últimos mensajes del día y los registros de hoy, así que entiende «2 más de esos» y puede corregir o borrar un registro desde el chat sin duplicarlo.
- **Registro de comidas** — nombre, cantidad (gramos + descripción libre), tipo de comida y macros, con fuente (`llm` en el chat, `label` en el escaneo; `usda` y `local` en registros viejos) y nivel de confianza.
- **Registro de ejercicio** — tipo de actividad, duración, intensidad y calorías quemadas (si el modelo no las estima, se calculan en el backend).
- **Fechas en lenguaje natural** — "ayer cené…" se guarda en el día correcto, según la zona horaria del perfil (por defecto `America/Bogota`).
- **Notas de voz** — transcripción con Whisper (`POST /chat/transcribe/`).
- **Escaneo de etiquetas nutricionales** — foto de la etiqueta analizada con un modelo de visión (`POST /chat/scan/`). Los valores de la etiqueta se guardan tal cual. La foto se reduce en el cliente para respetar el límite de ~4.5 MB por petición de Vercel.
- **Topes diarios por usuario** — 20 mensajes del chat y escaneos, y 10 notas de voz al día, pensados para la beta (máx. 10 usuarios) con la cuenta gratuita de Groq. Al llegar al tope, el chat responde sin llamar a la IA. Se cuentan en la tabla `AIUsage` (`apps/ai/limits.py`); los mensajes de más de 1000 caracteres también se responden sin IA.
- **Hoy** — marcador compacto del día (calorías y macros frente a los objetivos) y recibos de lo registrado.
- **Progreso** — vistas Hoy, Semana y Mes.
- **Diario** — lista de días y detalle por fecha.
- **Perfil** — datos antropométricos, actividad y objetivo; al guardar se recalculan el TDEE (Mifflin–St Jeor) y los objetivos de calorías y macros según el objetivo.
- **Capi (solo en la app móvil)** — la mascota, un capibara en pixel art que vive en el centro de la barra de pestañas y reacciona a lo que pasa: escucha, piensa, come, corre, celebra los registros y la meta del día, y se pone gordito tras varios días pasado de la meta. Diseño en `docs/capi.md`.
- **Autenticación** — JWT con refresh token, blacklist en logout y renovación automática en el cliente. Registro en 3 pasos y eliminación de cuenta con contraseña.
- **Límite de intentos** — 5 inicios de sesión fallidos por correo o 20 por IP en 15 minutos bloquean 15 minutos (429), en la API y en el panel de administración; máximo 5 cuentas nuevas por IP en 24 horas. Mientras está bloqueado no se revisa la contraseña. Se cuenta en la tabla `LoginAttempt` (`apps/users/throttle.py`), con la IP de `x-vercel-forwarded-for`; los intentos se borran pasado 1 día.

## Estructura del proyecto

```
fitness-chat/
├── .env.example                # plantilla de variables (el .env no se versiona)
├── docker-compose-dev.yml      # stack local
├── backend/                    # Django
│   ├── api/index.py            # punto de entrada para Vercel
│   ├── apps/
│   │   ├── ai/                 # AIService (Groq) y prompts en prompts/*.md
│   │   ├── chat/               # ChatSession, ChatMessage, flujo del chat, voz y escaneo
│   │   ├── nutrition/          # MealLog, FoodItem, usda_service
│   │   ├── exercise/           # ExerciseLog
│   │   └── users/              # UserProfile, autenticación, perfil y dashboard
│   ├── fitnesschat/            # settings, settings_test, urls (api/v1)
│   ├── fixtures/food_database.json
│   └── tests/
├── frontend/                   # web React (PWA)
│   └── src/{pages,components,hooks,services,stores,utils,constants,types}
├── mobile/                     # app Expo (iOS y Android)
│   ├── app/                    # rutas de Expo Router: (auth) y (tabs)
│   ├── src/                    # código no-ruta; parte copiado de frontend/src
│   ├── assets/capi/            # dibujos de Capi (v1/), corredor, ícono y pantalla de inicio (brand/)
│   ├── scripts/                # generadores de los cuadros de Capi y de la imagen de inicio de Android
│   ├── __tests__/              # pruebas de jest-expo (funciones puras)
│   └── eas.json                # perfil `preview` de EAS Build (APK de prueba)
└── docs/                       # planes y documentos de las fases (web y mobile)
```

La app mobile reutiliza código de la web **copiándolo**, no a través de un monorepo. Ver `docs/phase3-mobile-code-map.md`.

## Variables de entorno

Las variables están en un único `.env` en la raíz. `python-decouple` lo encuentra subiendo desde `backend/`.

```bash
cp .env.example .env
```

| Variable | Descripción |
|---|---|
| `SECRET_KEY` | Clave secreta de Django (`openssl rand -base64 48`) |
| `DEBUG` | `True` en desarrollo |
| `ALLOWED_HOSTS` / `CSRF_TRUSTED_ORIGINS` / `CORS_ALLOWED_ORIGINS` | Listas separadas por comas |
| `DATABASE_URL` | Si existe (Supabase), se usa en lugar de las variables `POSTGRES_*` |
| `POSTGRES_DB / POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_HOST / POSTGRES_PORT` | Postgres local o Docker |
| `JWT_ACCESS_TOKEN_LIFETIME_MINUTES` / `JWT_REFRESH_TOKEN_LIFETIME_DAYS` | Duración de los tokens |
| `GROQ_API_KEY` | API key de [Groq](https://console.groq.com) |
| `USDA_API_KEY` | Opcional (sin uso desde 2026-12-28) |
| `AI_DAILY_CHAT_LIMIT` / `AI_DAILY_VOICE_LIMIT` | Topes diarios por usuario (por defecto 20 y 10; `0` quita el tope) |
| `AI_LIMIT_EXEMPT_USER_IDS` | Ids de usuario sin tope, separados por comas (p. ej. la cuenta de desarrollo) |
| `CHAT_MESSAGE_MAX_CHARS` | Largo máximo de un mensaje del chat (por defecto 1000) |
| `LOGIN_FAILURE_LIMIT_EMAIL` / `LOGIN_FAILURE_LIMIT_IP` / `LOGIN_FAILURE_WINDOW_MINUTES` | Límite de inicios de sesión fallidos (por defecto 5 por correo y 20 por IP en 15 minutos; `0` lo apaga) |
| `REGISTER_LIMIT_IP` | Cuentas nuevas por IP en 24 horas (por defecto 5; `0` lo apaga) |
| `VITE_API_BASE_URL` | URL de la API para la web (por defecto `http://localhost:8000/api/v1`) |
| `EXPO_PUBLIC_API_BASE_URL` | URL de la API para la app mobile |

## Desarrollo local

### Con Docker

```bash
docker compose -f docker-compose-dev.yml up --build
```

| Servicio | URL |
|---|---|
| Web | http://localhost:5173 |
| API | http://localhost:8000/api/v1/ |
| Admin Django | http://localhost:8000/admin/ |

### Manual

**Backend**

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py loaddata fixtures/food_database.json
python manage.py runserver
```

Las pruebas usan SQLite en memoria, así que no necesitan Postgres:

```bash
python manage.py test --settings=fitnesschat.settings_test
```

**Web**

```bash
cd frontend
ln -s ../.env .env        # o copiarlo
npm install
npm run dev               # npm run build para compilar y revisar tipos
```

**Mobile**

```bash
cd mobile
npm install
npx expo start            # Expo Go o compilación de desarrollo
npx tsc --noEmit          # tipos
npx expo lint
npm test                  # jest-expo
```

Para agregar dependencias usa `npx expo install <paquete>`. Ver `mobile/CLAUDE.md`.

El ícono y la pantalla de inicio no se ven en Expo Go. Para probarlos hay que compilar en la nube: `npx eas-cli@latest build --profile preview --platform android` genera un APK que apunta a la API de producción. No hace falta Android Studio.

## Despliegue

Hay dos proyectos en Vercel:

| Proyecto Vercel | Carpeta | Notas |
|---|---|---|
| `fitnesschat` | `frontend/` | `vercel.json` redirige `/api`, `/admin` y `/static` al backend |
| `fitnesschat-api` | `backend/` | Django como función de Python (`api/index.py`, máx. 60 s); WhiteNoise sirve los estáticos del admin |

La base de datos es Postgres en Supabase, conectado mediante `DATABASE_URL` (pooler). Las variables de producción se configuran en cada proyecto de Vercel.

## API — Endpoints

Base: `/api/v1/`. Todos requieren `Authorization: Bearer <access_token>` salvo los marcados como públicos.

### Autenticación `auth/`
| Método | Ruta | Descripción | Auth |
|---|---|---|---|
| POST | `register/` | Crear cuenta | Público |
| POST | `login/` | Obtener tokens JWT | Público |
| POST | `token/refresh/` | Renovar access token | Público |
| POST | `logout/` | Invalidar refresh token | ✓ |
| GET | `me/` | Datos del usuario autenticado | ✓ |
| DELETE | `delete-account/` | Eliminar cuenta y datos (pide contraseña) | ✓ |

### Perfil `profile/`
| Método | Ruta | Descripción |
|---|---|---|
| GET / PUT | `` | Ver o actualizar perfil; recalcula TDEE y objetivos |
| GET | `stats/` | Racha de días y promedio calórico de 7 días |

### Dashboard `dashboard/`
| Método | Ruta | Descripción |
|---|---|---|
| GET | `today/` | Totales del día frente a los objetivos |
| GET | `history/` | Historial; `?days=N` o `?start_date=&end_date=` |

### Chat `chat/`
| Método | Ruta | Descripción |
|---|---|---|
| POST | `message/` | Body `{ message, mode: "register" \| "ask" }`; IA + guardado; devuelve `daily_update` |
| POST | `transcribe/` | Nota de voz → texto (Whisper) |
| POST | `scan/` | Foto de etiqueta nutricional → datos |
| GET | `sessions/` | Sesiones del usuario |
| GET | `sessions/today/` | Sesión de hoy |
| GET | `sessions/<date>/` | Sesión de una fecha |
| GET | `sessions/<id>/messages/` | Mensajes de una sesión |

### Nutrición `nutrition/`
| Método | Ruta | Descripción |
|---|---|---|
| GET | `today/` | Comidas del día con totales |
| GET | `date/<YYYY-MM-DD>/` | Comidas de una fecha |
| GET | `weekly/` | Resumen semanal |
| GET | `progress/` | Progreso calórico |
| DELETE | `meal/<id>/` | Eliminar comida; devuelve totales actualizados |

### Ejercicio `exercise/`
| Método | Ruta | Descripción |
|---|---|---|
| GET | `today/` | Ejercicios del día |
| GET | `date/<YYYY-MM-DD>/` | Ejercicios de una fecha |
| GET | `summary/` | Totales de los últimos 7 días |
| DELETE | `log/<id>/` | Eliminar registro; devuelve totales actualizados |

## Modelos de datos principales

- **`UserProfile`** — OneToOne con `User`. Edad, sexo, peso, estatura, objetivo, nivel de actividad, zona horaria y objetivos calculados (`daily_calorie_target`, `protein_target_g`, `carbs_target_g`, `fat_target_g`).
- **`ChatSession` / `ChatMessage`** — una sesión por usuario y día. Cada mensaje guarda `role`, `message_type` (`food_log`, `exercise_log`, `both`, `analysis`, `summary`, `text`) y el JSON extraído en `extracted_data`.
- **`MealLog`** — comida con macros, `occurred_at`, `nutrition_source`, `nutrition_confidence` y `usda_fdc_id` opcional.
- **`ExerciseLog`** — ejercicio con tipo (10 categorías), duración, intensidad, calorías quemadas y `occurred_at`.

## Estado de la app móvil

Fases 0 a 7 y Fase C (Capi) listas. La app tiene chat con voz y escaneo, Hoy, Progreso, Diario y Perfil, y se probó en iPhone y Android. De la Fase 8 (mejoras de la IA en el servidor), los pasos 8.1 a 8.4 ya están en producción. Falta la Fase 9: publicar en App Store y Google Play. Detalle en `docs/PLAN_MOBILE_APP.md`.

## Deuda técnica y pendientes conocidos

Anotados para más adelante; no se están trabajando ahora.

- **Capacidad de Groq para publicar.** La cuenta gratuita aguanta unos 200 mensajes de IA al día en total (100 llamadas y 200K tokens diarios por modelo, 8K tokens por minuto). Alcanza para la beta de 10 usuarios; para publicar en las tiendas haría falta el plan de pago (Fase 9).
- **Texto de los bloqueos en la web.** Al bloquear el inicio de sesión o el registro (429), la web muestra «No se pudo entrar / crear la cuenta. Intenta de nuevo en un momento.» en vez del mensaje del servidor (cuánto esperar). La app móvil sí lo muestra. Arreglo en `LoginForm.tsx` y `RegisterFlow.tsx`.
- **El registro dice si un correo ya existe.** «Ya existe una cuenta con este correo.» permite saber si alguien tiene cuenta (el inicio de sesión ya no lo revela). La alternativa es confirmar por correo; decidir en la Fase 9.
- **Contraseñas cortas.** El servidor no pide un largo mínimo (la web pide 8 y la app 6). Subirlo a 8 en el servidor y en la app, con el próximo APK.
- **Texto del límite de voz en las apps.** Al llegar al tope de notas de voz (429), las apps dicen «Intenta en unos minutos», aunque el tope es diario. Arreglo en el cliente (web y móvil).
- **Zona horaria fija en Bogotá.** El chat calcula «hoy» con la zona del perfil, pero los totales del día (chat, comidas, ejercicio y dashboard) usan `America/Bogota` fija, en 5 sitios. Hoy no se nota: ningún cliente envía la zona y el API no deja cambiarla, así que todos los usuarios quedan en Bogotá. Para alguien en otro país, el día cambia a la hora de Bogotá. Arreglo: una sola función para el rango del día según el perfil, y que la app envíe la zona del teléfono.
- **Precisión nutricional del chat.** Lo que se registra en el chat usa la estimación de la IA (valores por 100 g × gramos). USDA no se consulta en ningún lado. Usarlo en el chat haría más lenta cada respuesta, necesitaría otra vez el nombre en inglés (quitado en la Fase 8.2) y encuentra mal los platos locales. Por medir antes de decidir.
- **Limpieza de tokens vencidos.** Desde SimpleJWT 5.5 se guarda también cada token de refresco nuevo, así que la tabla `token_blacklist_outstandingtoken` crece con el uso (178 filas el 2026-12-28, 142 vencidas). Pequeño por ahora; arreglo: correr `python manage.py flushexpiredtokens` de vez en cuando.
- **Lint de la app móvil.** `npx expo lint` marca 8 errores de la Fase 5 (notas de voz) en `ChatInput.tsx` y `useVoiceRecorder.ts`.
- **Versiones de parche.** `expo-doctor` pide alinear `expo`, `expo-router` y `react-native-worklets` (`npx expo install --fix`).
- **USDA sin uso.** `apps/nutrition/usda_service.py` y la tabla local `FoodItem` (90 alimentos) siguen en el código, pero desde el 2026-12-28 el escaneo tampoco los usa: en los 10 escaneos reales USDA no rellenó nada y en uno cambió un 0 de la etiqueta. Si se vuelve a usar, mandar la clave en la cabecera `X-Api-Key`, no en la URL (queda en los logs de Vercel). `USDA_API_KEY` sigue configurada en Vercel, sin uso.
- `apps/ai/classifier.py` y el comando `retrain_classifier` siguen en el código, pero ya no se usan en el chat. Como `numpy` y `scikit-learn` se quitaron de `requirements.txt`, ese comando no funciona.
- El campo `streak_days` de `UserProfile` no se actualiza automáticamente.
