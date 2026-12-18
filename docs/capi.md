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

Si se cumplen varios a la vez, gana el de más arriba: primero lo que está pasando ahora y después el ánimo del día (orden aprobado el 2026-12-18 en `docs/phaseC-capi-analysis.md`, D1; el de la maqueta venía de sus botones de demo).

| # | Estado | Cuándo | Dónde | Burbuja al tocarlo |
|---|---|---|---|---|
| 1 | Feliz | 2,6 s después de registrar algo; salta | Esquina | «¡Anotado! Así vamos bien.» |
| 2 | Escuchando | Mientras se graba una nota de voz | Esquina | «Te escucho…» |
| 3 | Escaneando | Mientras se lee una etiqueta | Esquina | «Leyendo la etiqueta…» |
| 4 | Pensando | Mientras la IA responde o transcribe | Esquina y burbuja «Capi está pensando…» | «Déjame revisar eso…» / «Pasando tu voz a texto…» |
| 5 | Preocupado | Sin conexión o cuando algo falla | Esquina | «No hay conexión. Te espero para seguir.» |
| 6 | Saludando | Al iniciar sesión o abrir la app con la sesión guardada (2,6 s en la esquina) y en grande en la pantalla de entrada | Esquina / Entrar | «¡Hola! Qué bueno verte.» |
| 7 | Caminando | Al cambiar de pestaña y en pantallas de carga | Esquina / centro | «Vamos para allá.» |
| 8 | Durmiendo | 3 min sin tocar la pantalla, o de 22:00 a 6:00 tras 30 s sin tocar | Esquina | «Zzz… Tócame para despertarme.» (al tocarlo se despierta y saluda) |
| 9 | Gordito | 3 días seguidos pasado de la meta, contando desde ayer (los días sin registros cortan la cuenta) | Esquina | «Llevamos varios días pasados… ¿salimos a caminar?» |
| 10 | Lleno | Hoy ya pasó la meta | Esquina | «Uff… estoy lleno. Por hoy, no más comida, ¿sí?» |
| 11 | Quieto | Todo lo demás | Esquina / estado vacío | Mensaje según el día (kcal que quedan, invitación a registrar) |

## Momentos especiales

- **Comida registrada:** Capi aparece en el centro **comiendo** una manzana (1,8 s). Luego viene la celebración.
- **Ejercicio registrado:** Capi **corre de perfil** cruzando la pantalla (1,8 s). Luego viene la celebración.
- **Celebración grande** (primer registro del día, ejercicio, o quedar a 150 kcal o menos de la meta): fondo oscuro, confeti, Capi feliz saltando y el texto. Si fue la meta, Capi sale con el **trofeo** y el texto es «¡Meta del día cumplida!». Dura 3,8 s (2,6 s si fue ejercicio) o hasta que se toca.
- **Celebración pequeña** (cualquier otro registro): una píldora abajo con «+500 kcal» y lo que queda. Dura 2,8 s.
- **Sin datos:** Capi grande y quieto en el centro con la invitación. En el primer registro vuela a la esquina (0,95 s).
- **Pasarse de la meta** con un registro no lanza celebración: Capi come (1,8 s) y queda «lleno».
- **Trofeo:** solo al entrar en la franja de 150 kcal o menos, una vez al día.
- **Comida y ejercicio en el mismo mensaje:** gana el ejercicio (corre) y hay una sola celebración grande.
- **Registro de otro día** («ayer»): Capi feliz 2,6 s, sin celebración ni kcal.
- **Correcciones y borrados** desde el chat (Fase 8.4) no cuentan como registro: Capi solo mira `foods_logged` / `exercises_logged`, y las kcal salen de cuánto cambió el total de hoy.

## Ícono y pantalla de inicio (decisión 2026-12-18)

- **Ícono:** opción A, la cara de Capi sobre `#16181D` (`brand/icon.png`, 1024 × 1024).
- **Android adaptable:** `brand/android-icon-foreground.png` + `brand/android-icon-background.png`, con fondo `#16181D`, y `brand/android-icon-monochrome.png` para los íconos temáticos.
- **Pantalla de inicio:** opción 1, oscuro con saludo. `brand/splash-icon.png` (Capi en el primer cuadro del saludo + «FITNESSCHAT» con «CHAT» en volt) sobre `#16181D`. La imagen nativa es fija. Cuando la app carga, se muestra una pantalla idéntica donde Capi empieza a saludar.
- Todavía **no** están conectados en `app.json` (siguen los íconos de Expo). Eso se hace en la fase de Capi.

## Decidido en el análisis (2026-12-18)

Ver `docs/phaseC-capi-analysis.md`, sección 8 (D1–D12). Rachas y el interruptor para apagar a Capi quedan fuera de esta fase. La forma de dibujarlo (PNG o SVG) se elige en C.1 probando en los dos teléfonos.
