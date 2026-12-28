# Capi — la mascota de FitnessChat

> Aprobado en las maquetas de Claude (tablero «FitnessChat móvil — maquetas», página Mascota) el 2026-12-18.
> Archivos en `mobile/assets/capi/`: `v1/` (cuadros PNG y `manifest.json` de la V1), `runner/` y `runner-gordito/` (el corredor) y `brand/` (ícono y pantalla de inicio). Las carpetas anteriores a la V1 se borraron el 2026-12-21.

Capi es un capibara en pixel art con una banda volt en la cabeza. Acompaña al usuario y reacciona a lo que pasa en la app. Siempre aparece **de frente**. Solo sale **de perfil cuando corre**, con la hoja original de Alejo (`runner/`).

## Reglas del dibujo

- Cuadrícula nativa de 37 × 40 píxeles. Los PNG están a 8× (296 × 320) con fondo transparente.
- Se escala **solo en múltiplos enteros y sin suavizado**. Excepción: el corredor (`runner/`, 272 × 268) es la hoja original, con bordes suavizados y fuera de esta cuadrícula; se muestra a su proporción. En la app, el tamaño se ajusta a los píxeles reales de cada pantalla: PNG hasta ~99 pt y SVG por encima (decidido en C.1, ver `docs/phaseC-capi-analysis.md`, sección 9). Si cambian los PNG, correr `node scripts/capi-pixels.mjs` en `mobile/`.
- Cada estado es un ciclo de cuadros. Cada cuadro dura `duration_ms / número de cuadros` (ver `manifest.json`).
- Paleta tomada del sprite original: café `#DAA473 / #C08254 / #A16842 / #7E4D2C`, contorno `#24140B`, banda `#E8FA7E / #C4E237`, cachetes `#F4AE96`.

## Estados y cuándo salen

«Barra» es el hueco de Capi en el centro de la barra de pestañas, entre Progreso y Diario (decidido el 2026-12-18 en C.2: se veía poco en la esquina de arriba). Al tocarlo, la burbuja sale centrada encima de la barra durante 5 s (eran 3,2 s; se alargó el 2026-12-21). Lo que dice Capi (su burbuja, el aviso sobre el campo y «Anotado…») va en los colores del modo contrario al de la app, para que resalte.

Si se cumplen varios a la vez, gana el de más arriba. Desde la V1 (2026-12-21), durmiendo va primero; después, lo que está pasando ahora y el ánimo del día (`priority` en `v1/manifest.json`; antes, D1 de `docs/phaseC-capi-analysis.md`).

| # | Estado | Cuándo | Dónde | Burbuja al tocarlo |
|---|---|---|---|---|
| 1 | Durmiendo | 3 min sin tocar la pantalla, o de 22:00 a 6:00 tras 30 s sin tocar | Barra | «Zzz… Tócame para despertarme.» (al tocarlo se despierta y saluda) |
| 2 | Feliz | 2,6 s después de registrar algo; salta | Barra | «¡Anotado! Así vamos bien.» |
| 3 | Escuchando | Mientras se graba una nota de voz | Barra | «Te escucho…» |
| 4 | Escaneando | Mientras se lee una etiqueta | Barra | «Leyendo la etiqueta…» |
| 5 | Pensando | Mientras la IA responde o transcribe | Barra y burbuja «Capi está pensando…» | «Déjame revisar eso…» / «Pasando tu voz a texto…» |
| 6 | Preocupado | Sin conexión o cuando algo falla | Barra | «No hay conexión. Te espero para seguir.» |
| 7 | Saludando | Al iniciar sesión o abrir la app con la sesión guardada (2,6 s en la barra) y en grande en la pantalla de entrada | Barra / Entrar | «¡Hola! Qué bueno verte.» |
| 8 | Caminando | Al cambiar de pestaña y en pantallas de carga | Barra / centro | «Vamos para allá.» |
| 9 | En la meta | Hoy ya se cumplió la meta: quedan 150 kcal o menos, incluido pasarse (V1) | Barra | «Meta de hoy cumplida. Si comes algo más, que sea liviano.» |
| 10 | Quieto | Todo lo demás | Barra / estado vacío | Mensaje según el día (kcal que quedan, invitación a registrar) |

## Capi gordito (cambio del 2026-12-18)

- Gordito **no es un estado**: es la forma del cuerpo. Si el usuario lleva varios días seguidos pasado de la meta, se elige el estado por la tabla de arriba, como siempre, y se usa su versión de `v1/gordito/<estado>/`.
- Cómo se ve: cuerpo y cabeza más anchos, párpados caídos. Cada cuadro dura lo mismo que en el Capi normal (2026-12-19: 1,6 veces más lento se veía mal en el teléfono). Suda al caminar, al saludar, en feliz y con el trofeo. En feliz sube los brazos solo a media altura y apenas salta (3 de 40 px). Con el trofeo no salta. Come **pizza** en vez de manzana. Al correr usa `runner-gordito/`: tus cuadros con la panza más redonda y dos gotas de sudor, pasos 1,6 veces más lentos, un pequeño rebote y cruza la pantalla en 2,9 s en vez de 1,8 s.
- Burbuja de quieto cuando está gordito: «Llevamos varios días pasados… ¿salimos a caminar?». Los demás estados dicen lo mismo que el normal.
- Gordito feliz y gordito meta llevan los brillos verdes, como el normal (V3). Gordito corriendo (V4): en la app, `<CapiRunner gordo>` rebota 4 px de 268 cada medio ciclo y `CAPI_RUNNER.gordo.crossMs` (2,9 s) es lo que tarda en cruzar.
- En la app: `capiMood()` devuelve `{ state, gordo }` y `<Capi gordo>` / `<CapiRunner gordo>` eligen el cuerpo.

## Escuchando (cambio del 2026-12-18)

- Tres ondas tipo wifi que salen de la oreja izquierda, una por una, y dos notas musicales azules.
- El cuadro es más ancho (50 × 40 en vez de 37 × 40): las ondas quedan a la izquierda. Hay que correr la imagen `offsetX` (104 px a 8×) a la izquierda para que Capi quede en el mismo lugar.
- Los archivos están en `v1/normal/escucha/` y `v1/gordito/escucha/`. Desde el 2026-12-21 se usa `v1/manifest.json` (ver «Versión 1»). `scripts/capi-pixels.mjs` acepta cuadros más anchos, lee la sección `gordito` y genera `frames.ts` y `pixels.ts`. En la app, la caja de Capi sigue siendo de 37 × 40 y las ondas sobresalen a la izquierda sin recortarse.

## Momentos especiales

- **Comida registrada:** Capi aparece en el centro **comiendo** una manzana (2,6 s, escena `comer` de la V1). Luego viene la celebración.
- **Ejercicio registrado:** Capi **corre de perfil** cruzando la pantalla (1,8 s). Luego viene la celebración.
- **Celebración grande** (primer registro del día, ejercicio, o quedar a 150 kcal o menos de la meta): fondo oscuro, confeti, Capi feliz saltando y el texto. Si fue la meta, Capi sale con el **trofeo** (escena `meta` de la V1, presentación y ciclo) y el texto es «¡Meta del día cumplida!». Dura 3,8 s (2,6 s si fue ejercicio y 5 s si fue la meta) o hasta que se toca.
- **Celebración pequeña** (cualquier otro registro): una píldora abajo con «+500 kcal» y lo que queda. Dura 2,8 s.
- **Sin datos:** Capi grande y quieto en el centro con la invitación. En el primer registro baja a su hueco en la barra (0,95 s).
- **Pasarse de la meta** con un registro no lanza celebración: Capi come (2,6 s) y queda «en la meta».
- **Comida con la meta ya cumplida** (quedaban 150 kcal o menos, o ya te habías pasado): Capi **lo anota** en su libreta (2,4 s, escena `anota`) con «Anotado. Meta de hoy cumplida.» debajo. Sin píldora ni celebración. El ejercicio sigue igual: corre y celebra.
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

## Versión 1 (bloqueada el 21 de diciembre de 2026)

La V1 es la referencia oficial de Capi. Está en el tablero «Capi V1 · bloqueada» de las maquetas y sus archivos están en `mobile/assets/capi/v1/` con su `manifest.json` (designVersion «V1»). No se edita: los cambios nuevos van a la V2.

**Estados en la barra** (normal y gordito): quieto, caminando, feliz, en la meta, saludando, escuchando, escaneando, pensando, durmiendo, preocupado.
- «En la meta» reemplaza a «lleno»: ojitos de perrito (ojos grandes con brillo, cejas levantadas en el centro, boquita pequeña). Burbuja: «Meta de hoy cumplida. Si comes algo más, que sea liviano.»
- Gordito caminando con los brazos pegados al cuerpo.

**Momentos en el centro** (se ven una sola vez):
- **Comiendo** (2,6 s, antes de la celebración, con la meta sin cumplir): saca la manzana, la presume a su derecha, brilla, la muerde y mastica. Gordito: pizza.
- **Capi lo anota** (2,4 s, al registrar comida con la meta ya cumplida, sin celebración): sostiene la libreta en la mano derecha, separada del cuerpo y con el espiral arriba; le pone el sello; la voltea y muestra el chulito. Texto: «Anotado. Meta de hoy cumplida.»
- **Meta cumplida** (celebración grande de 5 s al quedar a 150 kcal o menos de la meta): recibe el trofeo, lo sube a su derecha y lo levanta (presentación, 0,9 s); luego salta, alza el otro puño y el trofeo brilla (ciclo de 1,2 s). Gordito: sin saltar y sudando.
- **Corriendo** (al registrar ejercicio): `runner/` y `runner-gordito/`.

**Sobre el campo de escritura:** al empezar a escribir en Registrar con la meta cumplida, una vez al día, Capi «en la meta» se sienta sobre el borde del campo junto a enviar; la burbuja dura 5 s; se baja al enviar o borrar. No frena el envío. Se apaga en Perfil → «Recordarme cuando ya me pasé». En la app (V1-9), el interruptor dice «Recordarme cuando cumplí la meta», porque el aviso sale al cumplir la meta, no solo al pasarse. El interruptor y el «ya salió hoy» se guardan en el teléfono. Se baja también al cambiar a Preguntar.

**Lugar de Capi:** centro de la barra de pestañas (entre Progreso y Diario); la burbuja sale centrada encima de la barra.

**Ícono y pantalla de inicio:** opción A y opción 1 (ver arriba).

**Para una versión futura:** tomando agua, racha, estirando, pesas, bostezando, despertando, confundido, sesión vencida (tablero «Más animaciones (v15)»).

**En la app:** `scripts/capi-pixels.mjs` lee `v1/manifest.json` desde el 2026-12-21. Gordito va a la misma velocidad por cuadro que el normal, también en las escenas, aunque el manifest diga «1,6 veces más lento» (decidido el 2026-12-19; confirmado como V1-1). El análisis de la migración está en `docs/phaseC-capi-analysis.md`, sección 15. Las carpetas viejas de la raíz de `assets/capi/` (estados y `manifest.json` de la versión 2) y los íconos originales de Expo se borraron el 2026-12-21 (V1.d).

## Versión 2 (aprobada el 26 de diciembre de 2026)

Todas las animaciones rehechas con las técnicas de `docs/pixel-art-referencia.md`: duración propia por cuadro (pausas en los momentos clave y movimiento rápido entre ellos), anticipación, recorridos en arco, la cabeza que llega un cuadro tarde, transiciones de ojos y acciones secundarias. Archivos en `mobile/assets/capi/v2/` (normal y gordito, 309 cuadros) con su `manifest.json` completo; el corredor, el asomo, las burbujas y la prioridad siguen saliendo de `v1/`. Maqueta de referencia: «Capi V2 · todas las animaciones con técnicas».

**Cambios en el manifiesto (el código debe leerlos):**
- `frameMs`: lista con la duración de cada cuadro en ms. Si una animación no la trae, se reparte `duration_ms` entre los cuadros como en la V1.
- `frameOffsetY` (solo `feliz`): cuánto sube Capi en cada cuadro, en px a 8×. Reemplaza al salto fijo de la V1. Gordito no salta (todo en 0).
- `meta` sigue con `intro` y `loopFrames`; `introMs` y `loopMs` son la suma de sus `frameMs`.
- `piensa` ahora mide 45 × 40 (globo de texto a la derecha) y usa `anchorLeft`, como `comer`, `anota` y `meta`. `escucha` sigue en 50 × 40 con `offsetX`.
- Gordito trae sus propios tiempos (en general 1,6 veces más lentos; escuchando 1,19).

**Qué cambió en cada una:**
1. **Quieto** (10 cuadros, 2,5 s): respira con la cabeza un cuadro después del cuerpo y pausas arriba y abajo; dos respiraciones por ciclo con un parpadeo en la segunda.
2. **Caminando** (8, 0,7 s): la cabeza llega un cuadro tarde; el contacto del paso dura un poco más.
3. **Feliz** (7, 1,2 s): se agacha, despega con los brazos, pausa arriba con los brazos más altos, aterriza aplastándose y se recupera. La cabeza va siempre con el cuerpo. Gordito: mismo ritmo, sin salto.
4. **Saludando** (12, 1 s): las 4 poses de la V1 sostenidas y los intermedios rápidos; parpadeo de 60 ms.
5. **Escuchando** (16, 1,45 s): ondas rápidas que se sostienen y un asentimiento de 1 px al llegar la tercera.
6. **En la meta / se asoma** (12, 2 s): se queda más tiempo con la cabeza inclinada (ojitos de perrito).
7. **Escaneando** (8, 1,6 s): la lupa va derecha, con el mango recto bajo el centro del lente; la misma mano la lleva en arco de un ojo al otro, los ojos la siguen y un brillo recorre el vidrio.
8. **Pensando** (12, 2,3 s): golpecitos en la barbilla, la cabeza se inclina y aparece un globo de texto ovalado (colita, globo chico, globo) con los tres puntos suspensivos saliendo uno a uno.
9. **Durmiendo** (8, 3 s): respiración lenta con pausas, la cabeza cabecea tarde, la boca se abre al inhalar y las Z suben en zigzag.
10. **Preocupado** (24, 3,4 s): manitos juntas que se frotan en vaivén, cejas que suben al mirar a un lado, parpadeo con ojos entrecerrados y una gota que nace chiquita, baja con gravedad y desaparece. Gordito: ojos redondos y brazos cortos como en la V1.
11. **Comiendo** (escena, 20, 2,9 s): mira la manzana, la sube en arco, «¡wow!» sostenido, «¡ñam!», mordisco con impacto, masticado con la cabeza y sonrisa final sostenida. Brillos con borde dorado oscuro.
12. **Lo anota** (escena, 10, 2,15 s): sube el sello antes de golpear, el golpe aplasta el cuerpo 1 px, la libreta se voltea pasando por un cuadro de canto y la muestra con una pausa larga.
13. **Meta cumplida** (escena, 4 + 4 cuadros): lo recibe, se agacha, sube la copa rápido y en el ciclo se queda arriba y baja rápido («¡sí! ¡sí!»).

**Decisiones para llevarla a la app (26 de diciembre de 2026):**
- **Gordito usa los tiempos propios de la V2** (en general 1,6 veces más lentos). Reemplaza la regla de la V1 de «misma velocidad por cuadro que el normal».
- **Salto de feliz:** el de `frameOffsetY` (más bajo que el de la V1); gordito no salta.
- **Pensando:** basta con el globo de la V2; el texto «Capi está pensando…» del indicador se quita.
- El zip duplicado (`assets/capi/_to_delete/capi-v2.zip`, igual a `v2/`) se borró.

### Ajustes del 27 de diciembre de 2026 (también en la V2)

**Gordito con cara tierna.** En todas sus animaciones gordito tiene ahora los ojos redondos y la sonrisa del normal. El cuerpo rellenito es lo que avisa que se pasó de la meta; la cara muestra cariño, nunca cansancio ni culpa. La gota de sudor queda solo en las de esfuerzo (caminando, feliz y meta cumplida).

**Sin retraso de cabeza.** La cabeza y el cuerpo se mueven siempre juntos (normal y gordito). Única excepción: el asentimiento de 1 px de Escuchando al llegar la tercera onda.

**Quieto con vida** (4 cuadros, 1,48 s): respira con cabeza y cuerpo juntos y las manitos se adelantan 1 px. En el manifiesto trae dos campos nuevos:
- `blinks`: parpadeo cada 3 a 6 s (`everyMs`); con probabilidad `doubleChance` (20 %) es doble.
- `extras`: cada 8 a 15 s (`waitMs`) hace una acción corta elegida por `weight`, sin repetir la anterior (`noRepeat`). Son: se estira (peso 4), bostezo (3), guiño con brillo de la banda (3), saltito (3, con `frameOffsetY`), tararea (3) y la mariposa (1, la rara). Cada una dura entre 1 y 3 s.
- Parpadeos y acciones empiezan y terminan en el cuadro 1 de quieto: el código solo debe lanzarlos cuando quieto esté en ese cuadro.
- Gordito tiene el mismo ritmo y las mismas acciones.

**Nueva regla de gordito** (reemplaza `daysOver >= 3` en `capiMood.ts`). Se revisa con los días ya terminados (hoy no cuenta):

> Capi está gordito si en los últimos 7 días se pasó de la meta 5 o más veces **y** ayer también se pasó.

- Pasarse = superar la meta en más de un 10 %.
- Un día sin registros no cuenta ni como bueno ni como malo.
- Un día bueno lo devuelve a normal al día siguiente; al volver, celebra con Feliz.

| Últimos 7 días (✗ se pasó, ✓ bien; el último es ayer) | Resultado |
|---|---|
| ✗ ✗ ✓ ✗ ✗ ✓ ✗ | Gordito: 5 pasados y ayer se pasó. |
| ✗ ✗ ✗ ✗ ✗ ✗ ✓ | Normal: ayer fue bueno. |
| ✗ ✓ ✗ ✓ ✗ ✓ ✗ | Normal: solo 4 de 7. |

## Versión 2b (27 de diciembre de 2026)

Arte nuevo sobre la V2 (`capi-v2b.zip`, ya en `mobile/assets/capi/v2/`; el quieto anterior se borró en el cierre del 28 de diciembre).

- **Quieto vivo:** respiración de 4 cuadros (1,48 s; gordito igual de rápido). Parpadea al azar cada 3–6 s (2 de cada 10, doble) y cada 8–15 s hace una acción corta por peso y sin repetir la anterior: se estira (4), bosteza (3), se pone la banda (3), salta (3), tararea (3) y la mariposa (1). Todo empieza y termina en el cuadro 1 de quieto, así que solo arranca ahí; mientras tanto la respiración espera.
- **Gordito tierno:** la cara del normal en todas las animaciones, sin retraso de cabeza (salvo el asentimiento de escuchando) y la gota de sudor solo en esfuerzo. También cambiaron cuadros del normal en caminando, durmiendo y meta cumplida.
- **Regla de gordito nueva:** de los últimos 7 días terminados, se pasó en 5 o más **y** el último día con comidas también. Pasarse = comer más de un 10 % sobre la meta. Un día sin comidas no cuenta. Un día bueno lo devuelve a normal al día siguiente, con un saltito de feliz (se guarda en el teléfono si estaba gordito).

**Decisiones (27 de diciembre de 2026):**
- Se respeta el arte: el salto de quieto también sube en gordito (feliz gordito sigue sin salto, así viene en el arte). Con «reducir movimiento», el salto se hace sin despegarse del piso, como feliz.
- **Solo lo comido** cuenta para pasarse, no lo neto: la meta ya incluye la actividad del perfil (FAO/OMS/ONU 2004: el nivel de actividad suma trabajo y tiempo libre) y las calorías del ejercicio son la estimación menos precisa (relojes y pulseras: 10–40 % de error). El 10 % es el margen de la fórmula de la meta (Mifflin-St Jeor acierta dentro de ±10 % en cerca de 4 de cada 5 adultos, Frankenfield 2005). La ventana de 7 días va con que el balance de energía se ve por semana, no por día (Hall 2011).
- Pendiente aparte: el «Quedan…» de la app resta el ejercicio aunque la meta ya incluye la actividad (posible doble conteo). Revisarlo en su propia fase para que Capi y los números vuelvan a coincidir.

### Ajustes del 28 de diciembre de 2026 (revisados en el teléfono)

- **Ritmo de quieto más tranquilo** (`CAPI_IDLE_PACE` en `mobile/src/utils/capiMood.ts`; el `manifest.json` no se toca): parpadea cada 4–8 s; la primera acción sale a los 20–30 s y las siguientes cada 35–60 s. Pesos: se estira 3, tararea 3, banda 3, salta 2, mariposa 1. El bostezo ya no sale al azar: avisa que se va a dormir, 30 s antes (de noche, a los 15 s). Cada toque de la pantalla vuelve a empezar la cuenta. En 3 min sin tocar salen unas 3 acciones, luego el bostezo y se duerme.
- **Sin parpadeo vacío al cambiar:** en Android, armar un dibujo nuevo dejaba un instante sin Capi. Ahora lo que puede salir ya está montado y escondido: en quieto, los parpadeos, la próxima acción y el bostezo; en la barra, quieto, saluda y camina. Cuando Capi sale al centro (comer, anotar, cargando), el de la barra se esconde y espera en vez de desmontarse.
- **Se acepta así:** al terminar de saludar, el brazo baja de golpe a quieto (ningún cuadro de saluda lo baja). Más adelante se verá si se pide ese arte. En el arte, estira y salto empiezan en el cuadro 3 de quieto (no en el 1); en el teléfono no se nota.

## Versión 2 (bloqueada el 28 de diciembre de 2026)

La V2, con los cambios de la V2b y los ajustes de arriba, es la referencia oficial de Capi. Sus archivos están en `mobile/assets/capi/v2/` con su `manifest.json`. No se edita: los cambios nuevos van a una versión siguiente.

- `scripts/capi-pixels.mjs` lee `v2/manifest.json` y, para lo que la V2 no trae (corredor, asomo, burbujas, prioridad), `v1/manifest.json`. Por eso ese archivo se queda. Los cuadros de la V1 (`v1/normal/`, `v1/gordito/`, 118 archivos) y `assets/capi/_to_delete/` se borraron el 28 de diciembre; siguen en el historial de git.
- `scripts/capi-splash-android.mjs` toma el primer cuadro de saluda de `v2/` (mismos píxeles que el de la V1: el ícono no cambió).
- El menú de prueba (mantener presionado a Capi) se quitó en el cierre.
- Pendiente aparte: el doble conteo del ejercicio en «Quedan…» (ver la V2b).
