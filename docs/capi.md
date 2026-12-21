# Capi — la mascota de FitnessChat

> Aprobado en las maquetas de Claude (tablero «FitnessChat móvil — maquetas», página Mascota) el 2026-12-18.
> Archivos listos en `mobile/assets/capi/` (cuadros PNG, `manifest.json`, ícono y pantalla de inicio).

Capi es un capibara en pixel art con una banda volt en la cabeza. Acompaña al usuario y reacciona a lo que pasa en la app. Siempre aparece **de frente**. Solo sale **de perfil cuando corre**, con la hoja original de Alejo (`runner/`).

## Reglas del dibujo

- Cuadrícula nativa de 37 × 40 píxeles. Los PNG están a 8× (296 × 320) con fondo transparente.
- Se escala **solo en múltiplos enteros y sin suavizado**. Excepción: el corredor (`runner/`, 272 × 268) es la hoja original, con bordes suavizados y fuera de esta cuadrícula; se muestra a su proporción. En la app, el tamaño se ajusta a los píxeles reales de cada pantalla: PNG hasta ~99 pt y SVG por encima (decidido en C.1, ver `docs/phaseC-capi-analysis.md`, sección 9). Si cambian los PNG, correr `node scripts/capi-pixels.mjs` en `mobile/`.
- Cada estado es un ciclo de cuadros. Cada cuadro dura `duration_ms / número de cuadros` (ver `manifest.json`).
- Paleta tomada del sprite original: café `#DAA473 / #C08254 / #A16842 / #7E4D2C`, contorno `#24140B`, banda `#E8FA7E / #C4E237`, cachetes `#F4AE96`.

## Estados y cuándo salen

«Barra» es el hueco de Capi en el centro de la barra de pestañas, entre Progreso y Diario (decidido el 2026-12-18 en C.2: se veía poco en la esquina de arriba). Al tocarlo, la burbuja sale centrada encima de la barra durante 3,2 s.

Si se cumplen varios a la vez, gana el de más arriba: primero lo que está pasando ahora y después el ánimo del día (orden aprobado el 2026-12-18 en `docs/phaseC-capi-analysis.md`, D1; el de la maqueta venía de sus botones de demo).

| # | Estado | Cuándo | Dónde | Burbuja al tocarlo |
|---|---|---|---|---|
| 1 | Feliz | 2,6 s después de registrar algo; salta | Barra | «¡Anotado! Así vamos bien.» |
| 2 | Escuchando | Mientras se graba una nota de voz | Barra | «Te escucho…» |
| 3 | Escaneando | Mientras se lee una etiqueta | Barra | «Leyendo la etiqueta…» |
| 4 | Pensando | Mientras la IA responde o transcribe | Barra y burbuja «Capi está pensando…» | «Déjame revisar eso…» / «Pasando tu voz a texto…» |
| 5 | Preocupado | Sin conexión o cuando algo falla | Barra | «No hay conexión. Te espero para seguir.» |
| 6 | Saludando | Al iniciar sesión o abrir la app con la sesión guardada (2,6 s en la barra) y en grande en la pantalla de entrada | Barra / Entrar | «¡Hola! Qué bueno verte.» |
| 7 | Caminando | Al cambiar de pestaña y en pantallas de carga | Barra / centro | «Vamos para allá.» |
| 8 | Durmiendo | 3 min sin tocar la pantalla, o de 22:00 a 6:00 tras 30 s sin tocar | Barra | «Zzz… Tócame para despertarme.» (al tocarlo se despierta y saluda) |
| 9 | Lleno | Hoy ya pasó la meta | Barra | «Uff… estoy lleno. Por hoy, no más comida, ¿sí?» |
| 10 | Quieto | Todo lo demás | Barra / estado vacío | Mensaje según el día (kcal que quedan, invitación a registrar) |

## Capi gordito (cambio del 2026-12-18)

- Gordito **no es un estado**: es la forma del cuerpo. Si el usuario lleva varios días seguidos pasado de la meta, se elige el estado por la tabla de arriba, como siempre, y se usa su versión de `gordito/<estado>/`.
- Cómo se ve: cuerpo y cabeza más anchos, párpados caídos. Cada cuadro dura lo mismo que en el Capi normal (2026-12-19: 1,6 veces más lento se veía mal en el teléfono). Suda al caminar, al saludar, en feliz y con el trofeo. En feliz sube los brazos solo a media altura y apenas salta (3 de 40 px). Con el trofeo no salta. Come **pizza** en vez de manzana. Al correr usa `runner-gordito/`: tus cuadros con la panza más redonda y dos gotas de sudor, pasos 1,6 veces más lentos, un pequeño rebote y cruza la pantalla en 2,9 s en vez de 1,8 s.
- Burbuja de quieto cuando está gordito: «Llevamos varios días pasados… ¿salimos a caminar?». Los demás estados dicen lo mismo que el normal.
- Gordito feliz y gordito meta llevan los brillos verdes, como el normal (V3). Gordito corriendo (V4): en la app, `<CapiRunner gordo>` rebota 4 px de 268 cada medio ciclo y `CAPI_RUNNER.gordo.crossMs` (2,9 s) es lo que tarda en cruzar.
- En la app: `capiMood()` devuelve `{ state, gordo }` y `<Capi gordo>` / `<CapiRunner gordo>` eligen el cuerpo.

## Escuchando (cambio del 2026-12-18)

- Tres ondas tipo wifi que salen de la oreja izquierda, una por una, y dos notas musicales azules.
- El cuadro es más ancho (50 × 40 en vez de 37 × 40): las ondas quedan a la izquierda. Hay que correr la imagen `offsetX` (104 px a 8×) a la izquierda para que Capi quede en el mismo lugar.
- Los archivos están en `escucha-ondas/` y `gordito/escucha/`. Desde el 2026-12-18 `manifest.json` es la versión 2 (antes `manifest-v2.json`). `scripts/capi-pixels.mjs` acepta cuadros más anchos, lee la sección `gordito` y genera `frames.ts` y `pixels.ts`. En la app, la caja de Capi sigue siendo de 37 × 40 y las ondas sobresalen a la izquierda sin recortarse.

## Momentos especiales

- **Comida registrada:** Capi aparece en el centro **comiendo** una manzana (1,8 s). Luego viene la celebración.
- **Ejercicio registrado:** Capi **corre de perfil** cruzando la pantalla (1,8 s). Luego viene la celebración.
- **Celebración grande** (primer registro del día, ejercicio, o quedar a 150 kcal o menos de la meta): fondo oscuro, confeti, Capi feliz saltando y el texto. Si fue la meta, Capi sale con el **trofeo** y el texto es «¡Meta del día cumplida!». Dura 3,8 s (2,6 s si fue ejercicio) o hasta que se toca.
- **Celebración pequeña** (cualquier otro registro): una píldora abajo con «+500 kcal» y lo que queda. Dura 2,8 s.
- **Sin datos:** Capi grande y quieto en el centro con la invitación. En el primer registro baja a su hueco en la barra (0,95 s).
- **Pasarse de la meta** con un registro no lanza celebración: Capi come (1,8 s) y queda «lleno».
- **Trofeo:** solo al entrar en la franja de 150 kcal o menos, una vez al día.
- **Comida y ejercicio en el mismo mensaje:** gana el ejercicio (corre) y hay una sola celebración grande.
- **Registro de otro día** («ayer»): Capi feliz 2,6 s, sin celebración ni kcal.
- **Correcciones y borrados** desde el chat (Fase 8.4) no cuentan como registro: Capi solo mira `foods_logged` / `exercises_logged`, y las kcal salen de cuánto cambió el total de hoy.

## Ícono y pantalla de inicio (decisión 2026-12-18)

- **Ícono:** opción A, la cara de Capi sobre `#16181D` (`brand/icon.png`, 1024 × 1024).
- **Android adaptable:** `brand/android-icon-foreground.png` + `brand/android-icon-background.png`, con fondo `#16181D`, y `brand/android-icon-monochrome.png` para los íconos temáticos.
- **Pantalla de inicio:** opción 1, oscuro con saludo. `brand/splash-icon.png` (Capi en el primer cuadro del saludo + «FITNESSCHAT» con «CHAT» en volt) sobre `#16181D`. La imagen nativa es fija. Cuando la app carga, se muestra una pantalla idéntica donde Capi empieza a saludar.
- Conectados en `app.json` en C.5 (2026-12-19): `icon`, `android.adaptiveIcon` (primer plano, fondo y monocromo sobre `#16181D`) y el plugin `expo-splash-screen` (`splash-icon.png`, 240 pt de ancho, `#16181D`). La pantalla animada es `src/components/capi/AnimatedSplash.tsx`. No se ven en Expo Go: hay que compilar la app (`eas.json`, perfil `preview`, APK).

## Decidido en el análisis (2026-12-18)

Ver `docs/phaseC-capi-analysis.md`, sección 8 (D1–D12). Rachas y el interruptor para apagar a Capi quedan fuera de esta fase. La forma de dibujarlo (PNG o SVG) se elige en C.1 probando en los dos teléfonos.
