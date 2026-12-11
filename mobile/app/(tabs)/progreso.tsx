import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ProgresoScreen() {
  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <View className="flex-1 items-center justify-center px-6">
        <Text className="font-sans-bold text-2xl text-ink mb-2">Progreso</Text>
        <Text className="font-sans text-muted text-center">Las gráficas llegan en la Fase 6.</Text>
      </View>
    </SafeAreaView>
  );
}
