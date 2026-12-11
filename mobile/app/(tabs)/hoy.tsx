import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppStore } from '../../src/stores/useAppStore';

export default function HoyScreen() {
  const user = useAppStore((s) => s.user);
  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <View className="flex-1 items-center justify-center px-6">
        <Text className="font-sans-bold text-2xl text-ink mb-2">Hola, {user?.first_name ?? 'FitnessChatter'}</Text>
        <Text className="font-sans text-muted text-center">El chat llega en la Fase 5.</Text>
      </View>
    </SafeAreaView>
  );
}
