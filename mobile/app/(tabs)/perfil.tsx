import { useRef, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, Alert, ActivityIndicator, Modal,
  KeyboardAvoidingView, Platform, Switch,
} from 'react-native';
import type React from 'react';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { AxiosError } from 'axios';
import api, { getRefreshToken } from '../../src/services/api';
import { useAppStore } from '../../src/stores/useAppStore';
import { Leader, ScreenTitle, SectionTitle } from '../../src/components/progress/parts';
import { formatKcal } from '../../src/utils/format';
import { requestErrorMessage } from '../../src/utils/errors';
import { ACTIVITY, GENDERS, GOALS, labelOf, type ProfileOption } from '../../src/constants/profileOptions';
import { toNumber, validateGoals, validateMeasures } from '../../src/utils/profileValidation';
import type { UserProfile } from '../../src/types';
import { useColors, useTheme, type AppearancePref } from '../../src/context/ThemeContext';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { showToast } from '../../src/stores/useToast';
import { useCapiPrefs } from '../../src/stores/useCapiPrefs';
import { useAndroidBack } from '../../src/hooks/useAndroidBack';

type Draft = { age: string; weight: string; height: string; gender: string; goal: string; activity: string };
type Errors = Partial<Record<keyof Draft, string>>;

const draftOf = (p: UserProfile): Draft => ({
  age: String(p.age), weight: String(p.weight_kg), height: String(p.height_cm),
  gender: p.gender, goal: p.goal, activity: p.activity_level,
});

export default function PerfilScreen() {
  const user = useAppStore((s) => s.user);
  const setProfile = useAppStore((s) => s.setProfile);
  const logout = useAppStore((s) => s.logout);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState('');
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Android: atrás mientras se edita cancela la edición (como "Cancelar").
  useAndroidBack(() => {
    setDraft(null);
    return true;
  }, draft !== null);

  const profile = user?.profile;
  if (!user || !profile) return null;

  const toTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });

  const startEdit = () => {
    setDraft(draftOf(profile));
    setErrors({});
    setBanner('');
    toTop();
  };

  const set = (key: keyof Draft) => (value: string) => {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const save = async () => {
    if (!draft) return;
    const found: Errors = { ...validateMeasures(draft), ...validateGoals(draft) };
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setBanner('');
    try {
      const { data } = await api.put<UserProfile>('/profile/', {
        age: Math.round(toNumber(draft.age)),
        weight_kg: toNumber(draft.weight),
        height_cm: toNumber(draft.height),
        gender: draft.gender,
        goal: draft.goal,
        activity_level: draft.activity,
      });
      setProfile(data);
      setDraft(null);
      showToast('Guardado. Tus metas se recalcularon.');
      toTop();
    } catch (e) {
      setBanner(requestErrorMessage(e, 'guardar los cambios'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Seguro que quieres cerrar sesión?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            const refresh = await getRefreshToken();
            if (refresh) await api.post('/auth/logout/', { refresh });
          } catch { /* se cierra igual */ }
          await logout();
        },
      },
    ]);
  };

  const rows: [string, string][] = [
    ['Edad', `${profile.age} años`],
    ['Peso', `${profile.weight_kg} kg`],
    ['Estatura', `${profile.height_cm} cm`],
    ['Género', labelOf(GENDERS, profile.gender)],
    ['Objetivo', labelOf(GOALS, profile.goal)],
    ['Actividad', labelOf(ACTIVITY, profile.activity_level)],
  ];

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <OfflineBanner />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 32, paddingTop: 8, gap: 20 }}
        >
          <ScreenTitle>Perfil</ScreenTitle>

          <View className="flex-row items-center gap-3.5">
            <View className="h-14 w-14 items-center justify-center rounded-full bg-ink">
              <Text className="font-num-bold text-[26px] text-paper">
                {(user.first_name || user.email || '?').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="font-num-bold text-[26px] uppercase leading-[28px] text-ink">
                {user.first_name || 'Sin nombre'}
              </Text>
              <Text numberOfLines={1} className="mt-1 font-sans text-sm text-muted">{user.email}</Text>
            </View>
          </View>

          {draft ? (
            <View className="gap-5">
              <SectionTitle aside="al guardar se recalculan tus metas">Tus datos</SectionTitle>
              {banner ? <ErrorNotice>{banner}</ErrorNotice> : null}
              <View className="-mt-2.5 flex-row gap-2">
                <NumField label="Edad" unit="años" keyboardType="number-pad" value={draft.age} error={errors.age} onChange={set('age')} />
                <NumField label="Peso" unit="kg" keyboardType="decimal-pad" value={draft.weight} error={errors.weight} onChange={set('weight')} />
                <NumField label="Estatura" unit="cm" keyboardType="decimal-pad" value={draft.height} error={errors.height} onChange={set('height')} />
              </View>
              <Segmented label="Género" options={GENDERS} value={draft.gender} error={errors.gender} onChange={set('gender')} />
              <Choices label="Objetivo" options={GOALS} value={draft.goal} error={errors.goal} onChange={set('goal')} />
              <Choices label="Actividad" options={ACTIVITY} value={draft.activity} error={errors.activity} onChange={set('activity')} />
              <View className="gap-2.5">
                <PrimaryButton busy={saving} onPress={save}>{saving ? 'Guardando…' : 'Guardar cambios'}</PrimaryButton>
                <Pressable onPress={() => setDraft(null)} className="self-center py-2" accessibilityRole="button">
                  <Text className="font-sans-semibold text-sm text-ink-2 underline">Cancelar</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <>
              <View>
                <SectionTitle>Tus metas</SectionTitle>
                <GoalsCard profile={profile} note="Se calculan con tus datos y tu objetivo." />
              </View>
              <View>
                <SectionTitle
                  aside={
                    <Pressable onPress={startEdit} hitSlop={8} accessibilityRole="button" accessibilityLabel="Editar tus datos">
                      <Text className="font-sans-semibold text-[13px] text-ink-2 underline">Editar</Text>
                    </Pressable>
                  }
                >
                  Tus datos
                </SectionTitle>
                {rows.map(([label, value]) => (
                  <View key={label} className="flex-row items-end border-b border-line py-[7px]">
                    <Text className="font-sans text-[14.5px] text-ink">{label}</Text>
                    <Leader />
                    <Text className="font-sans-semibold text-[15px] text-ink">{value}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          <AppearanceSection />

          <CapiSection />

          <View>
            <SectionTitle>Cuenta</SectionTitle>
            <AccountRow label="Cerrar sesión" busy={loggingOut} onPress={handleLogout} />
            <AccountRow label="Eliminar cuenta" danger onPress={() => setDeleteOpen(true)} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <DeleteAccountSheet
        visible={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          logout();
          showToast('Tu cuenta fue eliminada');
        }}
      />
    </SafeAreaView>
  );
}

/* ---------------- Piezas ---------------- */

/** Tarjeta oscura con la meta diaria y el reparto de macros. */
function GoalsCard({ profile, note }: { profile: UserProfile; note?: string }) {
  const colors = useColors();
  const macros = [
    ['Proteína', 'bg-protein', profile.protein_target_g],
    ['Carbohidratos', 'bg-carbs', profile.carbs_target_g],
    ['Grasas', 'bg-fat', profile.fat_target_g],
  ] as const;
  return (
    <View className="rounded-[20px] bg-night p-[18px]">
      <Text className="font-num-semibold text-[12.5px] uppercase tracking-[1.5px] text-night-muted">Meta diaria</Text>
      <View className="flex-row items-baseline">
        <Text className="font-num-bold text-[66px] leading-[66px] text-night-ink">{formatKcal(profile.daily_calorie_target)}</Text>
        <Text className="ml-1 font-num-semibold text-[20px] text-night-muted">kcal</Text>
      </View>
      <View className="mb-3 mt-4 h-2 flex-row gap-0.5 overflow-hidden rounded-lg">
        <View className="bg-protein" style={{ flex: profile.protein_target_g * 4 }} />
        <View className="bg-carbs" style={{ flex: profile.carbs_target_g * 4 }} />
        <View className="bg-fat" style={{ flex: profile.fat_target_g * 9 }} />
      </View>
      <View className="gap-2">
        {macros.map(([label, color, grams]) => (
          <View key={label} className="flex-row items-end">
            <View className={`mb-[6px] mr-2 h-[9px] w-[9px] rounded-full ${color}`} />
            <Text className="font-sans text-[14.5px] text-night-text">{label}</Text>
            <Leader color={colors.nightLeader} />
            <Text className="font-num-semibold text-lg leading-[20px] text-night-ink">{grams} g</Text>
          </View>
        ))}
      </View>
      {note && <Text className="mt-3 font-sans text-[12.5px] text-night-muted">{note}</Text>}
      <Text className={`${note ? 'mt-1' : 'mt-3'} font-sans text-[12.5px] text-night-muted`}>
        Orientativo; no reemplaza la indicación de un profesional de la salud.
      </Text>
    </View>
  );
}

function ErrorNotice({ children }: { children: React.ReactNode }) {
  return (
    <View accessibilityLiveRegion="polite" className="rounded-xl bg-danger-soft px-3 py-2.5">
      <Text className="font-sans text-[13.5px] leading-[19px] text-danger-ink">{children}</Text>
    </View>
  );
}

function FieldError({ children }: { children?: string }) {
  return children ? <Text className="mt-1 font-sans text-[12.5px] text-danger">{children}</Text> : null;
}

function NumField({
  label, unit, value, error, keyboardType, onChange,
}: {
  label: string; unit: string; value: string; error?: string;
  keyboardType: 'number-pad' | 'decimal-pad'; onChange: (v: string) => void;
}) {
  return (
    <View className="flex-1">
      <Text className="mb-1 font-sans-semibold text-[13px] text-ink-2">{label}</Text>
      <View className={`flex-row items-center rounded-xl border bg-card px-3 ${error ? 'border-danger' : 'border-line'}`}>
        <TextInput
          value={value}
          onChangeText={onChange}
          keyboardType={keyboardType}
          accessibilityLabel={`${label} en ${unit}`}
          className="min-w-0 flex-1 py-3 font-sans text-base text-ink"
          style={{ fontSize: 16 }}
        />
        <Text className="ml-1 font-sans text-sm text-muted">{unit}</Text>
      </View>
      <FieldError>{error}</FieldError>
    </View>
  );
}

function Segmented({
  label, options, value, error, onChange,
}: { label?: string; options: ProfileOption[]; value: string; error?: string; onChange: (v: string) => void }) {
  const colors = useColors();
  return (
    <View>
      {label ? <Text className="mb-1 font-sans-semibold text-[13px] text-ink-2">{label}</Text> : null}
      <View className="flex-row rounded-xl bg-line-2 p-[3px]" accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const on = value === o.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              className="min-h-[38px] flex-1 items-center justify-center rounded-[9px] py-2"
              style={on ? { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 } : undefined}
            >
              <Text className="font-sans-semibold text-sm" style={{ color: on ? colors.ink : colors.muted }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <FieldError>{error}</FieldError>
    </View>
  );
}

function Choices({
  label, options, value, error, onChange,
}: { label: string; options: ProfileOption[]; value: string; error?: string; onChange: (v: string) => void }) {
  const colors = useColors();
  return (
    <View>
      <Text className="mb-1 font-sans-semibold text-[13px] text-ink-2">{label}</Text>
      <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const on = value === o.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              className="flex-row items-center rounded-xl border px-4 py-3"
              style={{ borderColor: on ? colors.ink : colors.line, backgroundColor: on ? colors.night : colors.card }}
            >
              <View className="flex-1">
                <Text className="font-sans-semibold text-[15px]" style={{ color: on ? colors.nightInk : colors.ink }}>{o.label}</Text>
                {o.detail && (
                  <Text className="mt-0.5 font-sans text-[13px]" style={{ color: on ? colors.nightMuted : colors.muted }}>{o.detail}</Text>
                )}
              </View>
              {on && <Ionicons name="checkmark" size={18} color={colors.volt} />}
            </Pressable>
          );
        })}
      </View>
      <FieldError>{error}</FieldError>
    </View>
  );
}

function PrimaryButton({
  children, busy, onPress, danger,
}: { children: React.ReactNode; busy?: boolean; onPress: () => void; danger?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ busy }}
      className={`min-h-[52px] flex-row items-center justify-center gap-2 rounded-2xl ${danger ? 'bg-danger' : 'bg-ink'}`}
      style={{ opacity: busy ? 0.75 : 1 }}
    >
      {busy && <ActivityIndicator color={colors.paper} size="small" />}
      <Text className="font-sans-bold text-base text-paper">{children}</Text>
    </Pressable>
  );
}

function AccountRow({ label, danger, busy, onPress }: { label: string; danger?: boolean; busy?: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      className="flex-row items-center justify-between border-b border-line py-3 active:opacity-60"
    >
      <Text className={`font-sans-semibold text-[15px] ${danger ? 'text-danger' : 'text-ink'}`}>{label}</Text>
      {busy ? <ActivityIndicator size="small" color={colors.ink} /> : <Ionicons name="chevron-forward" size={16} color={colors.muted} />}
    </Pressable>
  );
}

const APPEARANCE: { value: AppearancePref; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

/** Sistema / Claro / Oscuro. Se guarda en el teléfono, no en la cuenta. */
function AppearanceSection() {
  const { preference, setPreference } = useTheme();
  return (
    <View>
      <SectionTitle>Apariencia</SectionTitle>
      <Segmented
        options={APPEARANCE}
        value={preference}
        onChange={(v) => setPreference(v as AppearancePref)}
      />
      <Text className="mt-2 font-sans text-[13px] text-muted">Sistema sigue el modo claro u oscuro de tu teléfono.</Text>
    </View>
  );
}

/** Capi (V1): el aviso sobre el campo de escritura con la meta cumplida. Se guarda en el teléfono. */
function CapiSection() {
  const colors = useColors();
  const remind = useCapiPrefs((s) => s.remindAtMeta);
  return (
    <View>
      <SectionTitle>Capi</SectionTitle>
      <View className="flex-row items-center justify-between gap-3">
        <Text className="flex-1 font-sans-semibold text-[15px] text-ink">Recordarme cuando cumplí la meta</Text>
        <Switch
          value={remind}
          onValueChange={(on) => useCapiPrefs.getState().setRemindAtMeta(on)}
          accessibilityLabel="Recordarme cuando cumplí la meta"
          trackColor={{ false: colors.line, true: colors.volt }}
          thumbColor={Platform.OS === 'android' ? '#FFFFFF' : undefined}
          ios_backgroundColor={colors.line}
        />
      </View>
      <Text className="mt-2 font-sans text-[13px] text-muted">
        Al empezar a escribir en Registrar con la meta de hoy cumplida, Capi te lo recuerda una vez al día.
      </Text>
    </View>
  );
}

/** Hoja inferior para eliminar la cuenta: pide la contraseña y aclara que no se puede deshacer. */
function DeleteAccountSheet({ visible, onClose, onDeleted }: { visible: boolean; onClose: () => void; onDeleted: () => void }) {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setPassword('');
    setError('');
    onClose();
  };

  const confirm = async () => {
    if (!password) {
      setError('Escribe tu contraseña.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.delete('/auth/delete-account/', { data: { password } });
      setBusy(false);
      onClose();
      onDeleted();
    } catch (e) {
      setError((e as AxiosError)?.response?.status === 400 ? 'Contraseña incorrecta.' : requestErrorMessage(e, 'eliminar la cuenta'));
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable className="flex-1" style={{ backgroundColor: colors.scrim }} onPress={close} accessibilityLabel="Cerrar" />
        <View
          accessibilityViewIsModal
          className="gap-3.5 rounded-t-[20px] bg-paper px-[22px] pt-[18px]"
          style={{
            paddingBottom: Math.max(insets.bottom, 22),
            shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: -6 }, elevation: 12,
          }}
        >
          <Text className="font-num-bold text-2xl uppercase leading-[26px] text-ink" accessibilityRole="header">Eliminar cuenta</Text>
          <Text className="font-sans text-sm leading-[20px] text-ink-2">Se borran tu cuenta y todos tus registros. No se puede deshacer.</Text>
          <View>
            <Text className="mb-1 font-sans-semibold text-[13px] text-ink-2">Escribe tu contraseña para confirmar</Text>
            <TextInput
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                setError('');
              }}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              autoFocus
              onSubmitEditing={confirm}
              accessibilityLabel="Contraseña"
              className={`rounded-xl border bg-card px-4 py-3 font-sans text-ink ${error ? 'border-danger' : 'border-line'}`}
              style={{ fontSize: 16 }}
            />
            <FieldError>{error}</FieldError>
          </View>
          <PrimaryButton danger busy={busy} onPress={confirm}>{busy ? 'Eliminando…' : 'Eliminar mi cuenta'}</PrimaryButton>
          <Pressable onPress={close} className="self-center py-1" accessibilityRole="button">
            <Text className="font-sans-semibold text-sm text-ink-2 underline">Cancelar</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
