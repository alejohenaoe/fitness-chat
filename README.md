# FitnessChat

Aplicación de seguimiento nutricional y de ejercicio asistida por IA. El usuario escribe (o dicta) en lenguaje natural lo que comió o entrenó; el modelo extrae los datos, los guarda y los refleja en el marcador del día.

- **Web (PWA):** https://fitnesschat.vercel.app
- **API:** https://fitnesschat-api.vercel.app/api/v1/

## Stack

| Capa | Tecnología |
|---|---|
| Backend | Django 5.1 · Django REST Framework 3.15 · SimpleJWT 5.3 · PostgreSQL |
| IA | Groq API (GPT OSS 120B / Qwen 3.8 27B / Whisper) |
| Web | React 18 · TypeScript · Vite 6 · Tailwind CSS · Zustand 5 · TanStack Query 5 · PWA (`vite-plugin-pwa`) |
| Mobile (en desarrollo) | Expo SDK 58 · Expo Router · NativeWind · expo-secure-store |
| Producción | Vercel (web + backend como función de Python) · Supabase (solo Postgres) |
| Local | Docker Compose (Postgres 16 + backend + web) |

## Funcionalidades

- **Chat con dos modos** — *Registrar* (extrae comidas y ejercicios y los guarda) o *Preguntar* (responde sin guardar nada). El modo lo elige el usuario en la interfaz.
- **Registro de comidas** — nombre, cantidad (gramos + descripción libre), tipo de comida y macros, con fuente (`usda` / `local` / `llm`) y nivel de confianza.
- **Registro de ejercicio** — tipo de actividad, duración, intensidad y calorías quemadas (si el modelo no las estima, se calculan en el backend).
- **Fechas en lenguaje natural** — "ayer cené…" se guarda en el día correcto, según la zona horaria del perfil (por defecto `America/Bogota`).
- **Notas de voz** — transcripción con Whisper (`POST /chat/transcribe/`).
- **Escaneo de etiquetas nutricionales** — foto de la etiqueta analizada con un modelo de visión (`POST /chat/scan/`). La foto se reduce en el cliente para respetar el límite de ~4.5 MB por petición de Vercel.
- **Hoy** — marcador compacto del día (calorías y macros frente a los objetivos) y recibos de lo registrado.
- **Progreso** — vistas Hoy, Semana y Mes.
- **Diario** — lista de días y detalle por fecha.
- **Perfil** — datos antropométricos, actividad y objetivo; al guardar se recalculan el TDEE (Mifflin–St Jeor) y los objetivos de calorías y macros según el objetivo.
- **Autenticación** — JWT con refresh token, blacklist en logout y renovación automática en el cliente. Registro en 3 pasos y eliminación de cuenta con contraseña.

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
├── mobile/                     # app Expo (en desarrollo)
│   ├── app/                    # rutas de Expo Router: (auth) y (tabs)
│   └── src/                    # código no-ruta; parte copiado de frontend/src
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
| `USDA_API_KEY` | Opcional |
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
npx expo start
```

Para agregar dependencias usa `npx expo install <paquete>`. Ver `mobile/CLAUDE.md`.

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

## Pendientes conocidos

- App mobile: fases 0–4 listas (cáscara con login, registro y navegación). Faltan las pantallas con datos, la voz y el escaneo (ver `docs/PLAN_MOBILE_APP.md`).
- `apps/ai/classifier.py` y el comando `retrain_classifier` siguen en el código, pero ya no se usan en el chat. Como `numpy` y `scikit-learn` se quitaron de `requirements.txt`, ese comando no funciona.
- El campo `streak_days` de `UserProfile` no se actualiza automáticamente.
