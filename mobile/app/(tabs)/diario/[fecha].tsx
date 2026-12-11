import { View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';

export default function DiaDetalle() {
  const { fecha } = useLocalSearchParams<{ fecha: string }>();
  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <View className="px-4 py-3 flex-row items-center border-b border-line">
        <TouchableOpacity onPress={() => router.back()} className="p-1 mr-2">
          <Text className="font-sans text-ink text-base">‹ Diario</Text>
        </TouchableOpacity>
        <Text className="font-sans-semibold text-ink text-base">{fecha}</Text>
      </View>
      <View className="flex-1 items-center justify-center px-6">
        <Text className="font-sans text-muted text-center">Detalle del día — Fase 6.</Text>
      </View>
    </SafeAreaView>
  );
}
