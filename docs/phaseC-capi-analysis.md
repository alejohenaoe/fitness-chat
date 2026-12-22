# Fase C — Capi, la mascota: análisis

> Estado: **aprobado** (2026-12-18), con todas las recomendaciones de la sección 8. Rama `feat/phaseC-capi`.
> Diseño: `docs/capi.md`. Dibujos: `mobile/assets/capi/`. Maquetas: tablero «FitnessChat móvil — maquetas» (páginas «Maquetas de la app» y «Mascota»).
> Rama de partida: `main` en `57d5935` (Fase 8.1–8.4 ya fusionada, PR #29).

Sigue la regla del plan (`docs/PLAN_MOBILE_APP.md`): (1) releer el código, (2) quién depende de él, (3) alcance, (4) riesgos y cómo se detectan, (5) ajustes a fases siguientes, (6) aprobación.

---

## 1. Qué se leyó

- **App móvil:** `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/hoy.tsx`, `app/(auth)/login.tsx`, `src/hooks/useChat.ts`, `src/hooks/useVoiceRecorder.ts`, `src/components/chat/ChatInput.tsx`, `DayScore.tsx`, `TypingIndicator.tsx`, `src/components/AppStatus.tsx`, `OfflineBanner.tsx`, `Toaster.tsx`, `src/services/network.ts`, `src/stores/useAppStore.ts`, `src/theme/colors.ts`, `app.json`, `package.json`.
- **Servidor:** `apps/chat/views.py` (`ChatMessageView`, `ChatScanView`, la respuesta con `daily_update`, `foods_logged`, `exercises_logged`), `apps/chat/corrections.py` (8.4), `apps/users/views.py` (`HistoryView`).
- **Dibujos:** `manifest.json` y los 57 PNG; tamaños comprobados.
- **Maquetas:** el HTML de la pantalla del teléfono (`Main.dc.html`): tamaños, posiciones y la lógica que decide el estado de Capi.

## 2. Hallazgos que cambian el plan

### H1. Las correcciones de 8.4 se ven como comida nueva
`ChatMessageView` agrega las tarjetas corregidas a `assistant_message.extracted_data.extracted_foods` (`views.py`, «Los corregidos se agregan aquí»). `useChat.applyResponse` usa justo eso para vibrar. Si Capi usara el mismo dato, «no, eran 200 g» haría comer y celebrar a Capi.
**Regla:** Capi se fija en `foods_logged` y `exercises_logged` de la respuesta, que solo traen lo **nuevo**. `useChat` hoy no los lee. (De paso, la vibración también suena al corregir. Es un detalle que ya existía; se puede arreglar en C.3 con el mismo cambio. Ver decisión D9.)

### H2. Registrar algo de «ayer» no cambia el día de hoy
`foods_logged` incluye las comidas con `event_date` pasada, pero `daily_update` son los totales de **hoy**. Celebrar «+500 kcal» por la cena de ayer sería falso.
**Regla:** la celebración y la píldora se calculan con la diferencia de los totales de hoy antes y después (lo mismo que ya hace el aviso «+500» de `DayScore`). Si no cambió nada hoy, no hay kcal que mostrar (decisión D5).

### H3. El orden de prioridad de `capi.md` viene de los botones de demo de la maqueta
En la maqueta, «gordito» y «durmiendo» solo salen con los botones de demo de Perfil, por eso van primero. En la app real, con ese orden, alguien que lleva 3 días pasado vería a Capi gordito **todo el tiempo**: no escucharía cuando graba, no pensaría cuando la IA responde y no se alegraría al registrar.
**Propuesta:** primero lo que está pasando ahora y después el ánimo del día (decisión D1):

| # | Estado | Tipo |
|---|---|---|
| 1 | Feliz (2,6 s tras registrar) | Momento |
| 2 | Escuchando | Actividad |
| 3 | Escaneando | Actividad |
| 4 | Pensando (IA o transcripción) | Actividad |
| 5 | Preocupado (sin conexión o error) | Aviso |
| 6 | Saludando (2,6 s al entrar o al despertar) | Momento |
| 7 | Caminando (al cambiar de pestaña) | Momento |
| 8 | Durmiendo | Ánimo |
| 9 | Gordito | Ánimo |
| 10 | Lleno | Ánimo |
| 11 | Quieto | Por defecto |

Durmiendo queda debajo de las actividades, así que nunca duerme mientras se usa la app.

### H4. El corredor no es pixel art limpio
Los 46 cuadros de frente son de 296 × 320 (cuadrícula de 37 × 40 a 8×). Los 6 de `runner/` son de **272 × 268**. No siguen esa cuadrícula y tienen los bordes suavizados (es la hoja original de Alejo). Por eso no pueden verse «nítidos sin suavizado» como los demás. Se muestran a su propia proporción, y la regla de nitidez de la lista de paridad no aplica al corredor. No bloquea; queda anotado.

### H5. La maqueta dibuja a Capi con cuadritos (SVG), no con PNG
Las maquetas dibujan cada cuadro como un SVG de 37 × 40 rectángulos con `crispEdges`, a tamaños no enteros (esquina 46,2 px, pensando 25,4 px, centro 92,5 px, comer 120,2 px, celebración 138,8 px). En React Native, `<Image>` no tiene una opción para escalar sin suavizado. Hay dos caminos, y C.1 los compara en los dos teléfonos (decisión D2):

- **A. PNG a un tamaño que encaje con los píxeles reales:** `tamaño = 37 × k / PixelRatio.get()` (k entero). Los PNG ya están hechos y son 8×, así que siempre se reducen. Reducir a un múltiplo exacto se ve nítido. Por ejemplo, la esquina con k = 4 da 148 px reales: unos 49 pt en un iPhone de 3× y 56 dp en un Android de 2,625×.
- **B. Dibujarlo con `react-native-svg`** (ya instalado), como la maqueta. Siempre nítido, a cualquier tamaño. Riesgos: líneas finas entre rectángulos vecinos en Android y más trabajo al dibujar. Se mitiga juntando los píxeles seguidos del mismo color.

Recomendación: probar A primero, porque es lo más simple y ya está todo listo. B queda de respaldo.

### H6. La esquina choca con dos cosas que ya existen
- **`DayScore`** ocupa todo el ancho arriba en Hoy. La maqueta le deja hueco a Capi con `margin: 4px 64px 0 10px`. En la app es `mx-2.5`, así que se cambia el margen derecho a 64.
- **`Toaster`** sale arriba (`top: insets.top + 6`, de borde a borde), en el mismo lugar que la burbuja de Capi (`safeTop + 4`). Regla: si hay un aviso, la burbuja no sale (o se cierra).
- La esquina de la maqueta: botón de 50 × 58 en `right: 8`, `top: safeTop − 6`. Diario, Progreso y Perfil no tienen nada arriba a la derecha (el «Editar» de Perfil está dentro del contenido). Se comprueba en el teléfono.

### H7. «Escuchando», «transcribiendo» y «escaneando» no están en un lugar común
- Grabar (`voice.recording`) y transcribir (`transcribing`) viven dentro de `ChatInput`.
- El escaneo usa el mismo `isAiTyping` que un mensaje normal.
- Los errores solo muestran un aviso, y `extracted_data.ai_error` (límite de Groq o fallo de la IA) no se lee en ninguna parte.

Hay que avisarle a Capi de todo eso desde donde pasa. Se hace con un store propio de Capi (zustand, como `useToast`) para no tocar la forma de `useAppStore`.

### H8. Lo demás ya está
- **Gordito:** `GET /dashboard/history/?days=N` da por día `net_calories`, `calorie_target` y `meals_count`. Diario y Progreso ya lo usan. **El servidor no cambia.**
- **Lleno y meta:** `daily_update` trae `net_calories` y `calorie_target`, y `targetsOf(profile)` da la meta.
- **Primer registro del día:** `todayMeals` y `todayExercises` vacíos antes de enviar.
- **Sin conexión:** `useOnline()`.
- **Reducir movimiento:** `useReducedMotion()` de Reanimated, que ya se usa en `DayScore`, `Skeleton` y `TypingIndicator`.
- **Sin paquetes nuevos para C.1–C.4:** Reanimated, SVG y Haptics ya están instalados. C.5 necesita `expo-splash-screen`, que no está.

## 3. Quién depende de lo que se toca

| Archivo | Lo usan | Riesgo |
|---|---|---|
| `useChat.ts` | `hoy.tsx` (texto y escaneo) | Romper el envío. Solo se **agrega** un aviso a Capi después de `applyResponse`; el flujo actual no cambia. |
| `ChatInput.tsx` | `hoy.tsx` | Solo se agregan avisos (empezó o terminó de grabar o transcribir). |
| `DayScore.tsx` | `hoy.tsx` | Solo cambia el margen derecho. |
| `TypingIndicator.tsx` | `hoy.tsx` | Se reemplazan los puntos por Capi pensando + «Capi está pensando…» (como la maqueta). |
| `hoy.tsx` | Pestaña Hoy | El estado vacío pasa a Capi grande en el centro. |
| `(tabs)/_layout.tsx` | Todas las pestañas | Aquí se montan la esquina y los momentos. Cuidado con no bloquear toques (`pointerEvents`). |
| `login.tsx` | Entrar | Capi saludando en grande. |
| `app/_layout.tsx` | Toda la app | C.4/C.5: pantalla de inicio animada. Es lo más delicado: si falla, la app no abre. |
| `app.json`, `package.json` | Compilación nativa | C.5: ícono, pantalla de inicio y `expo-splash-screen`. Necesita compilar la app de nuevo (no llega por actualización). |

**No se tocan:** el servidor, la web (`frontend/`), los archivos copiados de la web (`types`, `utils`, `constants/meals.ts`, `services/api.ts`, `useAppStore.ts`). Así no se rompe el mapa de `docs/phase3-mobile-code-map.md`. Capi es solo del móvil; la web se queda sin mascota a propósito.

## 4. Alcance y archivos

### Nuevos (`mobile/src/`)
- `components/capi/frames.ts`: los `require()` de los 57 PNG con sus duraciones (Metro necesita `require` fijos; los datos salen de `manifest.json`).
- `components/capi/Capi.tsx`: `<Capi state="…" size={…} />`. Pone los cuadros uno encima de otro y cambia cuál se ve con un temporizador. Así no parpadea al cargar el siguiente (igual que la maqueta).
- `components/capi/CapiCompanion.tsx`: la esquina, la burbuja al tocar y su texto según el estado.
- `components/capi/CapiMoments.tsx`: comer, correr, la celebración grande (fondo oscuro, confeti con Reanimated, trofeo) y la píldora pequeña.
- `components/capi/CapiStage.tsx`: Capi grande en el centro sin datos y el vuelo a la esquina.
- `stores/useCapi.ts`: lo que está pasando (grabando, transcribiendo, escaneando, error, momento en curso) y una cola de momentos.
- `utils/capiMood.ts`: una función pura que, con los datos, devuelve el estado según la prioridad de H3, y el cálculo de gordito y de la meta. Sin pantalla, fácil de revisar.

### Se modifican
`useChat.ts`, `ChatInput.tsx`, `DayScore.tsx`, `TypingIndicator.tsx`, `hoy.tsx`, `(tabs)/_layout.tsx`, `login.tsx`. En C.4 y C.5 también `app/_layout.tsx`, `app.json` y `package.json`.

### Fuera de esta fase
Rachas y trofeo por varios días (necesitan el servidor); Capi en la web; sonidos; elegir la mascota o apagarla en Perfil (ver D10).

## 5. Pasos (cada uno con su revisión)

| Paso | Qué | Se comprueba en el teléfono |
|---|---|---|
| **C.1** | `Capi.tsx` + `frames.ts`. Pantalla de prueba temporal con todos los estados a los tamaños de la maqueta, camino A y B. | Nitidez en iPhone y Android, en claro y oscuro; que no parpadee al cambiar de cuadro. **Aquí se elige A o B.** Se borra la pantalla de prueba. |
| **C.2** | `useCapi` + `capiMood` + `CapiCompanion` en la esquina de las 4 pestañas. Avisos desde `ChatInput` y `useChat`. Margen de `DayScore`. Gordito con `history`. Durmiendo. | Cada estado sale cuando debe (grabar, escanear, IA, sin red, error de Groq, cambiar de pestaña); la burbuja y el aviso no se pisan; los toques pasan. |
| **C.3** | `CapiMoments` + `CapiStage`: comer, correr, celebraciones, trofeo, sin datos y vuelo. Reglas H1 y H2. | Registrar comida, ejercicio, las dos, algo de ayer, una corrección y pasarse de la meta: cada caso da lo esperado. «Reducir movimiento» activado. |
| **C.4** | «Capi está pensando…» en el chat, Capi saludando al entrar, caminando en las cargas. | Entrar, salir y volver a entrar; abrir sin red. |
| **C.5** | Ícono A y pantalla de inicio 1 en `app.json`, `npx expo install expo-splash-screen`, pantalla animada igual al soltar la nativa. Antes, revisar la doc de SDK 58 (`docs.expo.dev/versions/v58.0.0/`) como pide `mobile/AGENTS.md`. | Compilación de desarrollo nueva: ícono (también el adaptable y el monocromo de Android) y que no se note el paso de la imagen fija a la animada. |

Para todos los pasos: `npx tsc --noEmit` y `npx expo lint` sin errores. El servidor no se toca, así que sus pruebas no hacen falta (se pueden correr igual). La app móvil no tiene pruebas automáticas, por eso la lógica de estados va en `capiMood.ts`, pura y fácil de revisar.

## 6. Riesgos

| Riesgo | Cómo se detecta o evita |
|---|---|
| Capi borroso | C.1 en los dos teléfonos antes de seguir (H5). |
| Celebrar correcciones o registros de ayer | Reglas H1 y H2; casos de prueba de C.3. |
| La capa de momentos bloquea toques o el teclado | `pointerEvents="none"` salvo la celebración grande (se cierra al tocar); probar escribir justo después de registrar. |
| Se tapa con el aviso, la barra sin conexión o `DayScore` | H6; revisión en el teléfono en C.2. |
| Va lento en Android de gama baja | Pocos cuadros (2–6) a 1–7 cuadros por segundo, un temporizador por Capi visible y en pausa cuando la app está en segundo plano (`AppState`). |
| Molesta (demasiadas celebraciones) | Sale solo lo que dice `capi.md`; probar un día real. D10 deja abierta la opción de apagarlo. |
| La pantalla de inicio animada falla y la app no abre | C.5 al final; la imagen nativa sigue siendo la fija y la animada se suelta siempre con un tiempo máximo. |
| Capi se pierde en modo oscuro | El contorno `#24140B` sobre el fondo oscuro `#101113` casi no se ve. Se revisa en C.1; si hace falta, un círculo suave detrás en oscuro. |
| Lector de pantalla | La esquina es un botón con «Capi: ⟨estado⟩»; la burbuja y las celebraciones se anuncian (`accessibilityLiveRegion` / `announceForAccessibility`). |
| El texto de gordito suena a regaño (datos de salud) | El texto ya es amable; se revisa con datos reales. |

## 7. Ajustes a otras fases

- **Fase 9:** quitar «app icons and splash screen», porque pasan a C.5. La compilación de C.5 sirve de primera prueba para la Fase 9.
- **`docs/capi.md`:** cambiar el orden de prioridad si se aprueba D1 y apuntar H4 (el corredor queda fuera de la regla de nitidez).
- **`docs/phase1-parity-checklist.md` §8:** el mismo orden de prioridad; «Pixel art nítido» queda para los cuadros de frente.
- **Fase 8 (8.5–8.7):** solo es del servidor. Mientras no cambie `foods_logged`, `exercises_logged` ni `daily_update`, no afecta a Capi. Si 8.5 cambia el formato de salida, hay que revisar que esos campos sigan iguales (las pruebas de contrato ya lo vigilan).

## 8. Decisiones para aprobar

| # | Pregunta | Recomendación |
|---|---|---|
| D1 | Orden de prioridad | El de H3 (lo que pasa ahora antes que el ánimo). |
| D2 | Cómo dibujarlo | Probar A (PNG) y B (SVG) en C.1; quedarse con A si se ve nítido. **Resultado de C.1: los dos (opción C), ver sección 9.** |
| D3 | Gordito | Contar hacia atrás desde **ayer**: 3 días seguidos con registros y `net_calories > calorie_target`. Los días sin registros cortan la cuenta. Se consulta al abrir la app y al cambiar de día. |
| D4 | Durmiendo | 3 minutos sin tocar la pantalla con la app abierta, o de 22:00 a 6:00 tras 30 s sin tocar. Al tocarlo, saluda. |
| D5 | Registro de otro día («ayer») | Capi feliz 2,6 s, sin celebración ni kcal. |
| D6 | Comida que pasa la meta | Capi come (1,8 s) y luego queda lleno, sin celebración. |
| D7 | Trofeo | Solo al **entrar** en la franja de 150 kcal o menos, una vez al día. |
| D8 | Comida y ejercicio en el mismo mensaje | Gana el ejercicio: corre y luego una sola celebración grande. |
| D9 | Vibración al corregir (detalle que ya existía) | Arreglarlo en C.3 usando `foods_logged`/`exercises_logged`. |
| D10 | Interruptor para apagar a Capi en Perfil | Fuera de esta fase; decidir tras usarlo unos días. |
| D11 | Saludo al abrir la app con la sesión guardada | Sí, el mismo saludo de 2,6 s en la esquina (como al iniciar sesión). |
| D12 | Rama | `feat/phaseC-capi` desde `main`. Primer commit: este análisis, los dibujos y los cambios del plan. Un PR al final o uno por paso, como prefieras. |

## 9. Resultado de C.1 (2026-12-18)

- **Prueba en el teléfono** (pantalla temporal, ya borrada): en el iPhone el PNG se vio más nítido que el SVG; en Android los dos se vieron bien. En fondo oscuro Capi se distingue bien, así que no hace falta nada detrás.
- **Límite del PNG:** solo se reduce sin mezclar colores a k = 1, 2, 4 u 8. Como mucho llega a su tamaño original (296 px reales, unos 99 pt en un iPhone de 3×). Comiendo (120 pt) y celebración (139 pt) no llegan.
- **Decisión (opción C):** `<Capi>` elige solo según el tamaño. Usa **PNG** hasta un k ideal de 9 (esquina, «pensando» en el chat y centro) y **SVG** por encima (comiendo y celebración), al tamaño de la maqueta. El SVG dibuja un trazo por color con los datos de `src/components/capi/pixels.ts`, que se generan con `node scripts/capi-pixels.mjs` (al generarlos se comprobó que los 46 cuadros son 8× exactos, con 23 colores).
- **En un iPhone de 3×:** pensando 24,7 pt (PNG), esquina 49,3 (PNG), centro 98,7 (PNG), comiendo 123,3 (SVG), celebración 135,7 (SVG).
- **Si se cambian los dibujos:** volver a correr el script para que el SVG no quede desactualizado.

## 10. C.2 (2026-12-18): Capi en la barra de pestañas

- **Cambio de lugar:** en el teléfono, la esquina de arriba a la derecha se veía poco. Capi pasa al **centro de la barra de pestañas**, en un hueco propio entre Progreso y Diario. Arriba todo queda como antes: H6 ya no aplica, y `DayScore` y la barra de «Sin conexión» conservan todo su ancho.
- **Barra:** la fila sube de 48 a 54 pt (`src/constants/layout.ts`) para que Capi quepa sin asomar. La píldora de la pestaña activa pasa de 14 a 10 pt de relleno por lado. Los avisos de abajo en Android suben 6 pt (`Toaster.tsx`).
- **Burbuja:** centrada encima de la barra (`CapiBubble`), con el texto en `useCapi`. Se cierra al cambiar de pestaña, al abrir el teclado (en Android la barra se esconde) y cuando hay un aviso.
- **Saludo (D11):** va en `app/(tabs)/_layout.tsx`, no en la barra, porque la barra se desmonta con el teclado en Android y saludaría otra vez.
- **Con el teclado abierto Capi no se ve.** Lo cubre C.4 con «Capi está pensando…» en el chat.
- **Regla de dibujo ajustada:** PNG si queda a un 10 % o menos del tamaño pedido; si no, SVG. Así los tamaños que en Android caen entre dos k del PNG no saltan. En el iPhone (3×): barra 49,3 pt (PNG), pensando 24,7 (PNG), centro 98,7 (PNG), comiendo 123,3 (SVG), celebración 135,7 (SVG).
- **C.3:** el vuelo desde el estado vacío baja a la barra en vez de subir a la esquina.
- **Vibración (D9):** se adelantó a C.2. Vibra y Capi se alegra solo con `foods_logged` / `exercises_logged`.

## 11. Dibujos versión 2: gordito y escuchar con ondas (2026-12-18)

- **Qué llegó:** `escucha-ondas/` (4 cuadros de 50 × 40) y `gordito/<estado>/` (42 cuadros, los 12 estados), descritos en `manifest-v2.json`. Todos son 8× exactos y no traen colores nuevos (siguen 23).
- **Gordito deja de ser un estado:** es la forma del cuerpo. `capiMood()` devuelve `{ state, gordo }` con `gordo = daysOver >= 3`, y el estado sale por prioridad como siempre. Hay 12 estados (`CapiState` ya no tiene `gordito`) en dos cuerpos (`CapiBody`: `normal` / `gordo`).
- **Decisiones (aprobadas):**
  - **V1:** `jest-expo` para probar las funciones puras: `npm test` en `mobile/`, con las pruebas en `mobile/__tests__/*-test.ts`.
  - **V2:** el script genera también `frames.ts`.
  - **V3:** gordito feliz y gordito meta llevan los brillos.
  - **V4:** gordito corriendo es más lento en las patas y al cruzar. Usa su propio corredor, `runner-gordito/` (`gordito.runner` en el manifest): ciclo de 960 ms, cruce de 2,9 s y rebote de 4 px de 268 cada medio ciclo. `<CapiRunner gordo>` ya lo dibuja; el cruce (`CAPI_RUNNER[body].crossMs`) lo usa C.3.
  - **V5:** menú de prueba temporal: se mantiene presionado a Capi en la barra, solo en desarrollo (`capiDevMenu.ts`), y deja elegir «Gordito sí/no», «Siguiente estado» o «Todo automático». Al principio iba en el menú de desarrollo (`DevSettings.addMenuItem`), pero Expo Go no muestra ahí opciones propias. Se quita al cerrar la Fase C.
- **Cuadros más anchos:** la caja sigue siendo de 37 × 40 píxeles del dibujo. El cuadro se pinta con su ancho real (`gridW`) corrido `offsetX` (13 píxeles del dibujo) a la izquierda, con `overflow: visible`. En la barra de pestañas, las ondas entran unos 7 pt en el espacio de Progreso, sin llegar a su texto.
- **Saltos:**
  - Normal: como en C.2 (2 → 5 → 2 de 40 en 1,2 s, el salto de la esquina de la maqueta). El manifest dice 8/16, que es el salto grande de la maqueta, y no se usa en la barra.
  - Gordito feliz: 3 de 40 entre el 55 % y el 70 % de 1,9 s.
  - Gordito meta: no salta.
- **Archivos:** `manifest-v2.json` pasó a ser `manifest.json` (con `gordito.runner`); se borraron `gordito/gordito-1.png` y `gordito-2.png`. `pixels.ts` pesa ~144 KB (86 cuadros).
- **Lo que falta:** comer, correr y las celebraciones (C.3) y «Capi está pensando…» (C.4) usarán `gordo` desde el principio.
- **Velocidad (2026-12-19, probado en el teléfono):** a 1,6 veces más lento, gordito se veía mal. Ahora cada cuadro de gordito dura lo mismo que en el normal; se cambió `duration_ms` en `gordito.states` del manifest. Lleno gordito tiene 4 cuadros en vez de 6, así que su ciclo dura 1.000 ms en vez de 1.500. El corredor gordito (960 ms por ciclo, cruce de 2,9 s) y el salto de gordito feliz (1,9 s) se quedan más lentos que los del normal, a propósito (decidido el 2026-12-19).

## 12. C.3 (2026-12-19): comer, correr, celebraciones y Capi grande sin datos

- **Reglas** (`src/utils/capiCelebration.ts`, función pura con 10 pruebas):
  - Solo cuentan los registros nuevos (H1).
  - Si los totales de hoy no cambian, no hay celebración (H2, D5).
  - Comida y ejercicio juntos: gana el ejercicio (D8).
  - Pasarse de la meta con este registro: Capi come y no hay celebración (D6).
  - Trofeo solo al entrar en la franja de 150 kcal, una vez al día (D7).
  - Celebración grande: primer registro del día, ejercicio o trofeo. Las demás van en la píldora.
  - Duraciones de la maqueta: comer 1,8 s; grande 3,8 s (2,6 s si es ejercicio); píldora 2,8 s; salida 0,5 s.
- **Dónde va cada cosa:**
  - Comer, correr y la celebración grande van en `app/(tabs)/_layout.tsx`, encima de todo, también de la barra (`CapiLeadAndCelebration`).
  - La píldora va justo encima del campo del chat (`CapiPill`, en `hoy.tsx`).
  - Capi grande sin datos va al 30 % del alto de Hoy (`CapiStage`). Reemplaza el texto que había.
  - Mientras Capi come, corre o está grande en el centro, su hueco en la barra queda vacío.
- **Diferencias con la maqueta, a propósito:**
  - El fondo de la celebración grande es el velo de cada modo (`colors.scrim`), como en la maqueta: claro y translúcido en modo claro, oscuro en modo oscuro. `capi.md` decía «fondo oscuro».
  - Capi vuela a la barra al enviar el **primer mensaje** del día, cuando desaparece Capi grande, como en la maqueta (`capi.md` decía «en el primer registro»). Si el teclado está abierto, se desvanece en vez de volar, porque la barra no se ve.
  - D6: la maqueta no hace nada al pasarse de la meta. Aquí Capi come y luego queda lleno.
  - D7: la maqueta saca el trofeo cada vez que quedas a 150 kcal o menos. Aquí solo al entrar en la franja.
  - La celebración grande cierra el teclado, porque en iPhone la taparía.
- **Gordito:** come pizza, corre con `runner-gordito/` (cruza en 2,9 s) y celebra como gordito (feliz con un salto pequeño; con el trofeo no salta).
- **Reducir movimiento:** sin confeti, sin vuelo (se desvanece) y Capi corriendo queda quieto en el centro. Los cuadros siguen cambiando.
- **Menú de prueba (temporal):** al mantener presionado a Capi aparece «Momentos…», con comida (píldora), ejercicio (grande) y meta (trofeo). No llama a la IA ni crea registros.

## 13. C.4 (2026-12-19): pensando, entrar y cargas

- **«Capi está pensando…»:** `TypingIndicator` cambia los tres puntos por Capi pensando (25,4 pt; gordito si toca) y el texto. Se ve también con el teclado abierto, cuando la barra no se ve.
- **Entrar:** Capi saludando de 115,6 pt con brillos (`<Capi sparkles>`), entre el logo y «Entrar», más la frase de la maqueta «Cuéntale al chat lo que comes y entrenas. Capi y el chat llevan la cuenta.». Siempre va normal: sin sesión no se sabe si va gordito.
- **Cargas:** en Progreso, Diario y el detalle de un día, `CapiLoading` (Capi caminando y «Cargando tu progreso…», «Cargando tu diario…» o «Cargando el día…») reemplaza los bloques grises, como en la maqueta.
  - Solo aparece si la carga tarda más de 300 ms, para que no parpadee.
  - Mientras se ve, el hueco de la barra queda vacío.
  - Siguen con bloques grises la conversación de Hoy y el chat dentro del detalle de un día, porque son partes de la pantalla y no la pantalla entera.
- **Fuera de C.4:**
  - La maqueta pone a Capi también en Crear cuenta, quieto, con «¡Hola! Soy Capi. Te acompaño en esto.». No estaba en el alcance de C.4.
  - La pantalla de inicio animada es de C.5.

## 14. C.5 (2026-12-19): ícono y pantalla de inicio

- **Documentación revisada (SDK 58):**
  - La pantalla de inicio se configura con el plugin `expo-splash-screen`; las otras formas son antiguas.
  - `preventAutoHideAsync()` va en el ámbito global y `hide()` se llama cuando la app está lista.
  - **No se ve bien ni en Expo Go ni en una compilación de desarrollo:** hay que probarla en una compilación de vista previa.
  - El ícono de iOS debe ser cuadrado y sin transparencia; `icon.png` (1024 × 1024) no tiene píxeles transparentes.
- **`app.json`:**
  - `icon` → `assets/capi/brand/icon.png` (opción A).
  - `android.adaptiveIcon`: `foregroundImage`, `backgroundImage`, `monochromeImage` y `backgroundColor` `#16181D`.
  - `web.favicon` → `brand/favicon.png`.
  - Plugin `expo-splash-screen`: `splash-icon.png`, `imageWidth` 240, `contain`, `#16181D` (opción 1).
  - Los íconos viejos de Expo (`assets/icon.png`, etc.) quedan sin usar.
- **Pantalla animada (`AnimatedSplash.tsx`):**
  - Es una copia exacta de la nativa. En `splash-icon.png`, el primer cuadro de «saluda» está a 8× en x = 107, y = 0, idéntico píxel por píxel.
  - Se tapa el Capi fijo y encima se pintan los cuadros de «saluda» en el mismo lugar, con el mismo tamaño y suavizado. La nativa se suelta (`hide()`) cuando la animada ya está pintada.
  - Se va con un desvanecido de 0,3 s cuando ya se sabe si hay sesión y Capi saludó al menos una vez (1 s), o a los 4 s como máximo.
  - Barra de estado clara mientras se ve.
- **`eas.json`:** perfil `preview` que genera un APK (`distribution: internal`, `buildType: apk`), con `EXPO_PUBLIC_API_BASE_URL` apuntando a producción. El `.env` de `mobile/` está en `.gitignore`, así que no se sube.
- **Cómo se prueba:**
  - Android con un APK de EAS Build en la nube: no necesita Android Studio ni cuenta de Play Store.
  - iPhone queda para la Fase 9. Instalar en un iPhone desde EAS pide la cuenta de Apple Developer, y el simulador en la nube de EAS no está habilitado en la cuenta.
- **Riesgo que se revisa en el APK:**
  - En Android 12 y posteriores, el sistema muestra la imagen de inicio dentro de un área de ícono que puede recortar los bordes. Si «FITNESSCHAT» se corta o la imagen no coincide con la animada, se ajusta `imageWidth` o se deja solo a Capi en la imagen nativa.
- **`expo-doctor`:** 3 diferencias de versión menor que ya estaban (`expo` 58.1.3 → 58.1.4, `expo-router` 58.1.0 → 58.1.1, `react-native-worklets` 0.13.0 → 0.13.3). Conviene alinearlas con `npx expo install --fix` antes de compilar.
- **Primer APK (2026-12-19), dos errores que Expo Go no mostraba:**
  - **«Unmatched Route» para siempre.** Una app instalada abre en `fitnesschat:///`, y sin `app/index.tsx` esa ruta no existe: Expo Router muestra su pantalla de error fuera del layout raíz, así que ni `AuthGuard` ni la pantalla animada llegan a montarse. Expo Go entra por otra URL y lo esconde. Arreglo: `app/index.tsx` espera a que la app sepa si hay sesión y manda a Hoy o a Entrar.
  - **La imagen de inicio recortada en un círculo.** Android 12+ mete la imagen en un círculo de unos 192 dp. Arreglo: imagen propia para Android, solo Capi (`brand/splash-icon-android.png`, 400 × 400, generada con `scripts/capi-splash-android.mjs`, todo dentro del círculo), a 192 dp. En Android, la pantalla animada pinta a Capi en ese mismo lugar y hace aparecer «FITNESSCHAT» debajo mientras saluda. En iPhone sigue la imagen completa.
- **Segundo APK, verificado en el teléfono Android (2026-12-21):** abre en Entrar, sin error; en la imagen nativa Capi se ve completo; medido en la grabación, Capi no se mueve ni cambia de tamaño al pasar de la nativa a la animada; «FITNESSCHAT» aparece en 0,3 s y la pantalla se va hacia Entrar a los 2,6 s; sin errores en el registro del sistema. El saludo se ve unos 0,6 s porque la nativa tarda en soltarse; se deja así (aprobado).

## 15. Capi V1 (2026-12-21): análisis y V1.a

**Qué trae la V1** (`assets/capi/v1/`, bloqueada, no se edita):
- **Capi normal:** los 9 estados que ya existían son idénticos píxel por píxel. Por eso la pantalla de inicio, el ícono y Entrar no cambian.
- **Gordito:** cambian camina (brazos pegados al cuerpo), feliz-2, saluda, escanea y escucha.
- **Estado nuevo:** «en la meta» (ojitos de perrito), que reemplaza a «lleno».
- **Escenas más anchas** (45 × 40, Capi a la izquierda y el objeto a la derecha, `anchorLeft`):
  - comer: 8 cuadros, 2,6 s;
  - anota: 8 cuadros, 2,4 s;
  - meta: 3 cuadros de presentación en 0,9 s y luego 4 en ciclo de 1,2 s.
- **Corredor:** sigue en `runner/` y `runner-gordito/`, fuera de `v1/`.

**Decisiones aprobadas (V1-1 a V1-9):**
1. **Velocidad de gordito:** el manifest dice «1,6 veces más lento». Se mantiene la decisión del 2026-12-19: cada cuadro dura lo mismo que en el normal, también en las escenas. Como la V1 no se edita, la regla va en el script.
2. **Prioridad:** la de la V1, con durmiendo primero. Solo choca con «sin conexión» tras 3 minutos sin tocar.
3. **«En la meta»:** quedan 150 kcal o menos, incluido pasarse.
4. **Pasarse de golpe con un registro:** Capi come y no hay celebración.
5. **Comida con la meta ya cumplida:** «lo anota» con su texto, sin píldora ni celebración. El ejercicio sigue igual.
6. **La meta:** dura 5 s; el salto ya viene en los cuadros.
7. **Escenas anchas:** se centra el dibujo completo.
8. **Aviso sobre el campo de escritura:** se guarda en el teléfono, sin servidor. El interruptor viene encendido. Mientras se ve el aviso, se esconde Capi de la barra.
9. **Nombre del interruptor:** «Recordarme cuando cumplí la meta».

**V1.a (hecho):**
- **`scripts/capi-pixels.mjs`:**
  - Lee `v1/manifest.json` y normaliza las rutas (`../runner/…`).
  - Genera `CAPI_STATES` (10 estados), `CAPI_SCENES` (comer, anota, meta, con `loop`, `introCount`, `introMs` y `loopMs`), `CAPI_PRIORITY`, `CAPI_SCENE_PIXELS` y el corredor gordito desde `runnerGordito`.
  - Comprueba que los dos cuerpos tengan los mismos nombres y el mismo número de cuadros, y que la presentación más el ciclo sean los cuadros en orden.
  - Resultado: 118 cuadros y 24 colores, todos 8× exactos.
- **`Capi.tsx`:**
  - `<CapiSceneView>` reproduce las escenas: sin ciclo, una vez y se queda en el último cuadro; con presentación, primero la presentación y luego el ciclo.
  - Su ancho es el de Capi (37), para que tenga el mismo tamaño que en `<Capi>`, y la caja mide el cuadro entero.
  - El dibujo (PNG o SVG) se comparte con `<Capi>`. La meta ya no salta por código ni lleva brillos por código.
- **`capiMood`:** sigue el orden de `CAPI_PRIORITY`; `metaToday` sale de `isMetaToday(remaining)` (≤ 150).
- **Textos y duraciones:** burbuja de «en la meta»; `CELEBRATION_MS.eat` 2600 y `CELEBRATION_MS.meta` 5000.
- **Pruebas:** 36, con prioridad de la V1, franja de la meta y duración de la meta.

**V1.b (hecho):**
- **`celebrationFor`:** comida sin ejercicio con la meta ya cumplida (quedaban 150 kcal o menos antes del registro, o ya se había pasado) da `lead: 'note'` y ninguna celebración.
- **`useCapi`:** la escena dura `CELEBRATION_MS.note` (2400 ms) y Capi se esconde de la barra mientras tanto.
- **`<Noting>`** en `CapiMoments.tsx`: la escena `anota` en el centro con «Anotado. Meta de hoy cumplida.» en una píldora oscura debajo, y el texto anunciado al lector de pantalla.
- **Menú de prueba:** los momentos van en dos páginas («Más…»), porque Android solo admite 3 botones. Se agrega «Anotar (meta cumplida)».
- **Pruebas:** 38.

**V1.c (hecho): Capi sobre el campo de escritura**
- **`useCapiPrefs`** (nuevo): guarda en el teléfono, con SecureStore, `remindAtMeta` (encendido de entrada) y `peekShownOn`, el día en que ya salió el aviso. Se carga al abrir las pestañas.
- **`useMetaToday`** (nuevo): kcal restantes, «sin registros» y «meta cumplida». Lo comparten Capi de la barra y el campo de escritura.
- **`ChatInput`:**
  - Al pasar de vacío a la primera letra, en Registrar, con la meta cumplida y si toca hoy, marca el día y llama a `showPeek()`.
  - Al vaciar el campo (enviar o borrar) o cambiar a Preguntar, llama a `hidePeek()`.
  - `onSend` no cambia.
- **`useCapi`:** `peek` puede ser «entra», «sale» o nada. La burbuja (`peekBubble`) dura `CAPI_PEEK.bubbleMs`, 5 s; al bajarse, Capi tarda `exitMs`, 0,4 s. Mientras se ve el aviso, el Capi de la barra se esconde.
- **`<CapiPeek>`:**
  - Capi «en la meta» (46 pt) sentado 6 pt sobre el borde, encima de enviar. Sube en 0,55 s y no recibe toques.
  - Al lado, la burbuja con el texto del manifest, que también se anuncia al lector de pantalla.
  - Con «reducir movimiento», aparece y se va sin desplazarse.
- **Script:** genera `CAPI_PEEK` (estado, texto y tiempos) desde `peek` del manifest.
- **Perfil:** sección «Capi» con el interruptor «Recordarme cuando cumplí la meta».
- **Menú de prueba:** «Momentos… → Más… → Más… → Aviso del campo» simula la meta cumplida (`devMeta`, temporal) y deja que el aviso vuelva a salir hoy.
- **Ajustes tras probar en los teléfonos:**
  - Lo que dice Capi se leía muy rápido. La burbuja de la barra pasa de 3,2 a 5 s y la del aviso sobre el campo, de 5 a 7 s. Es una regla de la app; el manifest de la V1 no se toca.
  - **Colores invertidos:** la burbuja, el aviso y «Anotado…» usan los colores del modo contrario al de la app (`useCapiBubbleColors`): oscuros con la app clara y claros con la app oscura.
  - **Posición sobre enviar:** en el iPhone, Capi quedaba un poco a la izquierda. Para verse nítido, su tamaño cambia con la densidad de la pantalla (unos 49 pt en el iPhone y unos 37 pt en el Android de prueba), y estaba pegado al borde derecho. Ahora se centra sobre enviar con su ancho real. El dibujo de «en la meta» está centrado en su cuadro (columnas 5 a 31 de 37).

**V1.d (hecho): limpieza**
- **Borrado:**
  - De `assets/capi/`: las carpetas de estados anteriores a la V1 (quieto, camina, come, feliz, lleno, meta, saluda, escanea, escucha, escucha-ondas, piensa, preocupa, duerme, gordito) y el `manifest.json` de la versión 2. Eran 91 archivos, unos 1 MB.
  - De `assets/`: los íconos originales de Expo (`icon.png`, `splash-icon.png`, `favicon.png` y `android-icon-*.png`), que no se usaban desde C.5.
- **Se quedan:** `v1/`, `runner/`, `runner-gordito/` y `brand/`.
- **`scripts/capi-splash-android.mjs`:** lee el primer cuadro de saluda de `v1/normal/saluda/`. La imagen que genera es idéntica byte por byte, así que no hace falta otro APK.
- **Verificado:**
  - `capi-pixels.mjs` genera los mismos `frames.ts` y `pixels.ts`.
  - Tipos y pruebas (38) en verde.
  - `expo config` y `expo export --platform android` funcionan sin pedir ningún archivo borrado.

## 16. Cierre de la Fase C (2026-12-21)

- **Menú de prueba quitado:** `capiDevMenu.ts`, mantener presionado a Capi y `devGordo`, `devState`, `devMeta` y `setDev` de `useCapi`.
- **Pendiente para la Fase 9:** ver el ícono y la pantalla de inicio en un iPhone (necesita la cuenta de Apple Developer).
- **Fuera de esta fase:** rachas, el interruptor para apagar a Capi y las animaciones de «Para una versión futura» de `docs/capi.md`.
