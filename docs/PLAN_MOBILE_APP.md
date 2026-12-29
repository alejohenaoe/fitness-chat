# FitnessChat Mobile — Phased Implementation Plan

> Status: **Fases 0 a 8 y C completadas** (Fase 8 cerrada el 2026-12-26, sin el paso opcional 8.7; Capi el 2026-12-21; Capi V2 bloqueada el 2026-12-28, falta su PR). Siguiente: cerrar la Fase E (revisión final pendiente; las Fases D y L quedaron listas el 2026-12-28); luego la Fase 9 (publicación)
> Target: React Native (Expo) app for iOS and Android with the same functionality as the web app.
> Rule: no phase starts coding until its analysis gate is approved. No git operations without explicit approval (see `AGENTS.md`).

---

## The rule every phase follows

Each phase opens with an **analysis gate** and closes with a **verification gate**. No code changes happen between them until approval.

### Analysis gate (before any change)

1. **Re-read the code this phase will touch**, plus everything the previous phase changed (git diff since the last `phase-N-done` tag). Each phase can change how the next one should be understood.
2. **Find who depends on it.** For each file in scope: who calls it? (web app, mobile app, Django admin, deploy scripts, AI pipeline).
3. **Write a scope list:** what's in, what's out, and which files are allowed to change.
4. **List the side-effect risks** and how each one will be caught (a test, a manual check, a diff of API responses).
5. **Adjust the later phases** if the code shows something the plan didn't expect.
6. **Approval.** Then implementation starts.

### Verification gate (before moving on)

- The regression tests pass.
- The web app still works (build plus a quick smoke test).
- A short phase report: what changed, what was checked, any surprises.
- Commit and tag `phase-N-done`, only with explicit approval.

---

## Phase 0: Baseline and safety net

*Goal: know exactly what exists, and be able to detect if we break it.*

- **Full read of the code** (backend, frontend, AI, infra). Also confirm whether there is existing Expo code anywhere else. Produces a written document with:
  - Architecture map: how backend, frontend, AI and infra connect to each other.
  - Inventory of key files: what each important module/component does.
  - Confirmation of whether Expo code already exists in the repo.
- **Write down the API contract.** For every endpoint: the request, the response shape and the error codes, taken from the serializers and views. This becomes the "do not break" reference for both apps.
- **Regression tests for the critical endpoints:**
  - login and token refresh
  - `chat/message` in both `register` and `ask` modes (with the AI mocked)
  - `chat/transcribe` and `chat/scan`
  - dashboard and the nutrition/exercise deletes

  The only existing test file is `users/tests.py`, so these tests are the safety net for everything after this phase.
- **Risk list:** the 1-worker gunicorn server, the hardcoded DB password in `docker-compose-prod.yml`, the outdated model mentioned in the README (Llama 3.3), the disabled account deletion.
- **Output:** an architecture and inventory doc, a contract doc, a test suite and a risk list.

## Phase 1: Interactive mockups (before any real app code)

*Goal: see and click the whole app before committing to building it.*

- **Analysis:** go through every web component and hook (`ChatPage`, `ChatInput`, `Receipt`, `DayScore`, `DiaryPage`, `DayPage`, `ProgressPage`, `ProfilePage`, `RegisterFlow`, `useChat`, `useVoiceRecorder`, `useLogManager`…) plus `docs/VISUAL_DESIGN.md`. That gives a list of every screen, state and interaction the mobile app has to match.
- **Build clickable mockups as design artifacts**, shown in iPhone and Android frames:
  - **Auth:** login, the multi-step registration, validation errors.
  - **Chat:**
    - switching between register and ask modes, sending a message, the typing indicator, receipt cards, the day score updating
    - voice note: recording, transcribed text appearing in the input
    - label scan: camera or gallery, then the result
    - rate-limit and error messages
  - **Navigation:** tabs, the drawer/hamburger menu, Android back button behavior.
  - **Diary / Day:** the list of entries, deleting an entry with a confirmation, totals updating.
  - **Progress:** charts with week, month and custom-range filters.
  - **Profile:** viewing and editing, goals, logout, the account deletion flow.
  - **States:** empty, loading, offline, session expired.
- **Iterate until approved.** The mockups also check scope: if they show something the backend doesn't support (for example, editing an entry instead of only deleting it), it gets added to Phase 2 now, not discovered halfway through the build.
- **Output:** approved mockups plus a **parity checklist** (every behavior the real app must reproduce).

## Phase 2: Backend preparation for mobile

*Goal: the API is ready for phones without changing anything the web app depends on.*

- **Analysis:** `settings.py`, the docker-compose files, plus anything the mockups asked for.
- **Changes:**
  - gunicorn workers and threads, so one slow AI call doesn't block everyone (R1)
  - adding `audio/3gpp` to the accepted audio formats so Android recordings work (R6)
  - checking upload size limits (audio and images) — Vercel cap is ~4.5 MB (R8)
  - an API versioning decision (old app versions stay installed on phones) (R7)
  - any new endpoints the mockups need (Phase 1 checklist found none).
- **Already resolved — no work needed:**
  - HTTPS: production runs on Vercel, which serves HTTPS automatically. The Docker stack is not used as a backend for the mobile app in production (R4).
  - Account deletion: `UserDeleteView` is active and working (confirmed in Phase 0). Apple's requirement is already met.
- **Main side-effect risk:** the web app. The Phase 0 tests and the web smoke test must still pass.

## Phase 3: Shared code

*Goal: types, utilities and API logic live in one place for both apps.*

- **Analysis:** go through `types/`, `utils/`, `constants/`, `services/api.ts` and `stores/` to find what is browser-specific (`localStorage`, `window`, `import.meta.env`).
- **Decision needed:** either a small monorepo package (`packages/shared`) used by both web and mobile, or copying the code into the mobile app.
  - The shared package means no duplicated logic, but it touches the web app.
  - Copying is safer, but the two copies will drift apart.
- If shared: token storage becomes pluggable (`localStorage` on web, `expo-secure-store` on mobile).
- **Risk:** the web build breaks. Verified with a web build, the tests and a manual login/chat check.

## Phase 4: Mobile foundation

*Goal: an empty but real app running on both phones.*

- **Analysis:** re-check the outcome of Phase 3 and the approved mockups' navigation structure.
- **Setup:**
  - an Expo project in `mobile/`
  - expo-router (tabs, stack and drawer, as in the mockups)
  - NativeWind with the design tokens
  - environment config (dev vs prod API)
  - secure token storage
  - the login and registration flow with token auto-refresh
  - a development build on iPhone and Android.
- **Exit:** you can register, log in, close the app and reopen it still logged in.

## Phase 5: Chat (the core feature)

*Built in three steps, with an analysis gate before each one, because each touches a different native feature:*

1. **Text chat:** both modes, receipts, the day score and the daily update.
2. **Voice notes:** `expo-audio`, the microphone permission and `.m4a` upload to `/chat/transcribe/`.
3. **Label scan:** camera and gallery (`expo-image-picker`), resizing the image on the phone (`expo-image-manipulator`), upload to `/chat/scan/`.

- **Exit:** each item on the parity checklist is checked against the mockups on both platforms.

## Phase 6: The other screens

- Diary, Day, Progress (with a native charts library such as `react-native-gifted-charts` or `victory-native`) and Profile, including account deletion.
- Analysis gate: confirm which endpoints and data shapes each screen uses, against the Phase 0 contract.

## Phase 7: Platform polish and QA

- The keyboard covering the chat input, safe areas, the Android back button.
- Offline and slow-network behavior, accessibility, dark mode if the mockups include it.
- **A full pass on the parity checklist:** web vs. mobile vs. mockups, on both devices.

## Phase 8: AI upgrade (backend only)

*Goal: a smarter AI without either app noticing the change.*

> **Detailed plan: `docs/phase8-ai-plan.md`** (approved 2026-12-17). It replaces the original step list, and the steps, findings and decisions are kept there.

- **Analysis:** go through `apps/ai/` (`service.py`, `classifier.py`, prompts) and `apps/chat/views.py`. Hard rule: **the response shape stays the same**, and the Phase 0 contract tests enforce it.
- **Steps, each with its own gate** (new order after the token analysis; details in the plan above):
  1. 8.1 Measure token usage.
  2. 8.2 Optimize the current call: prompt order for caching, unused fields, one prompt per mode, compact context.
  3. 8.3 Conversation history (today the AI only receives the current message, so it can't resolve "add 2 more of those").
  4. 8.4 Corrections by update ("no, eran 200 g" corrects the existing log).
     - 8.4b Invalid nutrition values (added 2026-12-21): no more foods saved as 0 or shown as NaN; user-stated macros recorded as given.
  5. 8.5 Reliable structured output. Decided 2026-12-22: no strict/JSON mode (a real check showed +38% tokens and errors on fallback models; the only real failures were 7 replies cut by the token limit). Instead, the user never sees the raw AI reply: cut or unreadable replies get a clear message.
  6. 8.6 Observability. Decided 2026-12-26: own database, no LangSmith. Each AI message keeps the AI's raw reply and the server's warnings (Vercel's free plan keeps logs 1 hour); never sent to the apps; viewable in the Django admin.
  7. 8.7 *Optional:* multi-step tools (past days, USDA lookup). No MCP. Not done (decided 2026-12-26): 0 questions about other days in 286 user messages, and a tool call doubles the AI calls. Revisit with real usage, which 8.6 now records. Phase 8 closed.
- The AI and the Groq key stay on the backend only; the mobile app never calls the LLM directly.
- This phase can run in parallel with Phases 4–7 once Phase 2 is done, because it doesn't touch the apps.

## Phase C: Capi, the mascot (added 2026-12-18)

*Goal: Capi, the pixel-art capybara designed in the mockups, lives in the real app and reacts to what the user does.*

> **Spec: `docs/capi.md`.** Assets in `mobile/assets/capi/`: `v2/` (Capi V2, locked 2026-12-28), `v1/manifest.json` (still read for the runner, peek, bubbles and priority), `runner/`, `runner-gordito/` and `brand/` (icon and splash).
> **Analysis: `docs/phaseC-capi-analysis.md`** (approved 2026-12-18, all recommendations): findings, files in scope, risks and the decisions to approve.

- **Analysis:** go through `mobile/` (the chat screen, the totals and goal logic, the voice and scan flows, the offline handling) and decide how to animate the frames, where each state's data comes from, and what the backend is missing (for example "several days over the goal" or streaks).
- **Steps, each with its own gate:**
  1. C.1 A `<Capi state="…" />` component that plays a state's frames, crisp and without smoothing.
  2. C.2 The companion with the priority rules and the speech bubble (moved to the center of the tab bar, between Progreso and Diario).
  3. C.3 The special moments: eating, running, the big and small celebrations, the trophy, the empty state and the fly-up.
  4. C.4 "Capi está pensando…", the sign-in screen (waving) and the loading screens.
  5. C.5 The icon (option A) and the splash screen (option 1) in `app.json`, with the animated screen after loading. Checked on Android with an EAS preview APK; the iPhone check waits for Phase 9.
  6. V1 (2026-12-21) Migration to Capi V1: "en la meta" replaces "lleno", wide scenes (eating, noting it down, the trophy in two parts), the nudge above the text field with its switch in Perfil, and cleanup of the old assets (analysis section 15).
  7. V2 (2026-12-28) Migration to Capi V2 (plan in `docs/capi-v2-plan.md`): per-frame timing, the V2b art (a livelier quieto with random blinks and actions, a softer gordito), the new gordito rule (5 of the last 7 days over by more than 10 %, food eaten only), no blank flash when changing animations, and cleanup of the V1 frames. Checked on the phone.
- It does not change the API. If streaks or "days over" need the backend, that becomes its own small step with contract tests.
- It can go before or after Phase 8; it must be done before Phase 9 because the icon and splash ship with the release.

## Phase E: No emojis (added 2026-12-26)

*Goal: the app shows no emojis, because they give away that it was built with AI. What the AI writes is the most visible part: today the prompts ask for them.*

> **Analysis: `docs/phaseE-emojis-analysis.md`** (approved 2026-12-26; old replies stay as they are). Findings, scope, risks and the decisions to approve.

- **Analysis:** the register and ask prompts ask for 1–2 emojis; 98 of 283 AI replies have one (24 % since Phase 8). Server texts and both apps have none (only ✓ ✕ ↑ as text icons, out of scope).
- **Steps, each with its own gate:** prompt rule, and a server safety net that strips emojis and records a warning in the admin. Old replies stay as they are (decided 2026-12-26).
- **Verification:** a real check with the 3 models before deploying, then a few days of watching new replies in the admin.
- Backend only: no API change, no migration, no new app build.

## Phase D: Django 5.2 LTS (added 2026-12-27)

*Goal: the server runs a Django version that still gets security fixes. Django 5.1 got its last release (5.1.15) on 2025-12-02, and we run 5.1.4. Django 5.2 is LTS, with fixes until April 2028.*

> **Plan: `docs/django-5.2-plan.md`** (in review). Dependency table, steps, risks.

- **Scope:** Django 5.1.4 → 5.2.20 and only the dependencies that need it (DRF 3.16.1, simplejwt 5.5.1, cors-headers 4.9.0, whitenoise 6.12.0, django-extensions 4.1 or removed). groq, Pillow and the rest stay.
- **Steps, each with its own gate:** D.1 detailed analysis (release notes, new migrations from Django or simplejwt), D.2 upgrade locally (tests, deprecation warnings as errors), D.3 real check on local Postgres (register, login, chat, scan, admin), D.4 deploy and check from the phone.
- No data change: rolling back means republishing the previous Vercel deployment. Backend only.

## Phase L: Login attempt limit (added 2026-12-27)

*Goal: nobody can guess passwords or create accounts in a row (new accounts would get around the daily AI caps).*

> **Plan: `docs/login-throttle-plan.md`** (decisions approved 2026-12-27: own table, not django-axes).

- **Decisions:** 5 failed logins per email in 15 minutes, 20 per IP; 429 with "Demasiados intentos. Espera 15 minutos e intenta de nuevo."; same limit on the Django admin; at most 5 new accounts per IP per day; attempts older than a day are deleted.
- **Steps, each with its own gate:** L.1 table and client IP (first check in production which IP the server sees from the app and from the web, since the web reaches the API through a Vercel rewrite), L.2 login, L.3 admin, L.4 registration, L.5 migration, deploy and real check.
- **Separate, later:** an 8-character password minimum on the server and in the mobile app (today 6), with the next APK.
- Goes after Phase D, so its migration is created on Django 5.2.

## Phase 9: Release

- EAS builds (the icon and splash screen are set up in Phase C, step C.5).
- Privacy policy (the app handles health data), store listings.
- Apple Developer account (USD 99/year) and Google Play account (USD 25 one-time).
- TestFlight and Google Play internal testing with real users, then submission.

## Optional later

- Push notifications (meal reminders): `expo-notifications` + a backend table for device tokens.
- Streaming responses (text appearing word by word): streaming endpoint in Django + `react-native-sse` in the app.

---

## Order

```
0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → C → E → D → L → 9
             └──────── 8 (in parallel, any time after 2)
```

The mockups come right after the baseline on purpose: they are the cheapest place to find out what's missing.

## Progress tracker

| Phase | Analysis approved | Implemented | Verified | PR |
|---|---|---|---|---|
| 0. Baseline and safety net | ✅ 2026-12-11 | ✅ 2026-12-11 | ✅ 2026-12-11 | #16 |
| 1. Interactive mockups | ✅ 2026-12-11 | ✅ 2026-12-11 | ✅ 2026-12-11 | (maquetas en Claude, sin PR) |
| 2. Backend preparation | ✅ 2026-12-11 | ✅ 2026-12-11 | ✅ 2026-12-11 | #17 |
| 3. Shared code | ✅ 2026-12-11 | ✅ 2026-12-11 | ✅ 2026-12-11 | #18 |
| 4. Mobile foundation | ✅ 2026-12-11 | ✅ 2026-12-11 | ✅ 2026-12-11 | #19 |
| 5. Chat | ✅ (antes del 2026-12-13) | ✅ 2026-12-14 | ✅ 2026-12-14 | #21 (texto), #22 (voz), #23 (escaneo) |
| 6. Other screens | ✅ (antes del 2026-12-14) | ✅ 2026-12-14 | ✅ 2026-12-14 | #24 |
| 7. Polish and QA | ✅ 2026-12-14 | ✅ 2026-12-15 | ✅ 2026-12-15 | #25 (apariencia), #26 (estados), #27 (nativo y QA) |
| 8. AI upgrade | ✅ 2026-12-17 (plan en `docs/phase8-ai-plan.md`) | ✅ 2026-12-26 (8.1–8.6; 8.7 no se hizo) | ✅ 2026-12-26 (cada paso con prueba real o en producción) | #29 (8.1–8.4), #31 (8.4b), #33 (8.5), #34 (8.6) |
| C. Capi (mascot) | ✅ 2026-12-18 (`docs/phaseC-capi-analysis.md`) | ✅ 2026-12-21 | ✅ 2026-12-21 (Expo Go en iPhone y Android; APK en Android; ícono y pantalla de inicio en iPhone, en la Fase 9) | #30 |
| C. Capi V2 | ✅ 2026-12-26 (`docs/capi-v2-plan.md`) | ✅ 2026-12-28 | ✅ 2026-12-28 (en el teléfono) | (falta el PR) |
| E. No emojis | ✅ 2026-12-26 (`docs/phaseE-emojis-analysis.md`) | ☐ | ☐ | |
| D. Django 5.2 LTS | ✅ 2026-12-28 (`docs/django-5.2-plan.md`) | ✅ 2026-12-28 | ✅ 2026-12-28 (pruebas, Postgres local y producción desde el celular) | #41 |
| L. Login attempt limit | ✅ 2026-12-27 (decisiones; plan por pasos en `docs/login-throttle-plan.md`) | ✅ 2026-12-28 (L.1–L.4) | ✅ 2026-12-28 (pruebas, Postgres local y producción desde el celular y la web) | #44 |
| 9. Release | ☐ | ☐ | ☐ | |

> Las etiquetas `phase-N-done` que pide la regla de cada fase nunca se crearon (`git tag` está vacío al 2026-12-15); cada fase queda registrada por su PR. Fechas en hora de Colombia, según la fecha de merge de cada PR.
>
> Pendientes de la Fase 7 (ver `docs/phase1-parity-checklist.md`): textos de los permisos (se revisan en la primera compilación real) y, en Android, la píldora de la pestaña activa que a veces se ve rectangular.
