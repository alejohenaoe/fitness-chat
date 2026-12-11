import { View, Text, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';
import { useAppStore } from '../../src/stores/useAppStore';
import api from '../../src/services/api';
import { getRefreshToken } from '../../src/services/api';

export default function PerfilScreen() {
  const { user, logout } = useAppStore();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Seguro que quieres cerrar sesión?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión', style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            const refresh = await getRefreshToken();
            if (refresh) await api.post('/auth/logout/', { refresh });
          } catch { /* silent */ }
          await logout();
          setLoggingOut(false);
        },
      },
    ]);
  };

  if (!user) return null;
  const p = user.profile;

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <View className="px-6 py-6">
        <Text className="font-sans-bold text-2xl text-ink mb-1">{user.first_name}</Text>
        <Text className="font-sans text-muted text-sm mb-8">{user.email}</Text>

        {p && (
          <View className="bg-card rounded-2xl p-5 border border-line mb-6">
            <Text className="font-sans-semibold text-ink text-sm mb-3">Tus metas</Text>
            <Row label="Calorías al día" value={`${p.daily_calorie_target} kcal`} />
            <Row label="Proteína" value={`${p.protein_target_g} g`} />
            <Row label="Carbohidratos" value={`${p.carbs_target_g} g`} />
            <Row label="Grasas" value={`${p.fat_target_g} g`} />
          </View>
        )}

        <Text className="font-sans text-muted text-xs mb-6 text-center">
          Editar perfil y ajustes de apariencia llegan en la Fase 6.
        </Text>

        <TouchableOpacity
          className="border border-line rounded-xl py-4 items-center active:opacity-70"
          onPress={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut
            ? <ActivityIndicator color="#16181D" />
            : <Text className="font-sans-semibold text-ink text-base">Cerrar sesión</Text>}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between py-2 border-b border-line last:border-b-0">
      <Text className="font-sans text-muted text-sm">{label}</Text>
      <Text className="font-num-semibold text-ink text-sm">{value}</Text>
    </View>
  );
}
