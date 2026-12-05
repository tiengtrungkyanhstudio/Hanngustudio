import { sanitizeMediaUrl } from '@/lib/types';

export interface PlayVocabAudioOptions {
  hanzi: string;
  audioUrl?: string;
  audioRef: { current: HTMLAudioElement | null };
  onStart?: () => void;
  onEnd?: () => void;
}

function speakWithSynthesis(
  text: string,
  onStart?: () => void,
  onEnd?: () => void
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onEnd?.();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = 0.85;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  onStart?.();
  window.speechSynthesis.speak(utterance);
}

function playTtsEndpoint(
  text: string,
  audioRef: { current: HTMLAudioElement | null },
  onStart?: () => void,
  onEnd?: () => void
) {
  if (!text.trim()) {
    onEnd?.();
    return;
  }
  const ttsAudio = new Audio(`/api/tts?text=${encodeURIComponent(text)}`);
  audioRef.current = ttsAudio;
  onStart?.();
  ttsAudio.onended = () => onEnd?.();
  ttsAudio.onerror = () => {
    speakWithSynthesis(text, onStart, onEnd);
  };
  void ttsAudio.play().catch(() => {
    speakWithSynthesis(text, onStart, onEnd);
  });
}

export function playVocabAudio({
  hanzi,
  audioUrl,
  audioRef,
  onStart,
  onEnd,
}: PlayVocabAudioOptions) {
  if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current = null;
  }

  const safeAudioUrl = sanitizeMediaUrl(audioUrl);
  if (safeAudioUrl) {
    const audio = new Audio(safeAudioUrl);
    audioRef.current = audio;
    onStart?.();
    audio.onended = () => onEnd?.();
    audio.onerror = () => {
      playTtsEndpoint(hanzi, audioRef, onStart, onEnd);
    };
    void audio.play().catch(() => {
      playTtsEndpoint(hanzi, audioRef, onStart, onEnd);
    });
    return;
  }

  playTtsEndpoint(hanzi, audioRef, onStart, onEnd);
}
