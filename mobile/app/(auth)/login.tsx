import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { Link } from 'expo-router';
import { useAppStore } from '../../src/stores/useAppStore';
import api from '../../src/services/api';
import { useColors } from '../../src/context/ThemeContext';
import { requestErrorMessage } from '../../src/utils/errors';
import { Capi } from '../../src/components/capi/Capi';

export default function LoginScreen() {
  const colors = useColors();
  const setAuth = useAppStore((s) => s.setAuth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim()) { setError('Ingresa tu correo'); return; }
    if (!password) { setError('Ingresa tu contraseña'); return; }
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login/', { email, password });
      await setAuth(data.user, data.access, data.refresh);
    } catch (e: any) {
      if (!e?.response) {
        setError(requestErrorMessage(e, 'entrar'));
        return;
      }
      const msg = e?.response?.data?.detail
        ?? e?.response?.data?.non_field_errors?.[0]
        ?? 'Correo o contraseña incorrectos';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-paper"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerClassName="flex-grow justify-center px-6 py-12"
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo */}
        <View className="items-center mb-4">
          <Text className="font-num-bold text-5xl text-ink tracking-tight">F</Text>
          <Text className="font-sans-semibold text-xl text-ink mt-1">FitnessChat</Text>
        </View>

        {/* Capi saludando en grande, con brillos (maqueta, Fase C.4). */}
        <View className="items-center justify-end mb-4" style={{ height: 150 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Capi state="saluda" width={115.6} sparkles />
        </View>

        <Text className="font-sans-bold text-2xl text-ink mb-1.5">Entrar</Text>
        <Text className="font-sans text-[15px] text-ink-2 mb-6">
          Cuéntale al chat lo que comes y entrenas. Capi y el chat llevan la cuenta.
        </Text>

        {error ? (
          <View className="bg-danger-soft rounded-lg px-4 py-3 mb-4">
            <Text className="text-danger font-sans text-sm">{error}</Text>
          </View>
        ) : null}

        <View className="mb-4">
          <Text className="font-sans text-sm text-muted mb-1">Correo</Text>
          <TextInput
            className="bg-card border border-line rounded-xl px-4 py-3 font-sans text-ink text-base"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="next"
            placeholder="tu@correo.com"
            placeholderTextColor={colors.muted}
          />
        </View>

        <View className="mb-6">
          <Text className="font-sans text-sm text-muted mb-1">Contraseña</Text>
          <TextInput
            className="bg-card border border-line rounded-xl px-4 py-3 font-sans text-ink text-base"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={submit}
            placeholder="••••••••"
            placeholderTextColor={colors.muted}
          />
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          className="bg-ink rounded-xl py-4 items-center active:opacity-80"
          onPress={submit}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color={colors.paper} />
            : <Text className="font-sans-semibold text-paper text-base">Entrar</Text>}
        </TouchableOpacity>

        <View className="flex-row justify-center mt-6">
          <Text className="font-sans text-muted text-sm">¿No tienes cuenta? </Text>
          <Link href="/(auth)/register" asChild>
            <TouchableOpacity accessibilityRole="button">
              <Text className="font-sans-semibold text-ink text-sm">Crear cuenta</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
