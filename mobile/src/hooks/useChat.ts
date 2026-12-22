import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useAppStore } from '../stores/useAppStore';
import api from '../services/api';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { showToast } from '../stores/useToast';
import { selectGordo, selectMetaShownToday, useCapi } from '../stores/useCapi';
import { celebrationFor } from '../utils/capiCelebration';
import { targetsOf } from '../utils/targets';
import { CAPI_RUNNER } from '../components/capi/frames';

export interface ScanPhoto {
  uri: string;
  width: number;
  height: number;
}

// Vercel limita el cuerpo de la petición a ~4.5 MB: reducir la foto antes de subirla
// (mismo tamaño y calidad que la web: lado mayor 1600 px, JPEG 85 %).
const compressImage = async ({ uri, width, height }: ScanPhoto, maxSide = 1600): Promise<string> => {
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > maxSide) {
    ctx.resize(width >= height ? { width: maxSide } : { height: maxSide });
  }
  const image = await ctx.renderAsync();
  const result = await image.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  return result.uri;
};

export const useChat = () => {
  const { addMessage, updateMessage, setAiTyping, isAiTyping, updateDailyProgress, currentSessionMessages } =
    useAppStore();
  const queryClient = useQueryClient();

  const applyResponse = (idx: number, data: any) => {
    // Cómo estaba el día antes de este registro (para la celebración de Capi).
    const prev = useAppStore.getState();
    const before = { consumed: prev.dailyProgress.caloriesConsumed, burned: prev.dailyProgress.caloriesBurned };
    const hadRowsToday = prev.todayMeals.length + prev.todayExercises.length > 0;
    if (data.user_message) updateMessage(idx, data.user_message);
    addMessage(data.assistant_message);
    // Registros nuevos: foods_logged / exercises_logged. extracted_data también trae las tarjetas
    // de lo corregido (Fase 8.4), y eso no es un registro nuevo (D9 del análisis de la Fase C).
    const foodsNew = data.foods_logged?.length ?? 0;
    const exercisesNew = data.exercises_logged?.length ?? 0;
    if (foodsNew + exercisesNew > 0) {
      // Vibración de éxito y Capi feliz cuando se registró comida o ejercicio.
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const capi = useCapi.getState();
      capi.play('feliz');
      // C.3: comer o correr y la celebración (reglas en utils/capiCelebration.ts).
      const plan = celebrationFor({
        foodsNew,
        exercisesNew,
        before,
        after: { consumed: data.daily_update.calories_consumed, burned: data.daily_update.calories_burned },
        target: targetsOf(prev.user?.profile).kcal,
        hadRowsToday,
        metaShownToday: selectMetaShownToday(capi),
      });
      capi.celebrate(plan, CAPI_RUNNER[selectGordo(capi) ? 'gordo' : 'normal'].crossMs);
    }
    // La IA falló o llegó al límite de Groq: el servidor responde, pero marca el mensaje.
    if (data.assistant_message?.extracted_data?.ai_error) useCapi.getState().reportError();
    const d = data.daily_update;
    updateDailyProgress({
      caloriesConsumed: d.calories_consumed,
      caloriesBurned: d.calories_burned,
      netCalories: d.net_calories,
      calorieTarget: d.calorie_target,
      progressPct: d.progress_pct,
      proteinG: d.protein_g,
      carbsG: d.carbs_g,
      fatG: d.fat_g,
    });
    queryClient.invalidateQueries({ queryKey: ['dailyProgress'] });
    queryClient.invalidateQueries({ queryKey: ['meals-today'] });
    queryClient.invalidateQueries({ queryKey: ['exercises-today'] });
  };

  const sendMessage = async (content: string, mode: string = 'register') => {
    const idx = useAppStore.getState().currentSessionMessages.length;
    addMessage({ role: 'user', content, message_type: 'text', created_at: new Date().toISOString() });
    setAiTyping(true);
    try {
      const { data } = await api.post('/chat/message/', { message: content, mode });
      applyResponse(idx, data);
    } catch (error) {
      console.error('sendMessage failed', error);
      useCapi.getState().reportError();
      showToast('No se pudo enviar el mensaje. Revisa tu conexión e intenta de nuevo.');
    } finally {
      setAiTyping(false);
    }
  };

  const sendScan = async (photo: ScanPhoto) => {
    const idx = useAppStore.getState().currentSessionMessages.length;
    // La foto local se muestra de inmediato; el servidor la reemplaza por su miniatura.
    addMessage({
      role: 'user',
      content: 'Escaneando etiqueta…',
      message_type: 'text',
      created_at: new Date().toISOString(),
      extracted_data: { image_data: photo.uri },
    });
    setAiTyping(true);
    useCapi.getState().setScanning(true);
    try {
      const uri = await compressImage(photo);
      const form = new FormData();
      form.append('image', { uri, type: 'image/jpeg', name: 'scan.jpg' } as unknown as Blob);
      const { data } = await api.post('/chat/scan/', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      });
      applyResponse(idx, data);
    } catch (error) {
      console.error('sendScan failed', error);
      useCapi.getState().reportError();
      updateMessage(idx, {
        content: 'No se pudo escanear la etiqueta. Intenta tomar una foto más clara.',
      });
    } finally {
      setAiTyping(false);
      useCapi.getState().setScanning(false);
    }
  };

  return { sendMessage, sendScan, messages: currentSessionMessages, isTyping: isAiTyping };
};
