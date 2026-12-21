import { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, Pressable, Platform, Animated, ActionSheetIOS, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import type React from 'react';
import type { AxiosError } from 'axios';
import api from '../../services/api';
import { useVoiceRecorder, MAX_RECORDING_SECONDS, type VoiceError } from '../../hooks/useVoiceRecorder';
import type { ScanPhoto } from '../../hooks/useChat';
import type { InputMode } from './constants';
import { useColors } from '../../context/ThemeContext';
import { useAndroidBack } from '../../hooks/useAndroidBack';
import { ON_VOLT } from '../../theme/colors';
import { PLACEHOLDERS } from './constants';
import { useCapi } from '../../stores/useCapi';
import { selectCanPeek, useCapiPrefs } from '../../stores/useCapiPrefs';
import { useMetaToday } from '../../hooks/useMetaToday';
import { CapiPeek } from '../capi/CapiPeek';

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

type ScanError = 'camera-denied' | 'failed';

const SCAN_ERRORS: Record<ScanError, string> = {
  'camera-denied':
    'La cámara está bloqueada. Actívala en Ajustes › FitnessChat › Cámara, o elige la foto de la galería.',
  failed: 'No se pudo abrir la cámara o la galería. Intenta de nuevo.',
};

const MAX_INPUT_HEIGHT = 120;

const formatClock = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function PulsingDot() {
  const colors = useColors();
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
        backgroundColor: colors.danger,
      }}
    />
  );
}

export function ChatInput({
  onSend,
  onScan,
  disabled,
  mode,
  onModeChange,
}: {
  onSend: (value: string) => void;
  onScan?: (photo: ScanPhoto) => void;
  disabled?: boolean;
  mode: InputMode;
  onModeChange: (mode: InputMode) => void;
}) {
  const colors = useColors();
  const [value, setValue] = useState('');
  const [inputHeight, setInputHeight] = useState(40);
  const [transcribing, setTranscribing] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [scanError, setScanError] = useState<ScanError | null>(null);
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  // TEMPORAL (Fase C): el menú de prueba puede simular la meta cumplida.
  const realMeta = useMetaToday().metaToday;
  const devMeta = useCapi((s) => s.devMeta);
  const metaToday = realMeta || devMeta;
  const canPeek = useCapiPrefs(selectCanPeek);

  const transcribe = async (uri: string) => {
    setTranscribing(true);
    useCapi.getState().setTranscribing(true);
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
      // "No se escuchó nada" no es un fallo; el límite y los errores sí preocupan a Capi.
      if (status !== 422) useCapi.getState().reportError();
    } finally {
      setTranscribing(false);
      useCapi.getState().setTranscribing(false);
    }
  };

  const voice = useVoiceRecorder(transcribe);

  // Capi escucha mientras se graba.
  useEffect(() => {
    useCapi.getState().setRecording(voice.recording);
  }, [voice.recording]);
  useEffect(
    () => () => {
      useCapi.getState().setRecording(false);
      useCapi.getState().setTranscribing(false);
      useCapi.getState().hidePeek();
    },
    [],
  );

  // Capi sobre el campo (V1): se baja al enviar o borrar el texto, y si se cambia a Preguntar.
  useEffect(() => {
    if (!value.trim() || mode !== 'register') useCapi.getState().hidePeek();
  }, [value, mode]);

  // Android: atrás mientras se graba cancela la nota de voz (como la ✕).
  useAndroidBack(() => {
    voice.cancel();
    return true;
  }, voice.recording);

  // Clear reviewing state when input is emptied.
  useEffect(() => {
    if (!value.trim()) setReviewing(false);
  }, [value]);

  const hasText = value.trim().length > 0;

  const pickPhoto = async (source: 'camera' | 'library') => {
    if (!onScan) return;
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setScanError('camera-denied');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      const asset = result.canceled ? null : result.assets[0];
      if (asset) onScan({ uri: asset.uri, width: asset.width, height: asset.height });
    } catch (e) {
      console.error('pickPhoto failed', e);
      setScanError('failed');
    }
  };

  // Hoja nativa: "Tomar foto" / "Elegir de la galería" / Cancelar.
  const openScanSheet = () => {
    setScanError(null);
    voice.setError(null);
    const title = 'Escanear etiqueta';
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { title, options: ['Tomar foto', 'Elegir de la galería', 'Cancelar'], cancelButtonIndex: 2 },
        (i) => {
          if (i === 0) pickPhoto('camera');
          else if (i === 1) pickPhoto('library');
        },
      );
    } else {
      Alert.alert(
        title,
        undefined,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Galería', onPress: () => pickPhoto('library') },
          { text: 'Tomar foto', onPress: () => pickPhoto('camera') },
        ],
        { cancelable: true },
      );
    }
  };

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
            accessibilityRole="button"
            accessibilityLabel="Cancelar la nota de voz"
            className="h-10 w-10 rounded-full items-center justify-center"
          >
            <Text style={{ color: colors.danger, fontSize: 20, fontWeight: '600' }}>✕</Text>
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
                  backgroundColor: colors.ink,
                  opacity: 0.35 + 0.65 * (i / voice.levels.length),
                  borderRadius: 3,
                }}
              />
            ))}
          </View>

          {/* Timer */}
          <Text
            style={{ fontFamily: 'BarlowCondensed_600SemiBold', fontSize: 17, color: colors.ink, width: 38, textAlign: 'right' }}
          >
            {formatClock(voice.seconds)}
          </Text>

          <Pressable
            onPress={voice.stop}
            accessibilityRole="button"
            accessibilityLabel="Terminar y transcribir"
            className="h-10 w-10 rounded-full bg-volt items-center justify-center"
          >
            <Text style={{ color: ON_VOLT, fontSize: 18, fontWeight: '700' }}>✓</Text>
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
    ? { bg: colors.dangerSoft, textColor: colors.dangerInk, text: VOICE_ERRORS[voice.error] }
    : scanError
      ? { bg: colors.dangerSoft, textColor: colors.dangerInk, text: SCAN_ERRORS[scanError] }
      : reviewing
      ? { bg: colors.voltSoft, textColor: colors.voltInk, text: 'Revisa el texto antes de enviarlo' }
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
          {(voice.error || scanError) && (
            <Pressable
              onPress={() => {
                voice.setError(null);
                setScanError(null);
              }}
              accessibilityRole="button"
              accessibilityLabel="Cerrar aviso"
              hitSlop={8}
              className="p-0.5 -m-0.5"
            >
              <Text style={{ color: notice.textColor, fontSize: 14, fontWeight: '600' }}>✕</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Mode toggle — hidden while transcribing */}
      {!transcribing && (
        <View className="mb-1.5 ml-1 flex-row self-start rounded-full bg-line-2 p-0.5" accessibilityRole="radiogroup">
          {MODES.map((m) => (
            <Pressable
              key={m.key}
              onPress={() => onModeChange(m.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: mode === m.key }}
              className="rounded-full px-2.5 py-[3px]"
              style={{ backgroundColor: mode === m.key ? colors.card : 'transparent' }}
            >
              <Text
                className="text-xs font-semibold leading-[1.4]"
                style={{ color: mode === m.key ? colors.ink : colors.muted, fontFamily: 'Barlow_600SemiBold' }}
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
        <CapiPeek />
        {onScan && (
          <Pressable
            onPress={openScanSheet}
            disabled={disabled || transcribing}
            accessibilityRole="button"
            accessibilityLabel="Escanear etiqueta con la cámara"
            className="h-10 w-10 rounded-full items-center justify-center"
            style={{ opacity: disabled || transcribing ? 0.45 : 1 }}
          >
            <Ionicons name="camera-outline" size={22} color={colors.ink2} />
          </Pressable>
        )}

        {transcribing ? (
          <View
            style={{ flex: 1, height: 40, alignItems: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 8 }}
          >
            <View
              style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2.5, borderColor: colors.line, borderTopColor: colors.ink }}
            />
            <Text style={{ color: colors.muted, fontSize: 16, fontFamily: 'Barlow_400Regular' }}>
              Transcribiendo…
            </Text>
          </View>
        ) : (
          <TextInput
            ref={inputRef}
            multiline
            value={value}
            onChangeText={(t) => {
              // Al escribir la primera letra en Registrar con la meta cumplida, una vez al día (V1).
              if (!value.trim() && t.trim() && mode === 'register' && metaToday && canPeek) {
                useCapiPrefs.getState().markPeekShown();
                useCapi.getState().showPeek();
              }
              setValue(t);
              // Escribir también cuenta para que Capi no se duerma.
              useCapi.getState().touch();
              if (voice.error) voice.setError(null);
            }}
            placeholder={PLACEHOLDERS[mode]}
            placeholderTextColor={colors.muted}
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
              color: colors.ink,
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
            accessibilityRole="button"
            accessibilityLabel="Enviar"
            accessibilityState={{ disabled: !!disabled }}
            className="h-10 w-10 rounded-full bg-volt items-center justify-center"
            style={{ opacity: disabled ? 0.45 : 1 }}
          >
            <Text className="text-on-volt font-bold text-lg">↑</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={voice.start}
            disabled={disabled || transcribing}
            accessibilityRole="button"
            accessibilityLabel="Grabar nota de voz"
            accessibilityState={{ disabled: !!(disabled || transcribing) }}
            className="h-10 w-10 rounded-full bg-ink items-center justify-center"
            style={{ opacity: disabled || transcribing ? 0.45 : 1 }}
          >
            <Ionicons name="mic-outline" size={20} color={colors.paper} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
