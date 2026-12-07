'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import {
  getTtsPlaybackSnapshot,
  playVocabAudio,
  speakBeijingMandarin,
  stopBeijingTTS,
  subscribeTtsPlayback,
  type PlayVocabAudioOptions,
  type SpeakBeijingOptions,
  type TtsPlaybackSnapshot,
} from '@/lib/vocabAudio';

export function useBeijingTTS() {
  const { playbackSpeed, setPlaybackSpeed, voiceGender, setVoiceGender } = useSiteSettings();
  const [playback, setPlayback] = useState<TtsPlaybackSnapshot>(() =>
    getTtsPlaybackSnapshot()
  );

  useEffect(() => {
    return subscribeTtsPlayback(setPlayback);
  }, []);

  const speak = useCallback(
    (text: string, options: SpeakBeijingOptions = {}) => {
      speakBeijingMandarin(text, {
        rate: options.rate ?? playbackSpeed,
        voice: options.voice ?? voiceGender,
        tag: options.tag,
        onStart: options.onStart,
        onEnd: options.onEnd,
      });
    },
    [playbackSpeed, voiceGender]
  );

  const playVocab = useCallback(
    (options: Omit<PlayVocabAudioOptions, 'voice'> & { voice?: PlayVocabAudioOptions['voice'] }) => {
      playVocabAudio({
        ...options,
        rate: options.rate ?? playbackSpeed,
        voice: options.voice ?? voiceGender,
      });
    },
    [playbackSpeed, voiceGender]
  );

  const stop = useCallback(() => {
    stopBeijingTTS();
  }, []);

  return {
    voiceGender,
    setVoiceGender,
    playbackSpeed,
    setPlaybackSpeed,
    phase: playback.phase,
    isLoading: playback.phase === 'loading',
    isPlaying: playback.phase === 'playing',
    isActive: playback.phase !== 'idle',
    activeTag: playback.activeTag,
    activeText: playback.activeText,
    usingFallback: playback.usingFallback,
    speak,
    playVocab,
    stop,
  };
}
