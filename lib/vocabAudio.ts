import { normalizePlaybackSpeed, sanitizeMediaUrl, type PlaybackSpeed } from '@/lib/types';

export interface PlayVocabAudioOptions {
  hanzi: string;
  audioUrl?: string;
  rate?: PlaybackSpeed | number;
  audioRef: { current: HTMLAudioElement | null };
  onStart?: () => void;
  onEnd?: () => void;
}

const EXCLUDED_VOICE_PATTERNS = [
  'zh-tw',
  'zh_tw',
  'zh-hk',
  'zh_hk',
  'zh-mo',
  'zh_mo',
  'hant',
  'yue',
  'cantonese',
  'taiwan',
  'hong kong',
  'hongkong',
  'meijia',
  'mei-jia',
  'sinji',
  'sin-ji',
  '繁體',
  '繁体',
  '粵語',
  '粤语',
  '臺灣',
  '台灣',
  '台湾',
  '香港',
];

const PREFERRED_MAINLAND_VOICE_NAMES = [
  'tingting',
  'ting-ting',
  'google 普通话',
  '普通话（中国大陆）',
  '普通话(中国大陆)',
  '中国大陆',
  'xiaoxiao',
  'yunxi',
  'yunjian',
  'yunyang',
  'huihui',
  'yaoyao',
  'kangkang',
  'li-mu',
  'yu-shu',
  'mainland',
  'beijing',
];

let cachedVoices: SpeechSynthesisVoice[] = [];
let voiceListenerAttached = false;

export function warmUpMandarinVoices(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    cachedVoices = window.speechSynthesis.getVoices();
    if (!voiceListenerAttached) {
      voiceListenerAttached = true;
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        cachedVoices = window.speechSynthesis.getVoices();
      });
    }
  } catch {
    // Ignore environments where speechSynthesis restricts access
  }
}

export function isExcludedChineseVariant(voice: SpeechSynthesisVoice): boolean {
  const langNorm = (voice.lang || '').toLowerCase().replace(/_/g, '-');
  const nameNorm = (voice.name || '').toLowerCase();
  const uriNorm = (voice.voiceURI || '').toLowerCase();
  const combined = `${langNorm} ${nameNorm} ${uriNorm}`;
  return EXCLUDED_VOICE_PATTERNS.some((pattern) => combined.includes(pattern));
}

export function selectBeijingMandarinVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  const eligible = voices.filter((v) => {
    const langNorm = (v.lang || '').toLowerCase().replace(/_/g, '-');
    const isChinese =
      langNorm.startsWith('zh') ||
      langNorm.startsWith('cmn') ||
      (v.name || '').toLowerCase().includes('普通话');
    return isChinese && !isExcludedChineseVariant(v);
  });

  if (eligible.length === 0) return null;

  // Priority 1: Explicit zh-CN / cmn-CN voice with preferred Beijing/Mainland voice name
  const rank1 = eligible.find((v) => {
    const langNorm = (v.lang || '').toLowerCase().replace(/_/g, '-');
    const nameNorm = (v.name || '').toLowerCase();
    const isCnLang =
      langNorm === 'zh-cn' ||
      langNorm.startsWith('zh-cn-') ||
      langNorm === 'zh-hans-cn' ||
      langNorm === 'cmn-cn' ||
      langNorm === 'cmn-hans-cn';
    return (
      isCnLang &&
      PREFERRED_MAINLAND_VOICE_NAMES.some((preferred) => nameNorm.includes(preferred))
    );
  });
  if (rank1) return rank1;

  // Priority 2: Any strict zh-CN / cmn-CN Mainland China voice
  const rank2 = eligible.find((v) => {
    const langNorm = (v.lang || '').toLowerCase().replace(/_/g, '-');
    return (
      langNorm === 'zh-cn' ||
      langNorm.startsWith('zh-cn-') ||
      langNorm === 'zh-hans-cn' ||
      langNorm === 'cmn-cn' ||
      langNorm === 'cmn-hans-cn'
    );
  });
  if (rank2) return rank2;

  // Priority 3: Preferred Mainland voice name with generic zh / zh-Hans tag (still excludes TW/HK)
  const rank3 = eligible.find((v) => {
    const nameNorm = (v.name || '').toLowerCase();
    return PREFERRED_MAINLAND_VOICE_NAMES.some((preferred) => nameNorm.includes(preferred));
  });
  if (rank3) return rank3;

  // Priority 4: Generic zh / cmn voice without TW/HK/Yue markers
  return eligible[0] ?? null;
}

function applyAudioPlaybackRate(audio: HTMLAudioElement, rate: PlaybackSpeed) {
  audio.playbackRate = rate;
  audio.defaultPlaybackRate = rate;
  try {
    const audioWithPitch = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    audioWithPitch.preservesPitch = true;
    audioWithPitch.webkitPreservesPitch = true;
  } catch {
    // Ignore if browser does not expose preservesPitch
  }
}

function speakWithSynthesis(
  text: string,
  rate: PlaybackSpeed,
  onStart?: () => void,
  onEnd?: () => void
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onEnd?.();
    return;
  }

  warmUpMandarinVoices();
  const availableVoices =
    cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices();
  const preferredVoice = selectBeijingMandarinVoice(availableVoices);

  if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
    window.speechSynthesis.cancel();
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }
  utterance.rate = rate;
  utterance.pitch = 1.0;

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onEnd?.();
  };

  utterance.onend = finish;
  utterance.onerror = finish;
  onStart?.();
  window.speechSynthesis.speak(utterance);
}

export function speakBeijingMandarin(
  text: string,
  rate = 1.0,
  onStart?: () => void,
  onEnd?: () => void
) {
  const clean = text.trim();
  const safeRate = Number.isFinite(rate) ? Math.max(0.5, Math.min(1.5, rate)) : 1.0;
  if (!clean || typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  if ('speechSynthesis' in window) {
    try {
      warmUpMandarinVoices();
      const availableVoices =
        cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices();
      const preferredVoice = selectBeijingMandarinVoice(availableVoices);

      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = 'zh-CN';
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }
      utterance.rate = safeRate;
      utterance.pitch = 1.0;

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        onEnd?.();
      };

      utterance.onend = finish;
      utterance.onerror = finish;
      onStart?.();
      window.speechSynthesis.speak(utterance);
      return;
    } catch {
      // Fall through to /api/tts fallback if speechSynthesis throws
    }
  }

  const audio = new Audio(`/api/tts?text=${encodeURIComponent(clean)}`);
  applyAudioPlaybackRate(audio, normalizePlaybackSpeed(safeRate));
  onStart?.();
  audio.onended = () => onEnd?.();
  audio.onerror = () => onEnd?.();
  void audio.play().catch(() => onEnd?.());
}

function playTtsEndpoint(
  text: string,
  rate: PlaybackSpeed,
  audioRef: { current: HTMLAudioElement | null },
  onStart?: () => void,
  onEnd?: () => void
) {
  if (!text.trim()) {
    onEnd?.();
    return;
  }

  const ttsAudio = new Audio(`/api/tts?text=${encodeURIComponent(text)}`);
  ttsAudio.preload = 'auto';
  applyAudioPlaybackRate(ttsAudio, rate);

  ttsAudio.addEventListener('loadedmetadata', () => {
    applyAudioPlaybackRate(ttsAudio, rate);
  });
  ttsAudio.addEventListener('play', () => {
    applyAudioPlaybackRate(ttsAudio, rate);
  });

  audioRef.current = ttsAudio;
  onStart?.();
  ttsAudio.onended = () => onEnd?.();
  ttsAudio.onerror = () => {
    speakWithSynthesis(text, rate, onStart, onEnd);
  };
  void ttsAudio.play().catch(() => {
    speakWithSynthesis(text, rate, onStart, onEnd);
  });
}

export function playVocabAudio({
  hanzi,
  audioUrl,
  rate = 1.0,
  audioRef,
  onStart,
  onEnd,
}: PlayVocabAudioOptions) {
  const safeRate = normalizePlaybackSpeed(rate);

  if (audioRef.current) {
    audioRef.current.pause();
    audioRef.current = null;
  }

  const safeAudioUrl = sanitizeMediaUrl(audioUrl);
  if (safeAudioUrl) {
    const audio = new Audio(safeAudioUrl);
    audio.preload = 'auto';
    applyAudioPlaybackRate(audio, safeRate);

    audio.addEventListener('loadedmetadata', () => {
      applyAudioPlaybackRate(audio, safeRate);
    });
    audio.addEventListener('play', () => {
      applyAudioPlaybackRate(audio, safeRate);
    });

    audioRef.current = audio;
    onStart?.();
    audio.onended = () => onEnd?.();
    audio.onerror = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        speakBeijingMandarin(hanzi, safeRate, onStart, onEnd);
      } else {
        playTtsEndpoint(hanzi, safeRate, audioRef, onStart, onEnd);
      }
    };
    void audio.play().catch(() => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        speakBeijingMandarin(hanzi, safeRate, onStart, onEnd);
      } else {
        playTtsEndpoint(hanzi, safeRate, audioRef, onStart, onEnd);
      }
    });
    return;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    speakBeijingMandarin(hanzi, safeRate, onStart, onEnd);
    return;
  }

  playTtsEndpoint(hanzi, safeRate, audioRef, onStart, onEnd);
}
