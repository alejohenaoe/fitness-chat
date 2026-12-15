import { useRef, useState, useMemo, useEffect } from 'react';
import { View, Text, ScrollView, KeyboardAvoidingView, Platform, Keyboard } from 'react-native';
import type React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '../../src/stores/useAppStore';
import { useChat } from '../../src/hooks/useChat';
import { DayScore } from '../../src/components/chat/DayScore';
import { ChatMessage } from '../../src/components/chat/ChatMessage';
import { TypingIndicator } from '../../src/components/chat/TypingIndicator';
import { ChatInput } from '../../src/components/chat/ChatInput';
import { remainingByMessage } from '../../src/utils/remaining';
import { targetsOf } from '../../src/utils/targets';
import { formatDayLabel } from '../../src/utils/format';
import type { InputMode } from '../../src/components/chat/constants';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { Skeleton, SkeletonBlock } from '../../src/components/Skeleton';
import { useOnline } from '../../src/services/network';
import { useAndroidBack } from '../../src/hooks/useAndroidBack';
import { showToast } from '../../src/stores/useToast';

export default function HoyScreen() {
  const { sendMessage, sendScan, messages, isTyping } = useChat();
  const { todayMeals, todayExercises, user, todayLoading } = useAppStore();
  const online = useOnline();
  const [inputMode, setInputMode] = useState<InputMode>('register');
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const lastBack = useRef(0);

  // Android: en Hoy, el primer atrás avisa y el segundo (antes de 2 s) sale de la app.
  useAndroidBack(() => {
    const now = Date.now();
    if (now - lastBack.current < 2000) return false;
    lastBack.current = now;
    showToast('Toca atrás otra vez para salir de la app');
    return true;
  });

  const target = targetsOf(user?.profile).kcal;
  const remaining = useMemo(
    () => remainingByMessage(messages, todayMeals, todayExercises, target),
    [messages, todayMeals, todayExercises, target],
  );

  const firstDate = messages[0]?.created_at ? new Date(messages[0].created_at) : new Date();

  const scrollToBottom = (animated = true) =>
    scrollRef.current?.scrollToEnd({ animated });

  // Opción A: scroll al fondo cuando el teclado aparece
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => scrollToBottom());
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <OfflineBanner />
      <DayScore />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollToBottom(false)}
          onLayout={() => scrollToBottom(false)}
        >
          {/* Day label */}
          <Text className="self-center font-num text-xs uppercase text-muted mb-2">
            {formatDayLabel(firstDate)}
          </Text>

          {/* Loading: la conversación de hoy aún no llega */}
          {messages.length === 0 && todayLoading && (
            <Skeleton>
              <View className="items-end">
                <SkeletonBlock height={44} width="62%" radius={18} />
              </View>
              <SkeletonBlock height={90} width="85%" radius={14} />
            </Skeleton>
          )}

          {/* Empty state */}
          {messages.length === 0 && !todayLoading && (
            <View className="items-center py-6 px-4">
              <Text className="text-center text-ink-2 max-w-[30ch] leading-[1.5]">
                Cuéntame qué comiste o qué ejercicio hiciste, escribiendo o con el micrófono.
              </Text>
              <Text className="mt-2 text-center text-[13px] text-muted max-w-[32ch] leading-[1.5]">
                Por ejemplo: «Almorcé pechuga de pollo a la plancha con quinoa y vegetales salteados».
              </Text>
            </View>
          )}

          {/* Messages */}
          {messages.map((m, i) => (
            <View key={m.id ?? `tmp-${i}`} className="mb-3.5">
              <ChatMessage
                message={m}
                remaining={m.id != null ? remaining.get(m.id) : undefined}
              />
            </View>
          ))}

          {/* Typing indicator */}
          {isTyping && (
            <View className="mb-3.5">
              <TypingIndicator />
            </View>
          )}
        </ScrollView>

        {/* Input */}
        <View className="border-t border-line bg-paper px-2.5 pb-2 pt-2">
          <ChatInput
            onSend={(value) => sendMessage(value, inputMode)}
            onScan={sendScan}
            disabled={isTyping || !online}
            mode={inputMode}
            onModeChange={setInputMode}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
