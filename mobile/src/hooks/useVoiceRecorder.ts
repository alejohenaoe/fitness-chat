import { useCallback, useEffect, useRef, useState } from 'react';
import {
  useAudioRecorder,
  useAudioRecorderState,
  requestRecordingPermissionsAsync,
  RecordingPresets,
} from 'expo-audio';

export const MAX_RECORDING_SECONDS = 60;
export const WAVE_BARS = 20;

export type VoiceError = 'denied' | 'empty' | 'failed' | 'limit';

const MIN_DURATION_MS = 600;

// Convert expo-audio metering (dB, typically -60 to 0) to 0-1 scale.
const dbToLevel = (db: number | null | undefined) =>
  db != null ? Math.max(0, Math.min(1, (db + 60) / 60)) : 0.15;

export function useVoiceRecorder(onAudio: (uri: string) => void) {
  const [error, setError] = useState<VoiceError | null>(null);
  const [levels, setLevels] = useState<number[]>(() => Array(WAVE_BARS).fill(0));
  const cancelledRef = useRef(false);
  const onAudioRef = useRef(onAudio);
  onAudioRef.current = onAudio;

  // Refs to avoid stale closures in stable callbacks.
  const durationRef = useRef(0);
  const isRecordingRef = useRef(false);

  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const state = useAudioRecorderState(recorder, 90);

  // Keep refs in sync.
  useEffect(() => {
    durationRef.current = state.durationMillis ?? 0;
    isRecordingRef.current = state.isRecording;
  }, [state.durationMillis, state.isRecording]);

  // Update waveform bars while recording.
  useEffect(() => {
    if (!state.isRecording) {
      setLevels(Array(WAVE_BARS).fill(0));
      return;
    }
    setLevels((prev) => [...prev.slice(1), dbToLevel(state.metering)]);
  }, [state.durationMillis]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(async () => {
    setError(null);
    cancelledRef.current = false;
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) {
      setError('denied');
      return;
    }
    await recorder.prepareToRecordAsync();
    recorder.record({ forDuration: MAX_RECORDING_SECONDS });
  }, [recorder]);

  const stop = useCallback(async () => {
    if (!isRecordingRef.current) return;
    const duration = durationRef.current;
    await recorder.stop();
    if (cancelledRef.current) return;
    if (duration < MIN_DURATION_MS) {
      setError('empty');
      return;
    }
    const uri = recorder.uri;
    if (!uri) {
      setError('failed');
      return;
    }
    onAudioRef.current(uri);
  }, [recorder]);

  const cancel = useCallback(async () => {
    cancelledRef.current = true;
    if (isRecordingRef.current) await recorder.stop();
  }, [recorder]);

  return {
    recording: state.isRecording,
    seconds: Math.floor((state.durationMillis ?? 0) / 1000),
    levels,
    error,
    setError,
    start,
    stop,
    cancel,
  };
}
