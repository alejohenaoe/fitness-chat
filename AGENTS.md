# Reglas para agentes (opencode, Claude Code, etc.)

## Git
- No hacer commit, push, ni ninguna operación de git a menos que el usuario lo solicite explícitamente.
- No crear ramas ni hacer merges sin autorización.

## Despliegue en producción (Vercel + Supabase)

> ⚠️ **Importante**: nunca desplegar automáticamente. Cada despliegue necesita la aprobación explícita del usuario, aunque ya haya aprobado otro antes en la misma sesión.

| Proyecto Vercel | Carpeta | URL |
|---|---|---|
| `fitnesschat-api` (Django) | `backend/` | https://fitnesschat-api.vercel.app |
| `fitnesschat` (web) | `frontend/` | https://fitnesschat.vercel.app |

> Las URLs no llevan guion. `fitness-chat.vercel.app` es de otra persona: nunca usarla.

### Pasos

1. **Revisar qué se va a publicar.** El código desplegado es el de la carpeta local, no el de GitHub. Confirmar que se está en la rama correcta (normalmente `main`, ya actualizada) y revisar `git status` por si hay cambios sin commit que se publicarían sin querer.
2. **Pedir aprobación.** Decir al usuario qué se va a publicar (servidor, web o ambos, y qué cambios) y esperar su "sí".
3. **Migraciones, solo si el cambio las trae.** Vercel no corre `migrate` al desplegar. Si hay migraciones nuevas en `backend/apps/*/migrations/`, avisar al usuario y acordar con él cómo aplicarlas a Supabase antes de desplegar el servidor (p. ej. `DATABASE_URL=<conexión de producción> python manage.py migrate`). Nunca aplicarlas sin su aprobación.
4. **Desplegar el servidor primero**, para que la web nueva no llame a endpoints que aún no existen:
   ```bash
   cd backend && npx vercel@latest --prod --yes
   ```
5. **Desplegar la web:**
   ```bash
   cd frontend && npx vercel@latest --prod --yes
   ```
   Solo hace falta desplegar la parte que cambió. Si solo cambió una carpeta, se despliega solo esa.
6. **Verificar:**
   ```bash
   curl -s -o /dev/null -w 'web %{http_code}\n' https://fitnesschat.vercel.app/
   curl -s -o /dev/null -w 'api %{http_code}\n' https://fitnesschat-api.vercel.app/api/v1/auth/me/   # 401 = API viva
   ```
   Esperado: `web 200` y `api 401`. Avisar al usuario del resultado.

### Notas

- Cada carpeta ya está vinculada a su proyecto (`.vercel/project.json`), por eso el comando se corre dentro de ella.
- El backend corre como función de Python (`backend/api/index.py`, `backend/vercel.json`, máx. 60 s). No hay `collectstatic`: WhiteNoise sirve los estáticos del admin.
- La web reenvía `/api`, `/admin` y `/static` al backend (`frontend/vercel.json`).
- La base de datos es Postgres en Supabase (solo la base, no Supabase Auth), conectado con `DATABASE_URL` a través del pooler.
- Las variables de producción se configuran en cada proyecto de Vercel, no en archivos del repo.
- Límite de ~4.5 MB por petición en Vercel: por eso la foto del escaneo se reduce en el cliente.
- No escribir la clave de Vercel (`--token=...`) en los comandos: queda guardada en los permisos y en el historial.

### AWS (antiguo)
El despliegue anterior en EC2 + CloudFront ya no se usa: el plan gratuito de AWS terminó el 2026-11-17. `docker-compose-prod.yml`, `nginx/` y `.env.prod.example` vienen de esa época. Los pasos antiguos están en el historial de git de este archivo.

## Modelos de IA (Groq)

### Modelos activos

| Modelo | Uso | ID en Groq |
|--------|-----|------------|
| GPT OSS 120B | Principal (texto) | `openai/gpt-oss-120b` |
| Qwen 3.8 27B | Fallback texto + **visión (escaneo etiquetas)** | `qwen/qwen3.8-27b` |
| GPT OSS 20B | Fallback texto | `openai/gpt-oss-20b` |
| Whisper Large v3 Turbo | **Notas de voz** (transcripción, `POST /api/chat/transcribe/`) | `whisper-large-v3-turbo` |

### Modelos deprecados — NO usar

| Modelo | Deprecado desde | Eliminación |
|--------|----------------|-------------|
| Llama 4 Scout 17B | July 2026 | July 17, 2026 |
| Llama 3.3 70B Versatile | July 2026 | August 16, 2026 |
| Llama 3.1 8B Instant | July 2026 | August 16, 2026 |
| Qwen3 32B | July 2026 | July 17, 2026 |
| Qwen 3.6 27B | September 14, 2026 | Ya eliminado (reemplazo: `qwen/qwen3.8-27b`) |

### Notas

- La clave de API es `GROQ_API_KEY`: en local va en `.env` y en producción en las variables del proyecto `fitnesschat-api` de Vercel.
- Los modelos se configuran en `backend/apps/ai/service.py`: `_FALLBACK_MODELS` para texto, `_VISION_MODEL` para visión (lo usa `process_image()`) y `TRANSCRIPTION_MODEL` para voz.
- Si Groq depreca un modelo activo, actualizar primero en `service.py` y después en esta tabla.
- El botón de cámara se deshabilita automáticamente mientras `isAiTyping` está activo.
