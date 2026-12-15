import { View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withDelay,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import { useEffect } from 'react';

/** Con "reducir movimiento" los puntos no saltan: solo se atenúan. */
function Dot({ delay }: { delay: number }) {
  const reduceMotion = useReducedMotion();
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    const loop = (to: number, duration: number) =>
      withDelay(delay, withRepeat(withTiming(to, { duration, easing: Easing.inOut(Easing.ease) }), -1, true));
    if (reduceMotion) opacity.value = loop(0.3, 500);
    else translateY.value = loop(-5, 300);
  }, [delay, translateY, opacity, reduceMotion]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: translateY.value }] }));

  return <Animated.View style={style} className="h-2 w-2 rounded-full bg-muted mx-[3px]" />;
}

export function TypingIndicator() {
  return (
    <View
      className="flex-row items-end py-1 px-1"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="FitnessChat está respondiendo"
    >
      <Dot delay={0} />
      <Dot delay={200} />
      <Dot delay={400} />
    </View>
  );
}
