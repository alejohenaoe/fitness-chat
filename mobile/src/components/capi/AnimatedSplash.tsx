// Fase C.5: la pantalla de inicio animada. Empieza idéntica a la nativa (app.json, plugin
// expo-splash-screen, sobre #16181D) y, al soltar la nativa, Capi empieza a saludar en el mismo lugar.
// Cuando la app está lista (y Capi saludó al menos una vez), se desvanece.
// - iPhone: la nativa es splash-icon.png (Capi + «FITNESSCHAT») a 240 pt de ancho, centrada.
// - Android 12+: el sistema recorta la imagen en un círculo, así que la nativa es solo Capi
//   (splash-icon-android.png, 400 × 400, a 192 dp: el diámetro del círculo). Aquí «FITNESSCHAT»
//   aparece debajo mientras Capi saluda.
import { useEffect, useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { CAPI_STATES } from './frames';

// La nativa se queda hasta que esta pantalla esté pintada (se llama en el ámbito global, como pide Expo).
SplashScreen.preventAutoHideAsync().catch(() => {});

/** Igual que en app.json (plugin expo-splash-screen). */
const BACKGROUND = '#16181D';
const IMAGE_W = 240;
/** splash-icon.png mide 510 × 470; el primer cuadro de «saluda» (296 × 320, 8×) está en x = 107, y = 0. */
const SPLASH = { w: 510, h: 470, capiX: 107, capiY: 0, capiW: 296, capiH: 320 };
/** «FITNESSCHAT» dentro de splash-icon.png: filas 377 a 446. */
const WORDMARK = { y: 377, h: 70 };
/** Android: splash-icon-android.png (400 × 400, cuadro centrado) a 192 dp (scripts/capi-splash-android.mjs). */
const ANDROID = { canvas: 400, imageWidth: 192 };
const SCALE = Platform.OS === 'android' ? ANDROID.imageWidth / ANDROID.canvas : IMAGE_W / SPLASH.w;
const SALUDA = CAPI_STATES.normal.saluda;
const FADE_MS = 300;
/** Si el servidor tarda (p. ej. Vercel despertando), la app sigue con su propia carga. */
const MAX_WAIT_MS = 4000;

export function AnimatedSplash({ ready }: { ready: boolean }) {
  const [frame, setFrame] = useState(0);
  const [waved, setWaved] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [done, setDone] = useState(false);
  const opacity = useSharedValue(1);
  const wordmark = useSharedValue(Platform.OS === 'android' ? 0 : 1);
  const hidden = useRef(false);

  // Capi saluda: los cuadros de «saluda» en bucle, cada uno con su duración (V2: frameMs).
  useEffect(() => {
    const t = setTimeout(() => setFrame((f) => (f + 1) % SALUDA.frames.length), SALUDA.frameMs[frame]);
    return () => clearTimeout(t);
  }, [frame]);

  // Tras un ciclo completo ya puede irse.
  useEffect(() => {
    const t = setTimeout(() => setWaved(true), SALUDA.durationMs);
    const max = setTimeout(() => setTimedOut(true), MAX_WAIT_MS);
    return () => {
      clearTimeout(t);
      clearTimeout(max);
    };
  }, []);

  const leaving = waved && (ready || timedOut);
  useEffect(() => {
    if (!leaving) return;
    opacity.value = withTiming(0, { duration: FADE_MS });
    const t = setTimeout(() => setDone(true), FADE_MS);
    return () => clearTimeout(t);
  }, [leaving, opacity]);

  // Android: «FITNESSCHAT» aparece debajo de Capi (en la nativa no cabe en el círculo).
  useEffect(() => {
    if (Platform.OS === 'android') wordmark.value = withTiming(1, { duration: 400 });
  }, [wordmark]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const wordmarkStyle = useAnimatedStyle(() => ({ opacity: wordmark.value }));
  if (done) return null;

  const capiW = SPLASH.capiW * SCALE;
  const capiH = SPLASH.capiH * SCALE;
  // El cuadro de Capi va donde lo dejó la nativa: en iPhone, dentro de splash-icon.png; en Android,
  // centrado en la pantalla (el centro del lienzo de 400 es el centro del cuadro).
  const capi = {
    position: 'absolute' as const,
    left: SPLASH.capiX * SCALE,
    top: SPLASH.capiY * SCALE,
    width: capiW,
    height: capiH,
  };
  const art = { width: SPLASH.w * SCALE, height: SPLASH.h * SCALE };
  // El dibujo entero (Capi + letras) se mueve para que Capi quede en el centro exacto de la pantalla.
  const androidShift = Platform.OS === 'android' ? { marginTop: art.height - capiH } : null;

  return (
    <Animated.View
      pointerEvents={leaving ? 'none' : 'auto'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // Cuando ya está pintada, se suelta la nativa (idéntica): el cambio no se nota.
      onLayout={() => {
        if (hidden.current) return;
        hidden.current = true;
        SplashScreen.hide();
      }}
      style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: BACKGROUND, alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <StatusBar style="light" />
      <View style={[art, androidShift]}>
        {Platform.OS === 'android' ? (
          // Solo las letras de splash-icon.png (Capi se pinta encima con sus cuadros).
          <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: WORDMARK.y * SCALE, height: WORDMARK.h * SCALE, overflow: 'hidden' }, wordmarkStyle]}>
            <Image source={require('../../../assets/capi/brand/splash-icon.png')} fadeDuration={0} style={{ position: 'absolute', top: -WORDMARK.y * SCALE, ...art }} />
          </Animated.View>
        ) : (
          <>
            <Image source={require('../../../assets/capi/brand/splash-icon.png')} fadeDuration={0} style={art} />
            {/* Se tapa el Capi fijo y encima saluda el animado (mismo tamaño y mismo suavizado que la nativa). */}
            <View style={[capi, { backgroundColor: BACKGROUND }]} />
          </>
        )}
        {SALUDA.frames.map((src, i) => (
          <Image key={i} source={src} fadeDuration={0} style={[capi, { opacity: i === frame ? 1 : 0 }]} />
        ))}
      </View>
    </Animated.View>
  );
}
