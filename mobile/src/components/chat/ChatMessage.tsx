import { View, Text, Image } from 'react-native';
import { Receipt } from './Receipt';
import { formatClockTime } from '../../utils/format';
import type { ChatMessage as Msg, ExtractedFood, ExtractedExercise } from '../../types';

export function ChatMessage({ message, remaining }: { message: Msg; remaining?: number }) {
  const ext = message.extracted_data;

  if (message.role === 'user') {
    return (
      <View className="max-w-[82%] items-end self-end">
        {ext?.image_data ? (
          <Image
            source={{ uri: ext.image_data }}
            accessibilityLabel="Etiqueta escaneada"
            resizeMode="contain"
            className="mb-1 rounded-[18px] border border-line"
            style={{ width: 240, height: 192 }}
          />
        ) : null}
        {message.content ? (
          <View className="rounded-[18px_18px_4px_18px] border border-line bg-card px-[13px] py-[9px]">
            <Text className="text-base text-ink leading-[1.4]">{message.content}</Text>
            {message.created_at ? (
              <Text className="mt-[3px] text-right text-[11px] text-muted">
                {formatClockTime(message.created_at)}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  const foods = (ext?.extracted_foods ?? []) as ExtractedFood[];
  const exercises = (ext?.extracted_exercises ?? []) as ExtractedExercise[];
  const hasData = foods.length > 0 || exercises.length > 0;

  return (
    <View className="max-w-[90%] gap-2.5">
      {message.content ? (
        <Text className="text-base text-ink leading-[1.4]">{message.content}</Text>
      ) : null}
      {hasData ? <Receipt foods={foods} exercises={exercises} remaining={remaining} /> : null}
    </View>
  );
}
