import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { Link, router } from 'expo-router';
import { useAppStore } from '../../src/stores/useAppStore';
import api from '../../src/services/api';
import { GOALS, ACTIVITY, GENDERS } from '../../src/constants/profileOptions';
import { useColors } from '../../src/context/ThemeContext';
import { showToast } from '../../src/stores/useToast';
import { useAndroidBack } from '../../src/hooks/useAndroidBack';
import { requestErrorMessage } from '../../src/utils/errors';

type Step = 1 | 2 | 3 | 4;

interface FormData {
  name: string;
  email: string;
  password: string;
  confirm: string;
  age: string;
  weight: string;
  height: string;
  gender: string;
  goal: string;
  activity: string;
}

const EMPTY: FormData = {
  name: '', email: '', password: '', confirm: '',
  age: '', weight: '', height: '', gender: '', goal: '', activity: '',
};

export default function RegisterScreen() {
  const colors = useColors();
  const setAuth = useAppStore((s) => s.setAuth);
  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState<FormData>(EMPTY);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [goals, setGoals] = useState<{ calories: number; protein: number; carbs: number; fat: number } | null>(null);

  const set = (k: keyof FormData) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const validateStep1 = () => {
    if (!form.name.trim()) return 'Ingresa tu nombre';
    if (!form.email.trim()) return 'Ingresa tu correo';
    if (!form.password) return 'Ingresa una contraseña';
    if (form.password.length < 6) return 'La contraseña debe tener al menos 6 caracteres';
    if (form.password !== form.confirm) return 'Las contraseñas no coinciden';
    return '';
  };
  const validateStep2 = () => {
    if (!form.age || isNaN(Number(form.age))) return 'Ingresa tu edad';
    if (!form.weight || isNaN(Number(form.weight))) return 'Ingresa tu peso';
    if (!form.height || isNaN(Number(form.height))) return 'Ingresa tu estatura';
    if (!form.gender) return 'Selecciona un género';
    return '';
  };
  const validateStep3 = () => {
    if (!form.goal) return 'Selecciona un objetivo';
    if (!form.activity) return 'Selecciona tu nivel de actividad';
    return '';
  };

  const next = async () => {
    setError('');
    if (step === 1) {
      const e = validateStep1();
      if (e) { setError(e); return; }
      setStep(2);
    } else if (step === 2) {
      const e = validateStep2();
      if (e) { setError(e); return; }
      setStep(3);
    } else if (step === 3) {
      const e = validateStep3();
      if (e) { setError(e); return; }
      await submit();
    }
  };

  const back = () => {
    setError('');
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  // Android: en los pasos 2 y 3 el botón atrás del sistema vuelve al paso anterior;
  // en el paso 1 hace lo normal (vuelve al inicio de sesión).
  useAndroidBack(() => {
    back();
    return true;
  }, step === 2 || step === 3);

  const submit = async () => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register/', {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        age: Number(form.age),
        weight_kg: Number(form.weight),
        height_cm: Number(form.height),
        gender: form.gender,
        goal: form.goal,
        activity_level: form.activity,
      });
      const p = data.user.profile;
      setGoals({
        calories: p.daily_calorie_target,
        protein: p.protein_target_g,
        carbs: p.carbs_target_g,
        fat: p.fat_target_g,
      });
      setStep(4);
      // Store tokens and user so the guard redirects after they tap "Empezar"
      await setAuth(data.user, data.access, data.refresh);
      showToast('Cuenta creada. ¡Bienvenido!');
    } catch (e: any) {
      if (!e?.response) {
        setError(requestErrorMessage(e, 'crear la cuenta'));
        return;
      }
      const data = e?.response?.data ?? {};
      const msg = data.email?.[0] ?? data.name?.[0] ?? data.detail ?? 'Error al crear la cuenta';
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
      {/* Header */}
      <View className="px-6 pt-14 pb-4 flex-row items-center justify-between">
        {step > 1 && step < 4 ? (
          <TouchableOpacity accessibilityRole="button" onPress={back} className="p-1">
            <Text className="font-sans text-ink text-base">‹ Atrás</Text>
          </TouchableOpacity>
        ) : <View className="w-16" />}
        <View className="flex-row gap-1">
          {([1, 2, 3] as const).map((s) => (
            <View
              key={s}
              className={`h-1 rounded-full ${s <= step ? 'bg-ink w-8' : 'bg-line w-6'}`}
            />
          ))}
        </View>
        <View className="w-16" />
      </View>

      <ScrollView
        contentContainerClassName="px-6 py-4 pb-12"
        keyboardShouldPersistTaps="handled"
      >
        {error ? (
          <View className="bg-danger-soft rounded-lg px-4 py-3 mb-4">
            <Text className="text-danger font-sans text-sm">{error}</Text>
          </View>
        ) : null}

        {step === 1 && <Step1 form={form} set={set} />}
        {step === 2 && <Step2 form={form} set={set} />}
        {step === 3 && <Step3 form={form} set={set} />}
        {step === 4 && goals && <Step4 goals={goals} />}

        {step < 4 && (
          <TouchableOpacity
            accessibilityRole="button"
            className="bg-ink rounded-xl py-4 items-center mt-6 active:opacity-80"
            onPress={next}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color={colors.paper} />
              : <Text className="font-sans-semibold text-paper text-base">
                  {step === 3 ? 'Crear cuenta' : 'Continuar'}
                </Text>}
          </TouchableOpacity>
        )}

        {step === 4 && (
          <TouchableOpacity
            accessibilityRole="button"
            className="bg-volt rounded-xl py-4 items-center mt-6 active:opacity-80"
            onPress={() => router.replace('/(tabs)/hoy')}
          >
            <Text className="font-sans-semibold text-on-volt text-base">Empezar</Text>
          </TouchableOpacity>
        )}

        {step === 1 && (
          <View className="flex-row justify-center mt-6">
            <Text className="font-sans text-muted text-sm">¿Ya tienes cuenta? </Text>
            <Link href="/(auth)/login" asChild>
              <TouchableOpacity accessibilityRole="button">
                <Text className="font-sans-semibold text-ink text-sm">Entrar</Text>
              </TouchableOpacity>
            </Link>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="mb-4">
      <Text className="font-sans text-sm text-muted mb-1">{label}</Text>
      {children}
    </View>
  );
}

function Input(props: React.ComponentProps<typeof TextInput>) {
  const colors = useColors();
  return (
    <TextInput
      className="bg-card border border-line rounded-xl px-4 py-3 font-sans text-ink text-base"
      placeholderTextColor={colors.muted}
      {...props}
    />
  );
}

function OptionCard({
  label, detail, selected, onPress,
}: { label: string; detail?: string; selected: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      className={`border rounded-xl px-4 py-3 mb-2 ${selected ? 'border-ink bg-ink' : 'border-line bg-card'}`}
      onPress={onPress}
    >
      <Text className={`font-sans-semibold text-base ${selected ? 'text-paper' : 'text-ink'}`}>{label}</Text>
      {detail && (
        <Text className={`font-sans text-sm mt-0.5 ${selected ? 'text-line' : 'text-muted'}`}>{detail}</Text>
      )}
    </TouchableOpacity>
  );
}

function Step1({ form, set }: { form: FormData; set: (k: keyof FormData) => (v: string) => void }) {
  return (
    <>
      <Text className="font-sans-bold text-2xl text-ink mb-6">Crear cuenta</Text>
      <Field label="Nombre">
        <Input value={form.name} onChangeText={set('name')} placeholder="Tu nombre" autoCapitalize="words" returnKeyType="next" />
      </Field>
      <Field label="Correo">
        <Input value={form.email} onChangeText={set('email')} placeholder="tu@correo.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} returnKeyType="next" />
      </Field>
      <Field label="Contraseña">
        <Input value={form.password} onChangeText={set('password')} secureTextEntry placeholder="Mínimo 6 caracteres" returnKeyType="next" />
      </Field>
      <Field label="Confirmar contraseña">
        <Input value={form.confirm} onChangeText={set('confirm')} secureTextEntry placeholder="Repite la contraseña" returnKeyType="done" />
      </Field>
    </>
  );
}

function Step2({ form, set }: { form: FormData; set: (k: keyof FormData) => (v: string) => void }) {
  return (
    <>
      <Text className="font-sans-bold text-2xl text-ink mb-2">Tus datos</Text>
      <Text className="font-sans text-muted text-sm mb-6">Para calcular tus metas de nutrición</Text>
      <Field label="Edad">
        <Input value={form.age} onChangeText={set('age')} keyboardType="number-pad" placeholder="Años" returnKeyType="next" />
      </Field>
      <Field label="Peso (kg)">
        <Input value={form.weight} onChangeText={set('weight')} keyboardType="decimal-pad" placeholder="ej. 72" returnKeyType="next" />
      </Field>
      <Field label="Estatura (cm)">
        <Input value={form.height} onChangeText={set('height')} keyboardType="number-pad" placeholder="ej. 175" returnKeyType="done" />
      </Field>
      <View className="mb-4">
        <Text className="font-sans text-sm text-muted mb-2">Género</Text>
        <View className="flex-row gap-2">
          {GENDERS.map((g) => (
            <TouchableOpacity
              key={g.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: form.gender === g.value }}
              className={`flex-1 border rounded-xl py-3 items-center ${form.gender === g.value ? 'border-ink bg-ink' : 'border-line bg-card'}`}
              onPress={() => set('gender')(g.value)}
            >
              <Text className={`font-sans text-sm ${form.gender === g.value ? 'text-paper' : 'text-ink'}`}>{g.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </>
  );
}

function Step3({ form, set }: { form: FormData; set: (k: keyof FormData) => (v: string) => void }) {
  return (
    <>
      <Text className="font-sans-bold text-2xl text-ink mb-6">Objetivo y actividad</Text>
      <Text className="font-sans text-sm text-muted mb-2">Objetivo</Text>
      {GOALS.map((g) => (
        <OptionCard key={g.value} label={g.label} detail={g.detail} selected={form.goal === g.value} onPress={() => set('goal')(g.value)} />
      ))}
      <Text className="font-sans text-sm text-muted mb-2 mt-4">Nivel de actividad</Text>
      {ACTIVITY.map((a) => (
        <OptionCard key={a.value} label={a.label} detail={a.detail} selected={form.activity === a.value} onPress={() => set('activity')(a.value)} />
      ))}
    </>
  );
}

function Step4({ goals }: { goals: { calories: number; protein: number; carbs: number; fat: number } }) {
  return (
    <>
      <Text className="font-sans-bold text-2xl text-ink mb-2">Tus metas</Text>
      <Text className="font-sans text-muted text-sm mb-6">Calculadas para tu perfil. Puedes ajustarlas después en Perfil.</Text>
      <View className="bg-card rounded-2xl p-5 border border-line">
        <MacroRow label="Calorías al día" value={`${goals.calories} kcal`} />
        <MacroRow label="Proteína" value={`${goals.protein} g`} color="bg-protein" />
        <MacroRow label="Carbohidratos" value={`${goals.carbs} g`} color="bg-carbs" />
        <MacroRow label="Grasas" value={`${goals.fat} g`} color="bg-fat" />
      </View>
    </>
  );
}

function MacroRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View className="flex-row items-center justify-between py-3 border-b border-line last:border-b-0">
      <View className="flex-row items-center gap-2">
        {color && <View className={`w-2.5 h-2.5 rounded-full ${color}`} />}
        <Text className="font-sans text-ink text-sm">{label}</Text>
      </View>
      <Text className="font-num-semibold text-ink text-base">{value}</Text>
    </View>
  );
}
