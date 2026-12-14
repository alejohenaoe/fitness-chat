import { useState, useRef } from 'react';
import { View, Text, TextInput, Pressable, Platform } from 'react-native';
import type React from 'react';
import type { InputMode } from './constants';
import { PLACEHOLDERS } from './constants';

const MODES: { key: InputMode; label: string }[] = [
  { key: 'register', label: 'Registrar' },
  { key: 'ask', label: 'Preguntar' },
];

const MAX_INPUT_HEIGHT = 120;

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
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const hasText = value.trim().length > 0;

  const send = () => {
    if (!hasText || disabled) return;
    onSend(value.trim());
    setValue('');
    setInputHeight(40);
  };

  return (
    <View>
      {/* Mode toggle */}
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

      {/* Input row */}
      <View
        className="flex-row items-end gap-1.5 rounded-[24px] border border-line bg-card"
        style={{ paddingHorizontal: 5, paddingVertical: 5 }}
      >
        {/* Text input */}
        <TextInput
          ref={inputRef}
          multiline
          value={value}
          onChangeText={setValue}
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
            fontSize: 16, // 16px prevents iOS auto-zoom on focus
            lineHeight: 22,
            color: '#16181D',
            fontFamily: 'Barlow_400Regular',
          }}
          returnKeyType="send"
          onSubmitEditing={send}
          blurOnSubmit={false}
          editable={!disabled}
        />

        {/* Send / Mic button */}
        {hasText ? (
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
            disabled
            className="h-10 w-10 rounded-full bg-ink items-center justify-center"
            style={{ opacity: 0.45 }}
          >
            <Text className="text-paper text-base">●</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
