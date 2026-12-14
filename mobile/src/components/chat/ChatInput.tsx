import { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, Pressable, Platform, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type React from 'react';
import type { AxiosError } from 'axios';
import api from '../../services/api';
import { useVoiceRecorder, MAX_RECORDING_SECONDS, type VoiceError } from '../../hooks/useVoiceRecorder';
import type { InputMode } from './constants';
import { PLACEHOLDERS } from './constants';

const MODES: { key: InputMode; label: string }[] = [
  { key: 'register', label: 'Registrar' },
  { key: 'ask', label: 'Preguntar' },
];

const VOICE_ERRORS: Record<VoiceError, string> = {
  denied: 'El micrófono está bloqueado. Ve a Ajustes › FitnessChat › Micrófono y actívalo.',
  empty: 'No se escuchó nada. Acércate al micrófono e intenta de nuevo.',
  limit: 'Se alcanzó el límite de notas de voz. Intenta en unos minutos o escribe tu mensaje.',
  failed: 'No se pudo transcribir el audio. Intenta de nuevo o escribe tu mensaje.',
};

const MAX_INPUT_HEIGHT = 120;

const formatClock = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function PulsingDot() {
  const anim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 0.3, duration: 600, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    ).start();
    return () => anim.stopAnimation();
  }, [anim]);
  return (
    <Animated.View
      style={{
        opacity: anim,
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: '#C2412D',
      }}
    />
  );
}

export function ChatInput({
  onSend,
  disabled,
  mode,
  onModeChange,
}: {
  onSend: (value: string) => void;
  disabled?: boolean;
  mode: InputMode;
  onModeChange: (mode: InputMode) => void;
}) {
  const [value, setValue] = useState('');
  const [inputHeight, setInputHeight] = useState(40);
  const [transcribing, setTranscribing] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const transcribe = async (uri: string) => {
    setTranscribing(true);
    try {
      const form = new FormData();
      form.append('audio', { uri, type: 'audio/x-m4a', name: 'nota.m4a' } as unknown as Blob);
      const { data } = await api.post('/chat/transcribe/', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 30000,
      });
      setValue((v) => (v.trim() ? `${v.trim()} ${data.text}` : data.text));
      setReviewing(true);
    } catch (e) {
      const status = (e as AxiosError)?.response?.status;
      voice.setError(status === 422 ? 'empty' : status === 429 ? 'limit' : 'failed');
    } finally {
      setTranscribing(false);
    }
  };

  const voice = useVoiceRecorder(transcribe);

  // Clear reviewing state when input is emptied.
  useEffect(() => {
    if (!value.trim()) setReviewing(false);
  }, [value]);

  const hasText = value.trim().length > 0;

  const send = () => {
    if (!hasText || disabled) return;
    onSend(value.trim());
    setValue('');
    setInputHeight(40);
    setReviewing(false);
  };

  // ── Recording UI ──────────────────────────────────────────────────────────
  if (voice.recording) {
    return (
      <View>
        <View
          className="flex-row items-center gap-1.5 rounded-[24px] border border-line bg-card"
          style={{ paddingHorizontal: 5, paddingVertical: 5 }}
        >
          <Pressable
            onPress={voice.cancel}
            className="h-10 w-10 rounded-full items-center justify-center"
          >
            <Text style={{ color: '#C2412D', fontSize: 20, fontWeight: '600' }}>✕</Text>
          </Pressable>

          <PulsingDot />

          {/* Waveform */}
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-evenly',
              height: 32,
              overflow: 'hidden',
            }}
          >
            {voice.levels.map((l, i) => (
              <View
                key={i}
                style={{
                  width: 3,
                  height: Math.max(3, Math.round(3 + l * 25)),
                  backgroundColor: '#16181D',
                  opacity: 0.35 + 0.65 * (i / voice.levels.length),
                  borderRadius: 3,
                }}
              />
            ))}
          </View>

          {/* Timer */}
          <Text
            style={{ fontFamily: 'BarlowCondensed_600SemiBold', fontSize: 17, color: '#16181D', width: 38, textAlign: 'right' }}
          >
            {formatClock(voice.seconds)}
          </Text>

          <Pressable
            onPress={voice.stop}
            className="h-10 w-10 rounded-full bg-volt items-center justify-center"
          >
            <Text style={{ color: '#16181D', fontSize: 18, fontWeight: '700' }}>✓</Text>
          </Pressable>
        </View>

        <Text className="mt-[5px] text-center text-[11.5px] text-muted">
          Se detiene solo al llegar a {formatClock(MAX_RECORDING_SECONDS)}
        </Text>
      </View>
    );
  }

  // ── Notice banner (error or review) ──────────────────────────────────────
  const notice = voice.error
    ? { bg: '#FBE3DD', textColor: '#7A2414', text: VOICE_ERRORS[voice.error] }
    : reviewing
      ? { bg: '#EEF9C8', textColor: '#3D5200', text: 'Revisa el texto antes de enviarlo' }
      : null;

  return (
    <View>
      {/* Notice banner */}
      {notice && (
        <View
          style={{
            backgroundColor: notice.bg,
            borderRadius: 10,
            paddingHorizontal: 10,
            paddingVertical: 6,
            marginBottom: 6,
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 6,
          }}
        >
          <Text style={{ flex: 1, fontSize: 12, color: notice.textColor, lineHeight: 17 }}>
            {notice.text}
          </Text>
          {voice.error && (
            <Pressable onPress={() => voice.setError(null)} className="p-0.5 -m-0.5">
              <Text style={{ color: notice.textColor, fontSize: 14, fontWeight: '600' }}>✕</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Mode toggle — hidden while transcribing */}
      {!transcribing && (
        <View className="mb-1.5 ml-1 flex-row self-start rounded-full bg-line-2 p-0.5">
          {MODES.map((m) => (
            <Pressable
              key={m.key}
              onPress={() => onModeChange(m.key)}
              className="rounded-full px-2.5 py-[3px]"
              style={{ backgroundColor: mode === m.key ? '#FFFFFF' : 'transparent' }}
            >
              <Text
                className="text-xs font-semibold leading-[1.4]"
                style={{ color: mode === m.key ? '#16181D' : '#76756E', fontFamily: 'Barlow_600SemiBold' }}
              >
                {m.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {/* Input row */}
      <View
        className="flex-row items-center gap-1.5 rounded-[24px] border border-line bg-card"
        style={{ paddingHorizontal: 5, paddingVertical: 5 }}
      >
        {transcribing ? (
          <View
            style={{ flex: 1, height: 40, alignItems: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 8 }}
          >
            <View
              style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2.5, borderColor: '#E2DFD6', borderTopColor: '#16181D' }}
            />
            <Text style={{ color: '#76756E', fontSize: 16, fontFamily: 'Barlow_400Regular' }}>
              Transcribiendo…
            </Text>
          </View>
        ) : (
          <TextInput
            ref={inputRef}
            multiline
            value={value}
            onChangeText={(t) => {
              setValue(t);
              if (voice.error) voice.setError(null);
            }}
            placeholder={PLACEHOLDERS[mode]}
            placeholderTextColor="#76756E"
            onContentSizeChange={(e) => {
              const h = Math.min(e.nativeEvent.contentSize.height, MAX_INPUT_HEIGHT);
              setInputHeight(Math.max(40, h));
            }}
            style={{
              flex: 1,
              height: inputHeight,
              paddingHorizontal: 8,
              paddingTop: Platform.OS === 'ios' ? 10 : 8,
              paddingBottom: Platform.OS === 'ios' ? 10 : 8,
              fontSize: 16,
              lineHeight: 22,
              color: '#16181D',
              fontFamily: 'Barlow_400Regular',
            }}
            returnKeyType="send"
            onSubmitEditing={send}
            blurOnSubmit={false}
            editable={!disabled}
          />
        )}

        {hasText && !transcribing ? (
          <Pressable
            onPress={send}
            disabled={disabled}
            className="h-10 w-10 rounded-full bg-volt items-center justify-center"
            style={{ opacity: disabled ? 0.45 : 1 }}
          >
            <Text className="text-ink font-bold text-lg">↑</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={voice.start}
            disabled={disabled || transcribing}
            className="h-10 w-10 rounded-full bg-ink items-center justify-center"
            style={{ opacity: disabled || transcribing ? 0.45 : 1 }}
          >
            <Ionicons name="mic-outline" size={20} color="#E8E6E0" />
          </Pressable>
        )}
      </View>
    </View>
  );
}
