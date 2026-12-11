# Fase 0 — Lista de riesgos

> Generado: 2026-12-11.

---

## Riesgos identificados

### R1 — gunicorn con 1 worker (impacto: alto)
**Dónde:** `docker-compose-prod.yml` → `--workers 1`

Una llamada lenta a Groq (1–2 s normal, hasta 10 s en modelos de visión) bloquea
todas las demás peticiones. Con dos usuarios simultáneos, uno espera en cola.

**Cuándo afecta:** solo la infra Docker legacy. En Vercel + serverless el modelo es diferente
(cada request es una función independiente). Pero si algún día se vuelve a usar Docker, o si
se agrega un servidor propio, es un cuello de botella inmediato.

**Mitigación (Fase 2):** aumentar workers y threads si se usa gunicorn, o mantener el modelo
serverless de Vercel.

---

### R2 — Contraseña hardcodeada en docker-compose-prod.yml (impacto: medio)
**Dónde:** `docker-compose-prod.yml` → `POSTGRES_PASSWORD: FitnessChat`

La contraseña de la base de datos está en texto plano en un archivo comiteado.
Cualquiera con acceso al repo puede ver las credenciales del contenedor local.

**Contexto:** en producción se usa Supabase con `DATABASE_URL` como variable de entorno,
así que esta credencial no llega a producción. El riesgo es de desarrollo y de imagen Docker.

**Mitigación:** usar `.env.prod` para la contraseña (ya existe el archivo, solo moverla).
Fase 2 puede incluir esto.

---

### R3 — README menciona Llama 3.3 (impacto: bajo — solo documentación)
**Dónde:** `README.md`

El modelo real es `openai/gpt-oss-120b` (con fallbacks a `qwen/qwen3.8-27b` y `openai/gpt-oss-20b`).
El README está desactualizado. No afecta el funcionamiento, pero confunde al leer el código.

**Mitigación:** actualizar el README. Puede hacerse en cualquier fase.

---

### R4 — nginx sin HTTPS (impacto: crítico para mobile) [BLOQUEANTE para Fase 4]
**Dónde:** `nginx/nginx.conf` → solo `listen 80`

iOS bloquea peticiones HTTP planas a dominios que no sean localhost (ATS — App Transport Security).
Una app Expo/React Native en iOS no puede llamar a un backend HTTP en producción.

**Contexto:** en producción se usa Vercel, que sí sirve HTTPS. Este riesgo solo afecta si se usa
el stack Docker para testing de la app mobile. Para desarrollo local con localhost (HTTP) no hay problema.

**Mitigación (Fase 2):** confirmar que el backend de producción siempre se expone vía HTTPS (Vercel lo hace).
Documentar que el stack Docker no se debe usar como backend para la app mobile en producción.

---

### R5 — Sin historial de conversación en el contexto de la IA (impacto: alto — funcionalidad)
**Dónde:** `apps/ai/service.py` → `process_user_message` construye el prompt solo con el mensaje actual.

El modelo no recibe la historia del chat. Mensajes como "añade 2 más de eso" o "¿qué cené ayer?"
no se pueden resolver porque el modelo no sabe qué se dijo antes.

**Mitigación (Fase 8):** agregar historial de conversación al contexto del modelo.

---

### R6 — Android no puede grabar audio en formatos soportados por `/chat/transcribe/` (impacto: alto) [BLOQUEANTE para Fase 5]
**Dónde:** `apps/chat/views.py` → `AUDIO_EXTENSIONS`

Los formatos aceptados son: `webm`, `m4a`, `mp3`, `ogg`, `wav`, `aac`.
Android graba por defecto en `.3gp` (`audio/3gpp`) — **no está en la lista**.

**Mitigación (Fase 2 o 5):** agregar `audio/3gpp` a la lista de formatos, o hacer que la app mobile
siempre grabe en un formato soportado (ej. `.m4a` con `expo-audio`).

---

### R7 — Sin versionado de API (impacto: medio — largo plazo)
**Dónde:** `fitnesschat/urls.py` → todos los endpoints están bajo `/api/` sin versión.

Cuando la app mobile se publique en tiendas, versiones antiguas quedarán instaladas en dispositivos.
Un cambio que rompa el contrato de la API romperá esas versiones sin posibilidad de forzar actualización inmediata.

**Mitigación (Fase 2):** decidir la estrategia: `/api/v1/` desde el inicio, o mantener compatibilidad hacia atrás.

---

### R8 — Límite de tamaño de body en Vercel: ~4.5 MB (impacto: medio)
**Dónde:** `apps/chat/views.py` → `MAX_AUDIO_BYTES = 4 MB`; frontend comprime imágenes a 1600px/85%.

El límite real de Vercel para funciones serverless es ~4.5 MB de request body.
El audio está limitado a 4 MB en el backend. Las imágenes se comprimen antes de subir en el frontend web.
La app mobile deberá hacer la misma compresión antes de subir (Fase 5).

**Mitigación:** ya existe en el frontend web. Replicar en la app mobile.

---

## Resumen de riesgos por fase

| Riesgo | Estado |
|---|---|
| R1 — gunicorn 1 worker | ✅ Resuelto en Fase 2 (2 workers + 4 threads) |
| R2 — contraseña hardcodeada | Pendiente |
| R3 — README desactualizado | Pendiente |
| R4 — nginx sin HTTPS | ✅ Resuelto: producción corre en Vercel (HTTPS automático) |
| R5 — sin historial de IA | Fase 8 |
| R6 — formato de audio en Android | ✅ Resuelto: la app mobile usará .m4a vía expo-audio (Fase 5) |
| R7 — sin versionado de API | ✅ Resuelto en Fase 2 (/api/v1/ disponible) |
| R8 — límite de tamaño de body | Fase 5 |
