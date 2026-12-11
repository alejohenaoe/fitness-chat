# Fase 0 — Contrato de la API

> Generado: 2026-12-11. Extraído directamente de views.py y serializers.py.
> Este documento es la referencia de "no romper nada" para todas las fases siguientes.
> Todos los endpoints requieren `Authorization: Bearer <access_token>` salvo los marcados como público.

---

## Autenticación — `/api/auth/`

### `POST /api/auth/register/` — público
**Body:** `{name, email, password, age?, gender?, weight_kg?, height_cm?, goal?, activity_level?}`

**200:**
```json
{
  "user": { "id": 1, "username": "user@email.com", "first_name": "Ana", "email": "user@email.com",
    "profile": { "user": 1, "age": 28, "gender": "female", "weight_kg": 60.0, "height_cm": 165.0,
      "goal": "weight_loss", "activity_level": "moderate", "timezone": "America/Bogota",
      "daily_calorie_target": 1680, "protein_target_g": 120, "carbs_target_g": 194, "fat_target_g": 47,
      "streak_days": 0 }
  },
  "access": "<jwt>",
  "refresh": "<jwt>"
}
```
**400:** `{"email": ["Ya existe una cuenta con este correo."]}` u otro error de validación.

---

### `POST /api/auth/login/` — público
**Body:** `{email, password}`

**200:** misma forma que `/register/`.
**401:** `{"error": "Credenciales invalidas"}`

---

### `POST /api/auth/token/refresh/`
**Body:** `{refresh: "<jwt>"}`

**200:** `{"access": "<jwt>", "refresh": "<jwt>"}` (el refresh rota).
**401:** token inválido o expirado.

---

### `POST /api/auth/logout/`
**Body:** `{refresh: "<jwt>"}`

**200:** `{"detail": "Logout OK"}` (el token queda en blacklist).

---

### `GET /api/auth/me/`
**200:** misma forma que `user` en `/register/` (incluye perfil con metas).

---

### `DELETE /api/auth/delete-account/`
**Body:** `{password: "<contraseña>"}`

**200:** `{"detail": "Cuenta eliminada"}`
**400:** `{"error": "Contraseña incorrecta"}`

---

## Perfil — `/api/profile/`

### `GET /api/profile/`
**200:** `UserProfile` completo (mismo objeto anidado en `/me/`).

### `PUT /api/profile/`
**Body:** cualquier subconjunto de campos del perfil (partial=True). Las metas se recalculan automáticamente.

**200:** `UserProfile` actualizado.

---

### `GET /api/profile/stats/`
**200:**
```json
{ "streak_days": 5, "weekly_avg_calories": 1823.4 }
```

---

## Chat — `/api/chat/`

### `GET /api/chat/sessions/`
**200:** lista de `ChatSession` sin mensajes.
```json
[{ "id": 1, "user": 1, "date": "2026-12-11", "created_at": "...", "messages": [] }]
```

### `GET /api/chat/sessions/today/`
**200:** `ChatSession` de hoy (la crea si no existe), incluye mensajes.

### `GET /api/chat/sessions/<YYYY-MM-DD>/`
**200:** `ChatSession` de esa fecha con mensajes.
**404:** si no existe sesión para esa fecha.

### `GET /api/chat/sessions/<id>/messages/`
**200:** lista de `ChatMessage`.
```json
[{
  "id": 42, "session": 1, "role": "user", "content": "Desayuné un bowl de avena con frutas",
  "message_type": "food_log", "extracted_data": {...}, "nlp_processed": true,
  "created_at": "2026-12-11T08:30:00Z"
}]
```
**404:** si la sesión no pertenece al usuario.

---

### `POST /api/chat/message/`
**Body:** `{message: "texto del usuario", mode: "register" | "ask"}`

**200:**
```json
{
  "user_message": { /* ChatMessage */ },
  "assistant_message": { /* ChatMessage */ },
  "daily_update": {
    "calories_consumed": 450, "calories_burned": 0, "net_calories": 450,
    "calorie_target": 1680, "progress_pct": 27,
    "protein_g": 18.0, "carbs_g": 72.0, "fat_g": 8.0,
    "meals_logged": [{"name": "...", "meal_type": "...", "calories": 450}],
    "exercises_logged": []
  },
  "foods_logged": [
    { "name": "Bowl de avena con frutas", "quantity_grams": 350, "quantity_description": "1 tazón",
      "meal_type": "breakfast", "calories_estimated": 450, "protein_g": 18, "carbs_g": 72, "fat_g": 8,
      "confidence": "medium", "event_date": null }
  ],
  "exercises_logged": []
}
```
**400:** `{"error": "El mensaje no puede estar vacio"}` o `{"error": "mode es requerido: register o ask"}`

> **Nota:** si el modelo de IA llega al rate-limit, la respuesta es 200 con `assistant_message.content` explicando el límite.

---

### `POST /api/chat/scan/`
**Body:** `multipart/form-data` con campo `image` (archivo) y opcionalmente `session_id`.

**200:** misma forma que `/chat/message/` pero sin `exercises_logged` (siempre vacío).
**400:** `{"error": "Se requiere una imagen"}`

---

### `POST /api/chat/transcribe/`
**Body:** `multipart/form-data` con campo `audio`.

Formatos aceptados: `audio/webm`, `audio/mp4`, `audio/x-m4a`, `audio/mpeg`, `audio/ogg`, `audio/wav`, `audio/aac`.
Límite: 4 MB.

**200:** `{"text": "Texto transcrito"}`
**400:** `{"error": "Se requiere un audio"}`
**413:** `{"error": "El audio es demasiado largo"}`
**415:** `{"error": "Formato de audio no soportado"}`
**422:** `{"error": "No se escuchó nada"}` (silencio o alucinación de Whisper)
**429:** `{"error": "Límite de transcripciones alcanzado"}`
**502:** `{"error": "No se pudo transcribir el audio"}`

> **Alerta mobile:** `.m4a` está mapeado a `audio/x-m4a` y `audio/mp4`. Android graba por defecto en `.3gp` / `audio/3gpp` — **formato NO soportado**.

---

## Dashboard — `/api/dashboard/`

### `GET /api/dashboard/today/`
**200:**
```json
{
  "calories_consumed": 1200, "calories_burned": 300, "net_calories": 900,
  "calorie_target": 1680, "progress_pct": 54,
  "protein_g": 80.0, "carbs_g": 130.0, "fat_g": 35.0,
  "meals": [{ "id": 1, "name": "Bowl de avena con frutas", "meal_type": "breakfast", "calories": 450 }],
  "exercises": [{ "id": 1, "name": "Carrera", "duration_minutes": 30, "calories_burned": 300 }]
}
```

---

### `GET /api/dashboard/history/`
**Query params:** `days=30` (default) o `start_date=YYYY-MM-DD&end_date=YYYY-MM-DD`.

**200:**
```json
{
  "days": [{
    "date": "2026-12-11", "calories_consumed": 1200, "calories_burned": 300,
    "net_calories": 900, "calorie_target": 1680, "progress_pct": 54,
    "protein_g": 80.0, "carbs_g": 130.0, "fat_g": 35.0,
    "meals_count": 3, "exercises_count": 1,
    "meal_types": ["breakfast", "lunch"], "exercise_names": ["Carrera"]
  }],
  "calorie_target": 1680,
  "period_summary": { "avg_calories": 1050, "registered_days": 18, "total_days": 30, "streak_days": 5 },
  "previous_avg_calories": 980
}
```
**400:** `{"error": "Formato de fecha inválido. Use YYYY-MM-DD."}` o `{"error": "start_date debe ser anterior a end_date."}`

---

## Nutrición — `/api/nutrition/`

### `GET /api/nutrition/today/`
### `GET /api/nutrition/date/<YYYY-MM-DD>/`
**200:** `{"logs": [MealLog]}`

`MealLog`:
```json
{
  "id": 1, "user": 1, "session": 1, "source_message": 42,
  "name": "Bowl de avena con frutas", "quantity_grams": 350.0,
  "quantity_description": "1 tazón", "meal_type": "breakfast",
  "calories": 450.0, "protein_g": 18.0, "carbs_g": 72.0, "fat_g": 8.0,
  "occurred_at": "2026-12-11T08:30:00Z",
  "nutrition_source": "llm", "nutrition_confidence": "medium",
  "usda_fdc_id": null, "created_at": "2026-12-11T08:30:01Z"
}
```

**400:** `{"error": "Formato de fecha inválido. Use YYYY-MM-DD."}` (solo `/date/`)

---

### `GET /api/nutrition/weekly/`
**200:** `{"total_calories": 8400.0, "items": [MealLog, ...]}`

---

### `DELETE /api/nutrition/meal/<id>/`
**200:**
```json
{
  "message": "Registro eliminado",
  "daily_update": {
    "calories_consumed": 750, "calories_burned": 300,
    "protein_g": 62.0, "carbs_g": 90.0, "fat_g": 27.0,
    "net_calories": 450, "calorie_target": 1680, "progress_pct": 27
  }
}
```
**404:** `{"error": "Registro no encontrado"}`

---

### `GET /api/nutrition/progress/`
**200:** `{"consumed": 1200.0, "target": 1680, "progress_pct": 71}`

---

## Ejercicio — `/api/exercise/`

### `GET /api/exercise/today/`
### `GET /api/exercise/date/<YYYY-MM-DD>/`
**200:** `{"logs": [ExerciseLog]}`

`ExerciseLog`:
```json
{
  "id": 1, "user": 1, "session": 1, "source_message": 43,
  "name": "Carrera en el parque", "exercise_type": "cardio",
  "duration_minutes": 30, "intensity": "moderate",
  "calories_burned": 240.0, "estimated": true,
  "notes": "", "occurred_at": "2026-12-11T07:00:00Z",
  "created_at": "2026-12-11T07:00:01Z"
}
```

---

### `DELETE /api/exercise/log/<id>/`
**200:** misma forma que `DELETE /api/nutrition/meal/<id>/`
**404:** `{"error": "Registro no encontrado"}`

---

### `GET /api/exercise/summary/`
**200:** `{"total_burned": 1200.0, "logs": [ExerciseLog, ...]}`

---

## Opciones de los campos de elección

**`goal`:** `weight_loss` | `muscle_gain` | `body_recomposition` | `maintenance` | `athletic_performance`

**`activity_level`:** `sedentary` | `light` | `moderate` | `active` | `very_active`

**`gender`:** `male` | `female` | `other`

**`meal_type`:** `breakfast` | `morning_snack` | `lunch` | `afternoon_snack` | `dinner` | `late_snack` | `beverage` | `other`

**`exercise_type`:** `cardio` | `strength` | `hiit` | `yoga` | `sports` | `walking` | `cycling` | `swimming` | `flexibility` | `other`

**`message_type`:** `food_log` | `exercise_log` | `both` | `analysis` | `text` | `summary`

**`nutrition_source`:** `usda` | `local` | `llm`

**`nutrition_confidence`:** `high` | `medium` | `low`
