import {
  normalizePlaybackSpeed,
  normalizeVoiceGender,
  sanitizeMediaUrl,
  type PlaybackSpeed,
  type VoiceGender,
} from '@/lib/types';

export interface PlayVocabAudioOptions {
  hanzi: string;
  audioUrl?: string;
  rate?: PlaybackSpeed | number;
  voice?: VoiceGender;
  tag?: string;
  audioRef?: { current: HTMLAudioElement | null };
  onStart?: () => void;
  onEnd?: () => void;
}

export interface SpeakBeijingOptions {
  rate?: PlaybackSpeed | number;
  voice?: VoiceGender;
  tag?: string;
  onStart?: () => void;
  onEnd?: () => void;
}

export type TtsPlaybackPhase = 'idle' | 'loading' | 'playing';

export interface TtsPlaybackSnapshot {
  phase: TtsPlaybackPhase;
  activeTag: string | null;
  activeText: string | null;
  usingFallback: boolean;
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

const PREFERRED_FEMALE_VOICE_NAMES = [
  'xiaoxiao',
  'tingting',
  'ting-ting',
  'xiaoyi',
  'huihui',
  'yaoyao',
  'yu-shu',
  'google 普通话',
  'female',
  '女',
];

const PREFERRED_MALE_VOICE_NAMES = [
  'yunxi',
  'yunjian',
  'yunyang',
  'kangkang',
  'li-mu',
  'yunze',
  'male',
  '男',
];

const PREFERRED_MAINLAND_VOICE_NAMES = [
  ...PREFERRED_FEMALE_VOICE_NAMES,
  ...PREFERRED_MALE_VOICE_NAMES,
  '普通话（中国大陆）',
  '普通话(中国大陆)',
  '中国大陆',
  'mainland',
  'beijing',
];

const SENTENCE_PAUSE_MS = 280;
const MAX_CHUNK_CHARS = 140;
const MAX_BLOB_CACHE_ENTRIES = 30;

let cachedVoices: SpeechSynthesisVoice[] = [];
let voiceListenerAttached = false;
let blobCacheCleanupAttached = false;

let activeDefaultVoice: VoiceGender = 'female';
let activeDefaultSpeed: PlaybackSpeed = 1.0;

const audioBlobUrlCache = new Map<string, string>();
const inflightBlobRequests = new Map<string, Promise<string>>();

let sharedAudioEl: HTMLAudioElement | null = null;
let currentAbortController: AbortController | null = null;
let currentPauseTimer: ReturnType<typeof setTimeout> | null = null;
let playbackToken = 0;

let playbackSnapshot: TtsPlaybackSnapshot = {
  phase: 'idle',
  activeTag: null,
  activeText: null,
  usingFallback: false,
};

const playbackListeners = new Set<(snap: TtsPlaybackSnapshot) => void>();

function emitPlaybackSnapshot(next: TtsPlaybackSnapshot) {
  playbackSnapshot = next;
  for (const listener of playbackListeners) {
    try {
      listener(playbackSnapshot);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getTtsPlaybackSnapshot(): TtsPlaybackSnapshot {
  return playbackSnapshot;
}

export function subscribeTtsPlayback(
  listener: (snap: TtsPlaybackSnapshot) => void
): () => void {
  playbackListeners.add(listener);
  listener(playbackSnapshot);
  return () => {
    playbackListeners.delete(listener);
  };
}

export function setActiveBeijingTtsPreferences(prefs: {
  voiceGender?: VoiceGender;
  playbackSpeed?: PlaybackSpeed;
}) {
  if (prefs.voiceGender !== undefined) {
    activeDefaultVoice = normalizeVoiceGender(prefs.voiceGender);
  }
  if (prefs.playbackSpeed !== undefined) {
    activeDefaultSpeed = normalizePlaybackSpeed(prefs.playbackSpeed);
  }
}

function normalizeSpeechRate(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return activeDefaultSpeed;
  return Math.round(Math.max(0.5, Math.min(1.5, num)) * 100) / 100;
}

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

function isMainlandCnLang(langRaw: string): boolean {
  const langNorm = langRaw.toLowerCase().replace(/_/g, '-');
  return (
    langNorm === 'zh-cn' ||
    langNorm.startsWith('zh-cn-') ||
    langNorm === 'zh-hans-cn' ||
    langNorm === 'cmn-cn' ||
    langNorm === 'cmn-hans-cn'
  );
}

export function selectBeijingMandarinVoice(
  voices: SpeechSynthesisVoice[],
  preferredGender: VoiceGender = activeDefaultVoice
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

  const genderList =
    preferredGender === 'male'
      ? PREFERRED_MALE_VOICE_NAMES
      : PREFERRED_FEMALE_VOICE_NAMES;

  // Priority 1: Mainland zh-CN voice matching requested gender
  const genderCnMatch = eligible.find((v) => {
    const nameNorm = `${v.name || ''} ${v.voiceURI || ''}`.toLowerCase();
    return (
      isMainlandCnLang(v.lang || '') &&
      genderList.some((token) => nameNorm.includes(token))
    );
  });
  if (genderCnMatch) return genderCnMatch;

  // Priority 2: Any eligible Chinese voice matching requested gender
  const genderAnyMatch = eligible.find((v) => {
    const nameNorm = `${v.name || ''} ${v.voiceURI || ''}`.toLowerCase();
    return genderList.some((token) => nameNorm.includes(token));
  });
  if (genderAnyMatch) return genderAnyMatch;

  // Priority 3: Preferred Mainland voice name in zh-CN
  const rank1 = eligible.find((v) => {
    const nameNorm = (v.name || '').toLowerCase();
    return (
      isMainlandCnLang(v.lang || '') &&
      PREFERRED_MAINLAND_VOICE_NAMES.some((preferred) => nameNorm.includes(preferred))
    );
  });
  if (rank1) return rank1;

  // Priority 4: Any strict zh-CN / cmn-CN Mainland China voice
  const rank2 = eligible.find((v) => isMainlandCnLang(v.lang || ''));
  if (rank2) return rank2;

  // Priority 5: Preferred Mainland voice name with generic zh tag
  const rank3 = eligible.find((v) => {
    const nameNorm = (v.name || '').toLowerCase();
    return PREFERRED_MAINLAND_VOICE_NAMES.some((preferred) => nameNorm.includes(preferred));
  });
  if (rank3) return rank3;

  return eligible[0] ?? null;
}

/**
 * Clean formatting artifacts while keeping Chinese punctuation (，。！？；：)
 * and split long passages into natural sentence chunks for prosody & pauses.
 */
export function prepareChineseSpeechChunks(rawText: string): string[] {
  const cleaned = rawText
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[*_`~#<>[\]]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();

  if (!cleaned) return [];

  const sentencePieces = cleaned
    .split(/(?<=[。！？；\n.!?;])/g)
    .map((part) => part.trim())
    .filter(Boolean);

  const chunks: string[] = [];

  for (const sentence of sentencePieces) {
    if (sentence.length <= MAX_CHUNK_CHARS) {
      chunks.push(sentence);
      continue;
    }

    // Split overly long sentences gently on Chinese/ASCII commas or colons
    const subParts = sentence
      .split(/(?<=[，,、：:])/g)
      .map((s) => s.trim())
      .filter(Boolean);

    let buffer = '';
    for (const sub of subParts) {
      if (!buffer) {
        buffer = sub;
      } else if (buffer.length + sub.length <= MAX_CHUNK_CHARS) {
        buffer += sub;
      } else {
        chunks.push(buffer);
        buffer = sub;
      }
    }
    if (buffer) {
      chunks.push(buffer);
    }
  }

  return chunks.length > 0 ? chunks : [cleaned];
}

function getSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = 'auto';
  }
  return sharedAudioEl;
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

export function stopBeijingTTS(): void {
  playbackToken += 1;

  if (currentAbortController) {
    try {
      currentAbortController.abort();
    } catch {
      // Ignore abort errors
    }
    currentAbortController = null;
  }

  if (currentPauseTimer) {
    clearTimeout(currentPauseTimer);
    currentPauseTimer = null;
  }

  if (sharedAudioEl) {
    try {
      sharedAudioEl.pause();
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.removeAttribute('src');
      sharedAudioEl.load();
    } catch {
      // Ignore reset errors
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speechSynthesis cancel errors
    }
  }

  if (playbackSnapshot.phase !== 'idle' || playbackSnapshot.activeTag !== null) {
    emitPlaybackSnapshot({
      phase: 'idle',
      activeTag: null,
      activeText: null,
      usingFallback: false,
    });
  }
}

export function clearVocabAudioCache(): void {
  for (const objectUrl of audioBlobUrlCache.values()) {
    try {
      URL.revokeObjectURL(objectUrl);
    } catch {
      // Ignore revoke errors
    }
  }
  audioBlobUrlCache.clear();
}

function attachBlobCacheCleanup(): void {
  if (blobCacheCleanupAttached || typeof window === 'undefined') return;
  blobCacheCleanupAttached = true;
  window.addEventListener('pagehide', clearVocabAudioCache, { passive: true });
}

function setCacheEntry(cacheKey: string, objectUrl: string) {
  attachBlobCacheCleanup();

  if (audioBlobUrlCache.has(cacheKey)) {
    const prevUrl = audioBlobUrlCache.get(cacheKey);
    audioBlobUrlCache.delete(cacheKey);
    if (prevUrl && prevUrl !== objectUrl) {
      try {
        URL.revokeObjectURL(prevUrl);
      } catch {
        // Ignore revoke errors
      }
    }
  } else if (audioBlobUrlCache.size >= MAX_BLOB_CACHE_ENTRIES) {
    const oldestKey = audioBlobUrlCache.keys().next().value;
    if (oldestKey) {
      const oldUrl = audioBlobUrlCache.get(oldestKey);
      audioBlobUrlCache.delete(oldestKey);
      if (oldUrl) {
        try {
          URL.revokeObjectURL(oldUrl);
        } catch {
          // Ignore revoke errors
        }
      }
    }
  }

  audioBlobUrlCache.set(cacheKey, objectUrl);
}

async function fetchNeuralChunkBlobUrl(
  chunkText: string,
  voice: VoiceGender,
  rate: number,
  signal?: AbortSignal
): Promise<string> {
  const cacheKey = `${chunkText}::${voice}::${rate}`;
  const cached = audioBlobUrlCache.get(cacheKey);
  if (cached) {
    // Refresh insertion order for true LRU eviction
    audioBlobUrlCache.delete(cacheKey);
    audioBlobUrlCache.set(cacheKey, cached);
    return cached;
  }

  const existingPromise = inflightBlobRequests.get(cacheKey);
  if (existingPromise) {
    return existingPromise;
  }

  const requestPromise = (async () => {
    const params = new URLSearchParams({
      text: chunkText,
      voice,
      rate: String(rate),
    });
    const response = await fetch(`/api/tts?${params.toString()}`, {
      method: 'GET',
      signal,
    });
    if (!response.ok) {
      throw new Error(`TTS HTTP ${response.status}`);
    }
    const blob = await response.blob();
    if (!blob || blob.size === 0) {
      throw new Error('Empty audio blob.');
    }
    const objectUrl = URL.createObjectURL(blob);
    setCacheEntry(cacheKey, objectUrl);
    return objectUrl;
  })();

  inflightBlobRequests.set(cacheKey, requestPromise);
  try {
    return await requestPromise;
  } finally {
    inflightBlobRequests.delete(cacheKey);
  }
}

function waitNaturalPause(ms: number, token: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (token !== playbackToken) {
      resolve(false);
      return;
    }
    currentPauseTimer = setTimeout(() => {
      currentPauseTimer = null;
      resolve(token === playbackToken);
    }, ms);
  });
}

function playAudioUrlOnce(url: string, playbackRate: number, token: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = getSharedAudioElement();
    if (!audio || token !== playbackToken) {
      resolve();
      return;
    }

    let settled = false;
    const finishOk = () => {
      if (settled) return;
      settled = true;
      audio.onended = null;
      audio.onerror = null;
      resolve();
    };
    const finishErr = (err: Error) => {
      if (settled) return;
      settled = true;
      audio.onended = null;
      audio.onerror = null;
      reject(err);
    };

    audio.src = url;
    applyAudioPlaybackRate(audio, normalizePlaybackSpeed(playbackRate));
    audio.onended = finishOk;
    audio.onerror = () => finishErr(new Error('Audio element error'));
    void audio.play().catch((err) => {
      finishErr(err instanceof Error ? err : new Error('Audio playback rejected'));
    });
  });
}

async function speakChunksWithSynthesis(
  chunks: string[],
  voiceGender: VoiceGender,
  rate: number,
  token: number,
  tag: string | null,
  rawText: string
): Promise<void> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || chunks.length === 0) {
    return;
  }

  warmUpMandarinVoices();
  const availableVoices =
    cachedVoices.length > 0 ? cachedVoices : window.speechSynthesis.getVoices();
  const preferredVoice = selectBeijingMandarinVoice(availableVoices, voiceGender);

  emitPlaybackSnapshot({
    phase: 'playing',
    activeTag: tag,
    activeText: rawText,
    usingFallback: true,
  });

  for (let i = 0; i < chunks.length; i += 1) {
    if (token !== playbackToken) return;
    const chunk = chunks[i];

    await new Promise<void>((resolve) => {
      if (token !== playbackToken) {
        resolve();
        return;
      }

      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }

      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = 'zh-CN';
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }
      utterance.rate = rate;
      utterance.pitch = 1.0;

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };

      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    });

    if (token !== playbackToken) return;
    if (i < chunks.length - 1) {
      const stillActive = await waitNaturalPause(SENTENCE_PAUSE_MS, token);
      if (!stillActive) return;
    }
  }
}

async function runNeuralPipeline(
  rawText: string,
  voice: VoiceGender,
  rate: number,
  tag: string | null,
  onStart?: () => void,
  onEnd?: () => void
): Promise<void> {
  stopBeijingTTS();
  const token = playbackToken;

  const chunks = prepareChineseSpeechChunks(rawText);
  if (chunks.length === 0 || typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  onStart?.();
  emitPlaybackSnapshot({
    phase: 'loading',
    activeTag: tag,
    activeText: rawText,
    usingFallback: false,
  });

  const controller = new AbortController();
  currentAbortController = controller;

  try {
    for (let i = 0; i < chunks.length; i += 1) {
      if (token !== playbackToken) return;

      const chunk = chunks[i];
      const objectUrl = await fetchNeuralChunkBlobUrl(
        chunk,
        voice,
        rate,
        controller.signal
      );

      if (token !== playbackToken) return;

      // Prefetch next sentence chunk in background for seamless multi-sentence flow
      if (i + 1 < chunks.length) {
        void fetchNeuralChunkBlobUrl(
          chunks[i + 1],
          voice,
          rate,
          controller.signal
        ).catch(() => {});
      }

      emitPlaybackSnapshot({
        phase: 'playing',
        activeTag: tag,
        activeText: rawText,
        usingFallback: false,
      });

      await playAudioUrlOnce(objectUrl, 1.0, token);

      if (token !== playbackToken) return;
      if (i < chunks.length - 1) {
        emitPlaybackSnapshot({
          phase: 'playing',
          activeTag: tag,
          activeText: rawText,
          usingFallback: false,
        });
        const stillActive = await waitNaturalPause(SENTENCE_PAUSE_MS, token);
        if (!stillActive) return;
      }
    }
  } catch (err) {
    if (token !== playbackToken) return;
    if (err instanceof Error && err.name === 'AbortError') return;

    // Fallback automatically to browser speechSynthesis (zh-CN Male/Female)
    await speakChunksWithSynthesis(chunks, voice, rate, token, tag, rawText);
  } finally {
    if (currentAbortController === controller) {
      currentAbortController = null;
    }
    if (token === playbackToken) {
      emitPlaybackSnapshot({
        phase: 'idle',
        activeTag: null,
        activeText: null,
        usingFallback: false,
      });
    }
    onEnd?.();
  }
}

export function speakBeijingMandarin(
  text: string,
  rateOrOptions: number | SpeakBeijingOptions = activeDefaultSpeed,
  onStartArg?: () => void,
  onEndArg?: () => void
) {
  let rate: number = activeDefaultSpeed;
  let voice: VoiceGender = activeDefaultVoice;
  let tag: string | null = null;
  let onStart = onStartArg;
  let onEnd = onEndArg;

  if (typeof rateOrOptions === 'object' && rateOrOptions !== null) {
    rate = normalizeSpeechRate(rateOrOptions.rate ?? activeDefaultSpeed);
    voice = normalizeVoiceGender(rateOrOptions.voice ?? activeDefaultVoice);
    tag = rateOrOptions.tag ?? null;
    onStart = rateOrOptions.onStart;
    onEnd = rateOrOptions.onEnd;
  } else {
    rate = normalizeSpeechRate(rateOrOptions);
  }

  const clean = text.trim();
  if (!clean || typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  void runNeuralPipeline(clean, voice, rate, tag, onStart, onEnd);
}

export function playVocabAudio({
  hanzi,
  audioUrl,
  rate = activeDefaultSpeed,
  voice = activeDefaultVoice,
  tag,
  audioRef,
  onStart,
  onEnd,
}: PlayVocabAudioOptions) {
  const safeRate = normalizePlaybackSpeed(rate);
  const safeVoice = normalizeVoiceGender(voice);

  if (audioRef?.current) {
    audioRef.current.pause();
    audioRef.current = null;
  }

  const safeAudioUrl = sanitizeMediaUrl(audioUrl);
  if (safeAudioUrl) {
    stopBeijingTTS();
    const token = playbackToken;
    const audio = new Audio(safeAudioUrl);
    audio.preload = 'auto';
    applyAudioPlaybackRate(audio, safeRate);

    audio.addEventListener('loadedmetadata', () => {
      applyAudioPlaybackRate(audio, safeRate);
    });
    audio.addEventListener('play', () => {
      applyAudioPlaybackRate(audio, safeRate);
    });

    if (audioRef) {
      audioRef.current = audio;
    }

    onStart?.();
    emitPlaybackSnapshot({
      phase: 'playing',
      activeTag: tag ?? hanzi,
      activeText: hanzi,
      usingFallback: false,
    });

    const handleFinish = () => {
      if (token === playbackToken) {
        emitPlaybackSnapshot({
          phase: 'idle',
          activeTag: null,
          activeText: null,
          usingFallback: false,
        });
      }
      onEnd?.();
    };

    audio.onended = handleFinish;
    audio.onerror = () => {
      speakBeijingMandarin(hanzi, {
        rate: safeRate,
        voice: safeVoice,
        tag: tag ?? hanzi,
        onStart,
        onEnd,
      });
    };
    void audio.play().catch(() => {
      speakBeijingMandarin(hanzi, {
        rate: safeRate,
        voice: safeVoice,
        tag: tag ?? hanzi,
        onStart,
        onEnd,
      });
    });
    return;
  }

  speakBeijingMandarin(hanzi, {
    rate: safeRate,
    voice: safeVoice,
    tag: tag ?? hanzi,
    onStart,
    onEnd,
  });
}
