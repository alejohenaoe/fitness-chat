# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

FitnessChat: AI-assisted nutrition/exercise tracker. Users log meals and workouts in natural language (Spanish); an LLM extracts structured data, which is persisted and shown as daily progress. Three clients/services live in this repo:

- `backend/` — Django 5.2 (LTS) + DRF + SimpleJWT, PostgreSQL. Deployed as a Vercel Python serverless function (`backend/api/index.py`, `backend/vercel.json`) against Supabase Postgres.
- `frontend/` — React 18 + TS + Vite + Tailwind + Zustand + TanStack Query, installable PWA (`vite-plugin-pwa`). Deployed on Vercel; `frontend/vercel.json` proxies `/api`, `/admin`, `/static` to the backend project.
- `mobile/` — Expo (SDK 58) + Expo Router + NativeWind app, in progress (see `docs/PLAN_MOBILE_APP.md`). Has its own `mobile/CLAUDE.md` / `mobile/AGENTS.md` with Expo-specific rules — follow them when working there.

## Commands

### Backend (`cd backend`)
```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py loaddata fixtures/food_database.json
python manage.py runserver

# Tests use an in-memory SQLite DB (no Postgres needed)
python manage.py test --settings=fitnesschat.settings_test
python manage.py test tests.test_chat --settings=fitnesschat.settings_test             # one module
python manage.py test tests.test_chat.SomeTestCase.test_x --settings=fitnesschat.settings_test  # one test
```
Tests live in `backend/tests/`; `tests/helpers.py` has `make_user()` (creates User + UserProfile with recalculated targets) and `authed_client()` (APIClient with a Bearer token).

### Frontend (`cd frontend`)
```bash
npm install
npm run dev        # Vite on :5173
npm run build      # tsc -b && vite build — this is the type check
```
No linter or test runner is configured for the web frontend.

### Mobile (`cd mobile`)
```bash
npx expo start
npx expo install <pkg>   # always instead of npm install
npx tsc --noEmit
npx expo lint
npm test                 # jest-expo; tests in mobile/__tests__/*-test.ts (pure utils only)
```

### Docker (local full stack)
`docker compose -f docker-compose-dev.yml up --build` — Postgres 16 + backend (runs migrate + loaddata on start) + frontend.

## Configuration

- One `.env` at the repo root; `python-decouple` finds it by walking up from `backend/`. The frontend needs it copied/symlinked into `frontend/`.
- DB: if `DATABASE_URL` is set (Supabase/Vercel), it's used with SSL and `conn_max_age=0`; otherwise the `POSTGRES_*` vars.
- Other keys: `GROQ_API_KEY`, `USDA_API_KEY`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, JWT lifetimes (`JWT_ACCESS_TOKEN_LIFETIME_MINUTES`, `JWT_REFRESH_TOKEN_LIFETIME_DAYS`).
- Client base URL: `VITE_API_BASE_URL` (web), `EXPO_PUBLIC_API_BASE_URL` (mobile); both default to `http://localhost:8000/api/v1`.
- Production URLs: `https://fitnesschat.vercel.app` (web) and `https://fitnesschat-api.vercel.app` (API). Neither has a hyphen. `fitness-chat.vercel.app` belongs to an unrelated third party and must never be referenced.

## Architecture

### API
All endpoints are under `/api/v1/` (`fitnesschat/urls.py` → `fitnesschat/api_v1_urls.py`). Apps in `backend/apps/`:
- `users` — auth (register/login/refresh/logout with blacklist/me/delete-account), `UserProfile` (OneToOne with `User`, Mifflin–St Jeor TDEE, `recalculate_targets()` sets calorie/macro targets from goal), and dashboard endpoints. Auth, profile and dashboard each have their own `urls_*.py`.
- `chat` — `ChatSession` (one per user per day) and `ChatMessage`; holds the main AI pipeline.
- `nutrition` — `MealLog`, `FoodItem`, `usda_service.py`.
- `exercise` — `ExerciseLog`.
- `ai` — `AIService` (Groq client), prompt templates in `apps/ai/prompts/*.md`, plus a leftover TF-IDF `IntentClassifier` that is no longer used by the chat. Its `numpy`/`scikit-learn` dependencies were removed from `requirements.txt`, so the `retrain_classifier` command is broken.

### Chat pipeline (`apps/chat/views.py`, `ChatMessageView`)
1. Client sends `message` plus a required `mode`: `"register"` (log food/exercise) or `"ask"` (question). The UI chooses the mode; there is no automatic intent detection.
2. The user's message is saved in today's session (today computed in the profile's `timezone`, default `America/Bogota`).
3. `AIService.process_user_message()` gets the message, profile and today's totals, and tries `_FALLBACK_MODELS` in order until one works.
4. In `register` mode, `extracted_foods` / `extracted_exercises` become `MealLog` / `ExerciseLog` rows. Each item's `event_date` (e.g. "ayer") goes through `chat/date_utils.resolve_event_date`, so a log can land in another day's session. Missing exercise calories are computed locally (`calculate_calories_burned`).
5. The response returns both messages plus `daily_update` totals, which the clients use to refresh the UI.

Other AI endpoints: `POST chat/transcribe/` (Whisper voice notes) and `POST chat/scan/` (nutrition-label scan using the vision model in `process_image()`).

### Groq models
Configured in `backend/apps/ai/service.py`: `_FALLBACK_MODELS` (text: `openai/gpt-oss-120b` → `qwen/qwen3.8-27b` → `openai/gpt-oss-20b`), `_VISION_MODEL` (vision, used by `process_image()`: `qwen/qwen3.8-27b`), `TRANSCRIPTION_MODEL` (`whisper-large-v3-turbo`). Groq deprecates models often; the active/deprecated list is kept in `AGENTS.md`. When changing a model, update `service.py` first, then that table.

### Web ↔ mobile shared code
There is no monorepo. Pure-TS files are **copied** from `frontend/src` to `mobile/src` (types, `utils/*`, `constants/meals.ts`). `services/api.ts` and `stores/useAppStore.ts` are adapted copies (`localStorage` → `expo-secure-store`, env var name). If you change one of these in `frontend/`, update the mobile copy too. The full mapping is in `docs/phase3-mobile-code-map.md`.

In `mobile/`, Expo Router routes live in `mobile/app/` (`(auth)` and `(tabs)` groups), not `src/app/` as the generic `mobile/CLAUDE.md` says; non-route code is in `mobile/src/` (`@/*` alias).

### Auth on the client
`services/api.ts` (Axios) attaches the Bearer token and, on 401, refreshes via `/auth/token/refresh/` and retries; tokens are stored in `localStorage` (web) / SecureStore (mobile).

## Working rules (from AGENTS.md and project history)

- No git commits, pushes, branches or merges unless the user asks. Work happens on feature branches merged through PRs.
- Never deploy without first saying what will be published and getting explicit approval each time. Follow the numbered deploy steps (Vercel + Supabase) in `AGENTS.md`, imported below. The old AWS EC2/CloudFront setup (`docker-compose-prod.yml`, `nginx/`, `.env.prod*`) is no longer used.

@AGENTS.md
- UI text and commit messages are in Spanish.
- `docs/` is gitignored on purpose. Only the docs already tracked in git (`git ls-files docs`) get committed, by staging them by name; every other doc (e.g. `docs/phase8-ai-plan.md`) stays local only. Never force-add (`git add -f`) a new file under `docs/`.
