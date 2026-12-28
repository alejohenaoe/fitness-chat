// Fase C.3: los momentos de Capi después de un registro y Capi grande sin datos (maqueta + capi.md).
// - <CapiLeadAndCelebration>: comer en el centro, correr cruzando la pantalla y la celebración grande.
//   Va en app/(tabs)/_layout.tsx, encima de todo (también de la barra).
// - <CapiPill>: la celebración pequeña, justo encima del campo del chat (en hoy.tsx).
// - <CapiStage>: Capi grande en el centro de Hoy sin datos, y su vuelo a la barra.
import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import { AccessibilityInfo, Keyboard, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import Animated, {
  Easing, FadeIn, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat,
  withSequence, withTiming,
} from 'react-native-reanimated';
import { selectGordo, useCapi } from '../../stores/useCapi';
import { NOTE_TEXT } from '../../utils/capiCelebration';
import { useColors } from '../../context/ThemeContext';
import { CAPI_RUNNER } from './frames';
import { Capi, CapiRunner, CapiSceneView, capiSize } from './Capi';
import { useCapiBubbleColors } from './bubbleColors';

/** Tamaños de la maqueta (ancho de Capi en puntos; las escenas son más anchas por el objeto a su derecha). */
const EAT_W = 120.2;
const CELEBRATION_W = 138.8;
const PILL_CAPI_W = 46.2;
const STAGE_W = 92.5;
const BAR_CAPI_W = 46;
const RUNNER_H = 122;
/** Dónde salen comer y correr: al 40 % del alto de la pantalla (maqueta). */
const LEAD_TOP = 0.4;
const FLY_MS = 950;

// ── Comer y correr ─────────────────────────────────────────────────────────

/** La escena terminó: sigue la celebración (useCapi.finishLead). */
const finishLead = () => useCapi.getState().finishLead();

function Eating({ gordo }: { gordo: boolean }) {
  const { height } = useWindowDimensions();
  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      pointerEvents="none"
      accessibilityLabel={gordo ? 'Capi está comiendo pizza: comida registrada' : 'Capi está comiendo: comida registrada'}
      style={{ position: 'absolute', left: 0, right: 0, top: Math.round(height * LEAD_TOP), alignItems: 'center' }}
    >
      {/* Saca la manzana, la presume, la muerde y mastica, una sola vez (V2: 2,9 s; gordito 4,7 s, con pizza). */}
      <CapiSceneView scene="comer" gordo={gordo} width={EAT_W} onDone={finishLead} />
    </Animated.View>
  );
}

/**
 * Comida con la meta ya cumplida: Capi sostiene la libreta, le pone el sello y la voltea para
 * mostrar el chulito (V2: 2,15 s; gordito 3,44 s; una vez). Sin celebración: solo el texto debajo.
 */
function Noting({ gordo }: { gordo: boolean }) {
  const { height } = useWindowDimensions();
  const colors = useCapiBubbleColors();
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(NOTE_TEXT);
  }, []);
  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      pointerEvents="none"
      accessibilityLabel={`Capi lo anota en su libreta. ${NOTE_TEXT}`}
      style={{ position: 'absolute', left: 0, right: 0, top: Math.round(height * LEAD_TOP), alignItems: 'center', gap: 10 }}
    >
      <CapiSceneView scene="anota" gordo={gordo} width={EAT_W} onDone={finishLead} />
      <View className="rounded-full" style={{ paddingHorizontal: 16, paddingVertical: 7, backgroundColor: colors.bg, borderColor: colors.border, borderWidth: 1 }}>
        <Text className="font-sans-semibold text-[14px]" style={{ color: colors.text }}>{NOTE_TEXT}</Text>
      </View>
    </Animated.View>
  );
}

/** Línea punteada del suelo (los bordes punteados de un solo lado no funcionan en iOS). */
function Ground({ color }: { color: string }) {
  const { width } = useWindowDimensions();
  const dashes = Math.ceil(width / 10);
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 4, height: 2, flexDirection: 'row', overflow: 'hidden' }}>
      {Array.from({ length: dashes }, (_, i) => (
        <View key={i} style={{ width: 6, height: 2, marginRight: 4, backgroundColor: color }} />
      ))}
    </View>
  );
}

function Running({ gordo }: { gordo: boolean }) {
  const { width, height } = useWindowDimensions();
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const runner = CAPI_RUNNER[gordo ? 'gordo' : 'normal'];
  const runnerW = (RUNNER_H * runner.w) / runner.h;
  const x = useSharedValue(-runnerW - 6);

  useEffect(() => {
    if (reduceMotion) {
      x.value = (width - runnerW) / 2;
      return;
    }
    x.value = withTiming(width + 6, { duration: runner.crossMs, easing: Easing.linear });
    return () => cancelAnimation(x);
  }, [reduceMotion, width, runnerW, runner.crossMs, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      pointerEvents="none"
      accessibilityLabel="Capi corriendo: ejercicio registrado"
      style={{ position: 'absolute', left: 0, right: 0, top: Math.round(height * LEAD_TOP), height: 130, overflow: 'hidden' }}
    >
      <Ground color={colors.line} />
      <Animated.View style={[{ position: 'absolute', left: 0, bottom: 2 }, style]}>
        <CapiRunner height={RUNNER_H} gordo={gordo} />
      </Animated.View>
    </View>
  );
}

// ── Confeti ────────────────────────────────────────────────────────────────

/** Los 22 papelitos de la maqueta: posición (% del ancho), tamaño, color, duración y desfase (s). */
const CONFETTI: [number, number, number, string, number, number][] = [
  [32, 8, 6, '#FFFFFF', 2.0, 0.31], [10, 6, 8, '#237A84', 2.52, 1.6], [9, 8, 8, '#E8664A', 2.38, 1.65],
  [35, 8, 6, '#FFFFFF', 2.41, 1.6], [26, 8, 8, '#E8664A', 2.23, 1.46], [49, 6, 8, '#FFFFFF', 1.99, 0.5],
  [33, 10, 8, '#C6F432', 2.54, 1.64], [72, 8, 6, '#E8664A', 2.17, 1.76], [67, 8, 8, '#E3A21A', 2.2, 0.86],
  [22, 8, 8, '#E8664A', 2.41, 0.09], [7, 10, 8, '#237A84', 2.13, 0.94], [45, 8, 6, '#C6F432', 2.01, 0.41],
  [82, 10, 8, '#9CC41F', 1.96, 1.49], [43, 8, 8, '#C6F432', 2.44, 1.42], [37, 8, 6, '#E8664A', 2.53, 0.58],
  [5, 6, 8, '#FFFFFF', 1.68, 1.93], [38, 8, 6, '#E8664A', 1.89, 1.93], [85, 10, 6, '#E8664A', 2.22, 1.79],
  [39, 8, 8, '#E3A21A', 2.2, 0.32], [75, 6, 8, '#C6F432', 2.05, 0.73], [48, 8, 6, '#E3A21A', 2.58, 0.85],
  [28, 6, 6, '#C6F432', 1.66, 0.34],
];
/** La maqueta cae a saltos (24 pasos), como pixel art. */
const STEPS = 24;

function Piece({ left, w, h, color, dur, lag, fall }: { left: number; w: number; h: number; color: string; dur: number; lag: number; fall: number }) {
  const ms = dur * 1000;
  const start = (lag % dur) / dur;
  const p = useSharedValue(start);
  useEffect(() => {
    p.value = withSequence(
      withTiming(1, { duration: (1 - start) * ms, easing: Easing.linear }),
      withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: ms, easing: Easing.linear })), -1),
    );
    return () => cancelAnimation(p);
  }, [ms, start, p]);
  const style = useAnimatedStyle(() => {
    const t = Math.floor(p.value * STEPS) / STEPS;
    return { transform: [{ translateY: -40 + t * fall }, { rotate: `${t * 540}deg` }] };
  });
  return <Animated.View style={[{ position: 'absolute', top: 0, left: `${left}%`, width: w, height: h, backgroundColor: color }, style]} />;
}

function Confetti() {
  const { height } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {CONFETTI.map(([left, w, h, color, dur, lag], i) => (
        <Piece key={i} left={left} w={w} h={h} color={color} dur={dur} lag={lag} fall={height + 80} />
      ))}
    </View>
  );
}

// ── Celebración grande ─────────────────────────────────────────────────────

function BigCelebration({ gordo }: { gordo: boolean }) {
  const c = useCapi((s) => s.celebration);
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const fade = useSharedValue(1);
  const lift = useSharedValue(0);
  const caption = c?.caption ?? '';
  const plus = c?.plus ?? '';
  const rem = c?.rem ?? '';
  const leaving = c?.leaving ?? true;

  // Al salir, se anuncia y se cierra el teclado (en iPhone taparía la mitad de la celebración).
  useEffect(() => {
    if (!caption) return;
    Keyboard.dismiss();
    AccessibilityInfo.announceForAccessibility(`${caption} ${plus}. ${rem}.`);
  }, [caption, plus, rem]);

  // Al irse: se desvanece y Capi sube (maqueta: 0,5 s).
  useEffect(() => {
    if (!leaving) return;
    fade.value = withTiming(0, { duration: 500 });
    if (!reduceMotion) lift.value = withTiming(-60, { duration: 500, easing: Easing.bezier(0.5, 0, 0.75, 0) });
  }, [leaving, reduceMotion, fade, lift]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  if (!c) return null;
  const label = `${caption} ${plus}. ${rem}. Toca para seguir.`;

  return (
    <Animated.View entering={FadeIn.duration(350)} style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, fadeStyle]}>
      <Pressable
        onPress={() => useCapi.getState().closeCelebration()}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{ flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden' }}
      >
        {reduceMotion ? null : <Confetti />}
        <Text style={{ fontFamily: 'BarlowCondensed_700Bold', fontSize: 15, letterSpacing: 1.8, textTransform: 'uppercase', color: colors.ink }}>
          {c.caption}
        </Text>
        <Animated.View style={[{ marginTop: 6, marginBottom: 2 }, liftStyle]}>
          {/* Meta (V1): recibe y sube la copa una vez y luego salta con ella en ciclo; gordito sin saltar. */}
          {c.meta ? (
            <CapiSceneView scene="meta" gordo={gordo} width={CELEBRATION_W} />
          ) : (
            <Capi state="feliz" gordo={gordo} width={CELEBRATION_W} />
          )}
        </Animated.View>
        <Text style={{ fontFamily: 'BarlowCondensed_700Bold', fontSize: 60, lineHeight: 62, color: colors.ink }}>{c.plus}</Text>
        <Text style={{ fontFamily: 'Barlow_600SemiBold', fontSize: 16, color: colors.ink2 }}>{c.rem}</Text>
        <Text style={{ marginTop: 14, fontFamily: 'Barlow_400Regular', fontSize: 12.5, color: colors.muted }}>Toca para seguir</Text>
      </Pressable>
    </Animated.View>
  );
}

/** Comer, correr y la celebración grande. La pequeña la pinta <CapiPill /> en Hoy. */
export function CapiLeadAndCelebration() {
  const lead = useCapi((s) => s.lead);
  const leadKey = useCapi((s) => s.leadKey);
  const big = useCapi((s) => !!s.celebration?.big);
  const gordo = useCapi(selectGordo);
  return (
    <>
      {lead === 'eat' && <Eating key={leadKey} gordo={gordo} />}
      {lead === 'note' && <Noting key={leadKey} gordo={gordo} />}
      {lead === 'run' && <Running key={leadKey} gordo={gordo} />}
      {big && <BigCelebration gordo={gordo} />}
    </>
  );
}

// ── Celebración pequeña ────────────────────────────────────────────────────

/** La píldora «¡Registrado! +500 kcal», encima del campo del chat (maqueta: 2,8 s). */
export function CapiPill() {
  const c = useCapi((s) => (s.celebration && !s.celebration.big ? s.celebration : null));
  const gordo = useCapi(selectGordo);
  const reduceMotion = useReducedMotion();
  const y = useSharedValue(24);
  const opacity = useSharedValue(0);
  const shown = !!c;
  const leaving = !!c?.leaving;

  useEffect(() => {
    if (!shown) return;
    if (leaving) {
      // Al irse baja y se desvanece (maqueta: 0,4 s).
      y.value = withTiming(reduceMotion ? 0 : 90, { duration: 400, easing: Easing.in(Easing.ease) });
      opacity.value = withTiming(0, { duration: 400 });
      return;
    }
    y.value = reduceMotion ? 0 : 24;
    opacity.value = 0;
    y.value = withTiming(0, { duration: 300, easing: Easing.out(Easing.ease) });
    opacity.value = withTiming(1, { duration: 300 });
  }, [shown, leaving, reduceMotion, y, opacity]);

  useEffect(() => {
    if (c && !c.leaving) AccessibilityInfo.announceForAccessibility(`${c.caption} ${c.plus}. ${c.rem}.`);
  }, [c]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: y.value }] }));
  if (!c) return null;

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: '100%', marginBottom: 8, alignItems: 'center' }}>
      <Animated.View
        accessibilityLiveRegion="polite"
        className="flex-row items-end rounded-[22px] bg-night"
        style={[
          { gap: 12, minWidth: 290, paddingTop: 6, paddingRight: 22, paddingBottom: 10, paddingLeft: 12 },
          { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 15, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
          style,
        ]}
      >
        <Capi state="feliz" gordo={gordo} width={PILL_CAPI_W} />
        <View style={{ paddingBottom: 6 }}>
          <Text className="font-num-bold text-[12px] uppercase text-volt" style={{ letterSpacing: 1.2 }}>{c.caption}</Text>
          <Text className="font-num-bold text-[28px] leading-[28px] text-night-ink">{c.plus}</Text>
          <Text className="font-sans text-[12.5px] text-night-muted">{c.rem}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

// ── Capi grande sin datos ──────────────────────────────────────────────────

/**
 * Capi grande en el centro de Hoy cuando aún no hay mensajes. Al enviar el primero baja a su hueco
 * en la barra (0,95 s, maqueta). Con el teclado abierto la barra no se ve: se desvanece en vez de volar.
 */
export function CapiStage({ empty }: { empty: boolean }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const gordo = useCapi(selectGordo);
  const [visible, setVisible] = useState(empty);
  const [flying, setFlying] = useState(false);
  const capiRef = useRef<React.ElementRef<typeof View>>(null);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(1);
  const capiOpacity = useSharedValue(1);
  const textOpacity = useSharedValue(1);
  const wasEmpty = useRef(empty);

  // Mientras se ve (y Hoy está enfocada), el hueco de la barra queda vacío.
  useFocusEffect(
    useCallback(() => {
      useCapi.getState().setStageShown(visible);
      return () => useCapi.getState().setStageShown(false);
    }, [visible]),
  );

  useEffect(() => {
    if (empty && !wasEmpty.current) {
      // Volvió a quedar vacío (otro día o se borró todo).
      tx.value = 0;
      ty.value = 0;
      scale.value = 1;
      capiOpacity.value = 1;
      textOpacity.value = 1;
      setVisible(true);
    } else if (!empty && wasEmpty.current) {
      // Primer mensaje: volar a la barra.
      setFlying(true);
      textOpacity.value = withTiming(0, { duration: 250 });
      const done = () => {
        setFlying(false);
        setVisible(false);
      };
      if (reduceMotion || Keyboard.isVisible()) {
        capiOpacity.value = withTiming(0, { duration: 250 });
        const t = setTimeout(done, 250);
        wasEmpty.current = empty;
        return () => clearTimeout(t);
      }
      capiRef.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
        const bar = capiSize(BAR_CAPI_W);
        const toX = width / 2;
        const toY = height - Math.max(insets.bottom, 6) - bar.height / 2;
        const ease = Easing.bezier(0.55, 0, 0.25, 1);
        tx.value = withTiming(toX - (x + w / 2), { duration: FLY_MS, easing: ease });
        ty.value = withTiming(toY - (y + h / 2), { duration: FLY_MS, easing: ease });
        scale.value = withTiming(bar.width / w, { duration: FLY_MS, easing: ease });
      });
      const t = setTimeout(done, FLY_MS);
      wasEmpty.current = empty;
      return () => clearTimeout(t);
    }
    wasEmpty.current = empty;
  }, [empty, reduceMotion, width, height, insets.bottom, tx, ty, scale, capiOpacity, textOpacity]);

  const capiStyle = useAnimatedStyle(() => ({
    opacity: capiOpacity.value,
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));
  const textStyle = useAnimatedStyle(() => ({ opacity: textOpacity.value }));

  if (!visible && !flying) return null;

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 24, right: 24, top: Math.round(height * 0.3), alignItems: 'center', gap: 10 }}
    >
      <Animated.View ref={capiRef} style={capiStyle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Capi state="quieto" gordo={gordo} width={STAGE_W} />
      </Animated.View>
      <Animated.View style={[{ alignItems: 'center', gap: 8 }, textStyle]}>
        <Text style={{ maxWidth: 300, textAlign: 'center', fontSize: 15, lineHeight: 22, color: colors.ink2, fontFamily: 'Barlow_400Regular' }}>
          Cuéntame qué comiste o qué ejercicio hiciste, escribiendo o con el micrófono.
        </Text>
        <Text style={{ maxWidth: 320, textAlign: 'center', fontSize: 13, lineHeight: 19.5, color: colors.muted, fontFamily: 'Barlow_400Regular' }}>
          Por ejemplo: «Almorcé pechuga de pollo a la plancha con quinoa y vegetales salteados».
        </Text>
      </Animated.View>
    </View>
  );
}

// ── Pantallas de carga ─────────────────────────────────────────────────────

/** Espera antes de mostrar a Capi cargando: si los datos llegan antes, no aparece ni parpadea. */
const LOADING_DELAY_MS = 300;

/**
 * Capi caminando mientras carga Progreso, Diario o un día (maqueta: reemplaza a los bloques grises).
 * Mientras se ve, el hueco de la barra queda vacío para que no haya dos Capis.
 */
export function CapiLoading({ text }: { text: string }) {
  const colors = useColors();
  const gordo = useCapi(selectGordo);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), LOADING_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  // Solo quien puso el aviso lo quita (otra pantalla puede tener a su propio Capi en el centro).
  const owns = useRef(false);
  useFocusEffect(
    useCallback(() => {
      useCapi.getState().setStageShown(visible);
      owns.current = visible;
      return () => {
        if (owns.current) useCapi.getState().setStageShown(false);
        owns.current = false;
      };
    }, [visible]),
  );

  // Al desmontarse (llegaron los datos), Capi vuelve a la barra.
  useEffect(
    () => () => {
      if (owns.current) useCapi.getState().setStageShown(false);
    },
    [],
  );

  if (!visible) return null;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={text} style={{ alignItems: 'center', gap: 10, paddingTop: 48 }}>
      <Capi state="camina" gordo={gordo} width={STAGE_W} />
      <Text style={{ fontSize: 15, color: colors.ink2, fontFamily: 'Barlow_400Regular' }}>{text}</Text>
    </View>
  );
}
