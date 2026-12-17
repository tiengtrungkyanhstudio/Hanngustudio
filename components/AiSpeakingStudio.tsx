'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Keyboard,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Wand2,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { PhoneticAnalysisCard } from '@/components/PhoneticAnalysisCard';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { PracticalDialoguesSection } from '@/components/PracticalDialoguesSection';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import type { GrammarAnalysisResult } from '@/lib/chineseGrammarRules';
import {
  RECORD_TAIL_BUFFER_MS,
  evaluateAudioCaptureQuality,
  type PhoneticAnalysisResult,
} from '@/lib/phoneticAnalysisTypes';
import {
  analyzeHanziSequence,
  getNumberedTonePinyin,
  getToneMarkedPinyin,
  gradePronunciation,
  type GradedCharacterResult,
  type PronunciationGradeReport,
  type SyllableGradeLevel,
} from '@/lib/pronunciationGrader';
import {
  GRAMMAR_QUICK_EXAMPLES,
  SPEAKING_CATEGORIES,
  SPEAKING_PRACTICE_SAMPLES,
  type SpeakingCategory,
  type SpeakingSampleItem,
} from '@/lib/speakingPracticeData';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import type { PracticalDialogueRecord } from '@/lib/types';

interface GeminiApiCharResult {
  char: string;
  pinyin: string;
  status: 'correct' | 'tone_error' | 'wrong';
  tip: string;
}

type GeminiGradeApiResponse = Partial<PhoneticAnalysisResult> & {
  spokenText?: string;
  score?: number;
  charResults?: GeminiApiCharResult[];
  feedback?: string;
  error?: string;
};

interface GeminiTranscribeApiResponse {
  spokenText: string;
  error?: string;
}

const PREFERRED_AUDIO_MIME_TYPES = [
  'audio/mp4',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
] as const;

const MAX_RECORDING_SECONDS = 60;
const API_TIMEOUT_MS = 18000;
const SPEECH_AUDIO_BITRATE = 32000;
const COOLDOWN_SECONDS = 2;

const FRIENDLY_AI_BUSY_MESSAGE =
  'Máy chủ AI đang hơi đông người dùng một chút, bạn đợi 3 giây rồi bấm Đọc lại câu này nhé!';
const FRIENDLY_FREE_AI_BUSY_MESSAGE =
  'Máy chủ AI đang hơi đông người dùng một chút, bạn đợi 3 giây rồi bấm Nói tự do lại nhé!';

function sanitizeFriendlyApiError(
  rawMessage: unknown,
  statusCode?: number,
  fallbackMessage: string = FRIENDLY_AI_BUSY_MESSAGE
): string {
  if (statusCode === 503 || statusCode === 429 || statusCode === 502 || statusCode === 504) {
    return fallbackMessage;
  }
  if (typeof rawMessage !== 'string') {
    return fallbackMessage;
  }
  const trimmed = rawMessage.trim();
  if (!trimmed) {
    return fallbackMessage;
  }
  const lower = trimmed.toLowerCase();
  if (
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    lower.includes('"error"') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota') ||
    lower.includes('503') ||
    lower.includes('429') ||
    lower.includes('api_key')
  ) {
    return fallbackMessage;
  }
  return trimmed;
}

function getPreferredRecorderMimeType(): string {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return '';
  }
  if (typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  for (const candidate of PREFERRED_AUDIO_MIME_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) {
        return candidate;
      }
    } catch {
      // Continue checking fallbacks
    }
  }
  return '';
}

function createSpeechMediaRecorder(stream: MediaStream, preferredMime: string): MediaRecorder {
  const options: MediaRecorderOptions = {
    audioBitsPerSecond: SPEECH_AUDIO_BITRATE,
  };
  if (preferredMime) {
    options.mimeType = preferredMime;
  }
  try {
    return new MediaRecorder(stream, options);
  } catch {
    try {
      return new MediaRecorder(stream, { audioBitsPerSecond: SPEECH_AUDIO_BITRATE });
    } catch {
      return preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
    }
  }
}

type BrowserAudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): BrowserAudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: BrowserAudioContextCtor;
    webkitAudioContext?: BrowserAudioContextCtor;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

interface ActiveAnalyserSession {
  audioCtx: AudioContext;
  source: MediaStreamAudioSourceNode | null;
  analyser: AnalyserNode | null;
  rafId: number | null;
}

function stopAnalyserLoop(session: ActiveAnalyserSession | null | undefined) {
  if (!session) return;
  if (session.rafId !== null && typeof window !== 'undefined') {
    try {
      window.cancelAnimationFrame(session.rafId);
    } catch {
      // Ignore cancelAnimationFrame error
    }
    session.rafId = null;
  }
}

function closeAnalyserSession(session: ActiveAnalyserSession | null | undefined) {
  if (!session) return;
  stopAnalyserLoop(session);
  try {
    session.source?.disconnect();
  } catch {
    // Ignore disconnect error
  }
  try {
    session.analyser?.disconnect();
  } catch {
    // Ignore disconnect error
  }
  try {
    if (session.audioCtx.state !== 'closed') {
      void session.audioCtx.close();
    }
  } catch {
    // Ignore close error
  }
}

function stopMediaStream(stream: MediaStream | null | undefined) {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore individual track stop error
      }
    });
  } catch {
    // Ignore stream track iteration errors
  }
}

async function requestMicrophoneStream(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
      throw err;
    }
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  }
}

const STUDIO_WAVEFORM_BARS = 28;
const STUDIO_PITCH_POINTS = 28;
const INITIAL_STUDIO_BARS = Array.from({ length: STUDIO_WAVEFORM_BARS }, () => 3);
const INITIAL_STUDIO_PITCH = Array.from({ length: STUDIO_PITCH_POINTS }, () => 48);

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',').pop() ?? '' : result;
      if (!base64) {
        reject(new Error('Không thể đọc dữ liệu âm thanh vừa thu.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => {
      reject(new Error('Lỗi đọc bộ đệm âm thanh từ trình duyệt.'));
    };
    reader.readAsDataURL(blob);
  });
}

function formatRecordingClock(totalSeconds: number): string {
  const safeSec = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatToneLabel(tone: number | null): string {
  if (tone === null) return '—';
  if (tone === 0) return 'Khinh thanh (nhẹ)';
  return `Thanh ${tone}`;
}

function buildReportFromGemini(
  targetSentence: string,
  payload: GeminiGradeApiResponse
): PronunciationGradeReport {
  const expectedTokens = analyzeHanziSequence(targetSentence);
  const recognizedTokens = analyzeHanziSequence(payload.spokenText || payload.heard_raw_pinyin || '');
  const aiChars = Array.isArray(payload.charResults) ? payload.charResults : [];

  let correctCount = 0;
  let nearCount = 0;
  let wrongCount = 0;

  const tokens: GradedCharacterResult[] = expectedTokens.map((tok, idx) => {
    const aiMatch =
      aiChars[idx] && aiChars[idx]?.char === tok.char
        ? aiChars[idx]
        : aiChars.find((item) => item?.char === tok.char) ?? aiChars[idx];

    const recTok =
      recognizedTokens[idx] && recognizedTokens[idx]?.char === tok.char
        ? recognizedTokens[idx]
        : recognizedTokens[idx] ?? null;

    let mappedStatus: SyllableGradeLevel = 'wrong_or_missing';
    let scoreWeight = 0;
    if (aiMatch?.status === 'correct') {
      mappedStatus = 'correct';
      scoreWeight = 100;
      correctCount += 1;
    } else if (aiMatch?.status === 'tone_error') {
      mappedStatus = 'tone_or_near';
      scoreWeight = 55;
      nearCount += 1;
    } else {
      mappedStatus = 'wrong_or_missing';
      scoreWeight = 0;
      wrongCount += 1;
    }

    return {
      index: idx,
      targetChar: tok.char,
      targetPinyin: aiMatch?.pinyin?.trim() || tok.pinyin,
      targetBase: tok.baseSyllable,
      targetTone: tok.tone,
      targetInitial: tok.initial,
      targetFinal: tok.final,
      recognizedChar: recTok ? recTok.char : null,
      recognizedPinyin: recTok ? recTok.pinyin : null,
      recognizedTone: recTok ? recTok.tone : null,
      recognizedInitial: recTok ? recTok.initial : null,
      recognizedFinal: recTok ? recTok.final : null,
      status: mappedStatus,
      scoreWeight,
      reason:
        aiMatch?.tip?.trim() ||
        (mappedStatus === 'correct'
          ? `Phát âm chuẩn xác thanh ${tok.tone === 0 ? 'nhẹ' : tok.tone} (${tok.pinyin}).`
          : mappedStatus === 'tone_or_near'
          ? `Âm tiết gần đúng nhưng cần giữ chắc thanh ${tok.tone === 0 ? 'nhẹ' : tok.tone}.`
          : `Cần luyện lại chữ "${tok.char}" (${tok.pinyin}).`),
    };
  });

  const boundedScore = Math.max(0, Math.min(100, Math.round(Number(payload.score) || 0)));

  return {
    targetSentence,
    recognizedText: (payload.spokenText || '').trim() || '—',
    overallScore: boundedScore,
    correctCount,
    nearCount,
    wrongCount,
    extraWordCount: Math.max(0, recognizedTokens.length - expectedTokens.length),
    tokens,
    summaryComment:
      payload.feedback?.trim() ||
      'AI đã chấm xong lượt đọc. Hãy bấm vào từng chữ Hán bên dưới để xem nhận xét chi tiết.',
  };
}

interface AiSpeakingStudioProps {
  initialText?: string;
}

export function AiSpeakingStudio({ initialText }: AiSpeakingStudioProps) {
  const { user } = useAuth();
  const defaultSample = SPEAKING_PRACTICE_SAMPLES[0];
  const initialClean = (initialText || '').trim();

  const {
    voiceGender,
    playbackSpeed,
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    isActive: ttsActive,
    activeTag,
    speak,
    stop: stopTTS,
  } = useBeijingTTS();

  // ---------------- MODE 1: Free Input / Audio Recording + Grammar Checker ----------------
  const [grammarInput, setGrammarInput] = useState<string>(
    initialClean || '我是很好，你呢？'
  );
  const [isFreeRecording, setIsFreeRecording] = useState<boolean>(false);
  const [freeRecordingSeconds, setFreeRecordingSeconds] = useState<number>(0);
  const [freeVolumeLevel, setFreeVolumeLevel] = useState<number>(0);
  const [isTranscribingFree, setIsTranscribingFree] = useState<boolean>(false);
  const [freeMicMessage, setFreeMicMessage] = useState<string | null>(null);
  const [checkingGrammar, setCheckingGrammar] = useState<boolean>(false);
  const [grammarError, setGrammarError] = useState<string | null>(null);
  const [grammarResult, setGrammarResult] = useState<GrammarAnalysisResult | null>(null);

  const [isFreeTailFinalizing, setIsFreeTailFinalizing] = useState(false);

  const freeRecorderRef = useRef<MediaRecorder | null>(null);
  const freeStreamRef = useRef<MediaStream | null>(null);
  const freeAnalyserRef = useRef<ActiveAnalyserSession | null>(null);
  const freeTimerRef = useRef<number | null>(null);
  const freeTailTimerRef = useRef<number | null>(null);
  const freeFinalizeFallbackRef = useRef<number | null>(null);
  const freeFinalizeFnRef = useRef<(() => Promise<void>) | null>(null);
  const freeAbortRef = useRef<AbortController | null>(null);
  const freeSessionIdRef = useRef<number>(0);
  const freeRecordStartMsRef = useRef<number>(0);
  const freeActiveDurationRef = useRef<number>(0);
  const freeMaxPeakRef = useRef<number>(0);
  const freeSumRmsRef = useRef<number>(0);
  const freeFramesRef = useRef<number>(0);
  const freeVoicedRef = useRef<number>(0);
  const freeHasAnalyserRef = useRef<boolean>(false);

  // ---------------- MODE 2: MediaRecorder + Gemini Audio Pronunciation Grader ----------------
  const [activeCategory, setActiveCategory] = useState<SpeakingCategory>('Thanh điệu & Âm khó');
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(
    initialClean ? null : defaultSample.id
  );
  const [practiceText, setPracticeText] = useState<string>(
    initialClean || defaultSample.hanzi
  );
  const [practiceMeaning, setPracticeMeaning] = useState<string>(
    initialClean
      ? 'Câu thực hành từ thẻ học của bạn — đọc rõ từng âm tiết và giữ đúng thanh điệu.'
      : defaultSample.meaning
  );
  const [practiceTip, setPracticeTip] = useState<string>(
    initialClean
      ? 'Bấm "Nghe giọng mẫu Bắc Kinh" hoặc "Nghe chậm từng chữ (0.6x)" trước, sau đó bấm "Bắt đầu đọc & Chấm điểm" để AI nghe và chấm từng chữ.'
      : defaultSample.focusTip
  );

  const [isPracticeRecording, setIsPracticeRecording] = useState<boolean>(false);
  const [isPracticeTailFinalizing, setIsPracticeTailFinalizing] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [practiceVolumeLevel, setPracticeVolumeLevel] = useState<number>(0);
  const [practiceWaveformBars, setPracticeWaveformBars] =
    useState<number[]>(INITIAL_STUDIO_BARS);
  const [practicePitchContour, setPracticePitchContour] =
    useState<number[]>(INITIAL_STUDIO_PITCH);
  const [isGradingAudio, setIsGradingAudio] = useState<boolean>(false);
  const [hasAttemptedPractice, setHasAttemptedPractice] = useState<boolean>(false);
  const [manualTranscriptInput, setManualTranscriptInput] = useState<string>('');
  const [practiceMicError, setPracticeMicError] = useState<string | null>(null);
  const [recorderSupported, setRecorderSupported] = useState<boolean>(true);
  const [gradeReport, setGradeReport] = useState<PronunciationGradeReport | null>(null);
  const [phoneticAnalysis, setPhoneticAnalysis] = useState<PhoneticAnalysisResult | null>(null);
  const [selectedTokenIndex, setSelectedTokenIndex] = useState<number | null>(null);
  const [pronHistorySaved, setPronHistorySaved] = useState<boolean>(false);
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [isPlayingUserVoice, setIsPlayingUserVoice] = useState<boolean>(false);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  const practiceRecorderRef = useRef<MediaRecorder | null>(null);
  const practiceStreamRef = useRef<MediaStream | null>(null);
  const practiceAnalyserRef = useRef<ActiveAnalyserSession | null>(null);
  const practiceTimerRef = useRef<number | null>(null);
  const practiceTailTimerRef = useRef<number | null>(null);
  const practiceFinalizeFallbackRef = useRef<number | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);
  const practiceFinalizeFnRef = useRef<(() => Promise<void>) | null>(null);
  const practiceAbortRef = useRef<AbortController | null>(null);
  const practiceSessionIdRef = useRef<number>(0);
  const practiceRecordStartMsRef = useRef<number>(0);
  const practiceActiveDurationRef = useRef<number>(0);
  const practiceMaxPeakRef = useRef<number>(0);
  const practiceSumRmsRef = useRef<number>(0);
  const practiceFramesRef = useRef<number>(0);
  const practiceVoicedRef = useRef<number>(0);
  const practiceHasAnalyserRef = useRef<boolean>(false);
  const practiceTextRef = useRef<string>(practiceText);
  const userAudioElRef = useRef<HTMLAudioElement | null>(null);
  const userAudioUrlRef = useRef<string | null>(null);
  const mode2SectionRef = useRef<HTMLElement | null>(null);
  const keyboardMicInputRef = useRef<HTMLInputElement | null>(null);
  const hasSavedAttemptRef = useRef<boolean>(false);

  useEffect(() => {
    practiceTextRef.current = practiceText;
  }, [practiceText]);

  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';
    setRecorderSupported(supported);
  }, []);

  const clearFreeTimers = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (freeTimerRef.current !== null) {
      window.clearInterval(freeTimerRef.current);
      freeTimerRef.current = null;
    }
    if (freeTailTimerRef.current !== null) {
      window.clearTimeout(freeTailTimerRef.current);
      freeTailTimerRef.current = null;
    }
    if (freeFinalizeFallbackRef.current !== null) {
      window.clearTimeout(freeFinalizeFallbackRef.current);
      freeFinalizeFallbackRef.current = null;
    }
  }, []);

  const clearPracticeTimers = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (practiceTimerRef.current !== null) {
      window.clearInterval(practiceTimerRef.current);
      practiceTimerRef.current = null;
    }
    if (practiceTailTimerRef.current !== null) {
      window.clearTimeout(practiceTailTimerRef.current);
      practiceTailTimerRef.current = null;
    }
    if (practiceFinalizeFallbackRef.current !== null) {
      window.clearTimeout(practiceFinalizeFallbackRef.current);
      practiceFinalizeFallbackRef.current = null;
    }
  }, []);

  const clearCooldownTimer = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (cooldownTimerRef.current !== null) {
      window.clearInterval(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
  }, []);

  const startPracticeCooldown = useCallback(() => {
    if (typeof window === 'undefined') return;
    clearCooldownTimer();
    setCooldownSeconds(COOLDOWN_SECONDS);
    cooldownTimerRef.current = window.setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          clearCooldownTimer();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [clearCooldownTimer]);

  const stopUserAudioPlayback = useCallback(() => {
    const audioEl = userAudioElRef.current;
    if (audioEl) {
      try {
        audioEl.pause();
        audioEl.currentTime = 0;
        audioEl.onended = null;
        audioEl.onerror = null;
      } catch {
        // Ignore playback stop error
      }
      userAudioElRef.current = null;
    }
    setIsPlayingUserVoice(false);
  }, []);

  const revokeUserAudioUrl = useCallback(() => {
    stopUserAudioPlayback();
    if (userAudioUrlRef.current) {
      try {
        URL.revokeObjectURL(userAudioUrlRef.current);
      } catch {
        // Ignore URL revoke errors
      }
      userAudioUrlRef.current = null;
    }
    setUserAudioUrl(null);
  }, [stopUserAudioPlayback]);

  const releasePlaybackAudioForMic = useCallback(() => {
    stopTTS();
    stopUserAudioPlayback();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Ignore speechSynthesis cancel errors
      }
    }

    if (typeof document !== 'undefined') {
      document.querySelectorAll('audio').forEach((audioEl) => {
        try {
          audioEl.pause();
          audioEl.currentTime = 0;
        } catch {
          // Ignore audio cleanup errors
        }
      });
    }
  }, [stopTTS, stopUserAudioPlayback]);

  const abortActiveRecorders = useCallback(() => {
    clearFreeTimers();
    clearPracticeTimers();

    freeFinalizeFnRef.current = null;
    practiceFinalizeFnRef.current = null;

    if (freeAbortRef.current) {
      try {
        freeAbortRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      freeAbortRef.current = null;
    }

    if (practiceAbortRef.current) {
      try {
        practiceAbortRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      practiceAbortRef.current = null;
    }

    const freeRec = freeRecorderRef.current;
    if (freeRec) {
      try {
        freeRec.ondataavailable = null;
        freeRec.onstop = null;
        freeRec.onerror = null;
        if (freeRec.state !== 'inactive') {
          freeRec.stop();
        }
      } catch {
        // Ignore stop errors
      }
      freeRecorderRef.current = null;
    }
    closeAnalyserSession(freeAnalyserRef.current);
    freeAnalyserRef.current = null;
    stopMediaStream(freeStreamRef.current);
    freeStreamRef.current = null;

    const practiceRec = practiceRecorderRef.current;
    if (practiceRec) {
      try {
        practiceRec.ondataavailable = null;
        practiceRec.onstop = null;
        practiceRec.onerror = null;
        if (practiceRec.state !== 'inactive') {
          practiceRec.stop();
        }
      } catch {
        // Ignore stop errors
      }
      practiceRecorderRef.current = null;
    }
    closeAnalyserSession(practiceAnalyserRef.current);
    practiceAnalyserRef.current = null;
    stopMediaStream(practiceStreamRef.current);
    practiceStreamRef.current = null;

    setIsFreeRecording(false);
    setIsFreeTailFinalizing(false);
    setFreeVolumeLevel(0);
    setIsPracticeRecording(false);
    setIsPracticeTailFinalizing(false);
    setPracticeVolumeLevel(0);
  }, [clearFreeTimers, clearPracticeTimers]);

  const cleanupAudioSession = useCallback(() => {
    freeSessionIdRef.current += 1;
    practiceSessionIdRef.current += 1;
    abortActiveRecorders();
    releasePlaybackAudioForMic();
  }, [abortActiveRecorders, releasePlaybackAudioForMic]);

  useEffect(() => {
    return () => {
      clearFreeTimers();
      clearPracticeTimers();
      clearCooldownTimer();
      abortActiveRecorders();
      revokeUserAudioUrl();
    };
  }, [
    abortActiveRecorders,
    clearCooldownTimer,
    clearFreeTimers,
    clearPracticeTimers,
    revokeUserAudioUrl,
  ]);

  const grammarInputPinyin = useMemo(
    () => getToneMarkedPinyin(grammarInput),
    [grammarInput]
  );

  const practicePinyin = useMemo(
    () => getToneMarkedPinyin(practiceText),
    [practiceText]
  );

  const categorySamples = useMemo(
    () => SPEAKING_PRACTICE_SAMPLES.filter((item) => item.category === activeCategory),
    [activeCategory]
  );

  const savePronunciationHistory = useCallback(
    (report: PronunciationGradeReport) => {
      if (!user || hasSavedAttemptRef.current) return;
      hasSavedAttemptRef.current = true;
      const supabase = getBrowserSupabaseClient();
      if (!supabase) return;

      const topicLabel =
        report.targetSentence.trim().slice(0, 120) ||
        practiceTextRef.current.trim().slice(0, 120) ||
        'Luyện phát âm AI';

      void (async () => {
        try {
          const { error } = await supabase.from('user_study_history').insert({
            user_id: user.id,
            activity_type: 'pronunciation',
            level_or_topic: topicLabel,
            score: Math.round(report.overallScore),
            total_score: 100,
            details: {
              correctCount: report.correctCount,
              nearCount: report.nearCount,
              wrongCount: report.wrongCount,
              totalCharacters: report.tokens.length,
              passed: report.overallScore >= 60,
            },
          });
          if (!error) {
            setPronHistorySaved(true);
          }
        } catch {
          // Ignore transient persistence errors
        }
      })();
    },
    [user]
  );

  // ---------------- MODE 1 RECORDING HANDLERS ----------------
  const executeStopFreeRecorderNow = useCallback(() => {
    stopAnalyserLoop(freeAnalyserRef.current);
    setIsFreeRecording(false);
    setIsFreeTailFinalizing(false);
    setFreeVolumeLevel(0);

    const recorder = freeRecorderRef.current;
    const stream = freeStreamRef.current;

    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.requestData();
      } catch {
        // Ignore if unsupported
      }
      try {
        recorder.stop();
      } catch {
        closeAnalyserSession(freeAnalyserRef.current);
        freeAnalyserRef.current = null;
        stopMediaStream(stream);
        freeStreamRef.current = null;
        freeRecorderRef.current = null;
        if (freeFinalizeFnRef.current) {
          void freeFinalizeFnRef.current();
        }
        return;
      }

      if (typeof window !== 'undefined') {
        freeFinalizeFallbackRef.current = window.setTimeout(() => {
          freeFinalizeFallbackRef.current = null;
          if (freeFinalizeFnRef.current) {
            void freeFinalizeFnRef.current();
          }
        }, 1800);
      }
    } else {
      closeAnalyserSession(freeAnalyserRef.current);
      freeAnalyserRef.current = null;
      stopMediaStream(stream);
      freeStreamRef.current = null;
      freeRecorderRef.current = null;
      if (freeFinalizeFnRef.current) {
        void freeFinalizeFnRef.current();
      }
    }
  }, []);

  const stopFreeRecording = useCallback(() => {
    if (isFreeTailFinalizing || !isFreeRecording) return;
    clearFreeTimers();
    freeActiveDurationRef.current = Math.max(0, Date.now() - freeRecordStartMsRef.current);
    setIsFreeTailFinalizing(true);

    if (typeof window !== 'undefined') {
      freeTailTimerRef.current = window.setTimeout(() => {
        freeTailTimerRef.current = null;
        executeStopFreeRecorderNow();
      }, RECORD_TAIL_BUFFER_MS);
    } else {
      executeStopFreeRecorderNow();
    }
  }, [clearFreeTimers, executeStopFreeRecorderNow, isFreeRecording, isFreeTailFinalizing]);

  const handleToggleFreeSpeak = async () => {
    if (isTranscribingFree || isFreeTailFinalizing) return;
    if (isFreeRecording) {
      stopFreeRecording();
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRecorderSupported(false);
      setFreeMicMessage(
        'Trình duyệt hiện tại chưa hỗ trợ thu âm trực tiếp. Bạn hãy nhập câu tiếng Trung vào ô bên dưới hoặc dùng Micro bàn phím iPad.'
      );
      return;
    }

    cleanupAudioSession();
    const currentSessionId = freeSessionIdRef.current;
    setFreeMicMessage(null);
    setFreeRecordingSeconds(0);
    setFreeVolumeLevel(0);
    freeMaxPeakRef.current = 0;
    freeSumRmsRef.current = 0;
    freeFramesRef.current = 0;
    freeVoicedRef.current = 0;
    freeHasAnalyserRef.current = false;
    freeActiveDurationRef.current = 0;

    // Tạo sẵn AudioContext ngay trong lượt chạm của người dùng để mở khóa phần cứng trên Safari iPadOS
    const AudioCtxCtor = getAudioContextCtor();
    const preAudioCtx = AudioCtxCtor ? new AudioCtxCtor() : null;
    if (preAudioCtx && preAudioCtx.state === 'suspended') {
      void preAudioCtx.resume().catch(() => {});
    }

    try {
      const stream = await requestMicrophoneStream();
      if (freeSessionIdRef.current !== currentSessionId) {
        stopMediaStream(stream);
        if (preAudioCtx && preAudioCtx.state !== 'closed') {
          void preAudioCtx.close().catch(() => {});
        }
        return;
      }

      freeStreamRef.current = stream;

      if (preAudioCtx) {
        if (preAudioCtx.state === 'suspended') {
          await preAudioCtx.resume().catch(() => {});
        }
        const source = preAudioCtx.createMediaStreamSource(stream);
        const analyser = preAudioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.7;
        source.connect(analyser);
        freeHasAnalyserRef.current = true;

        const dataArray = new Uint8Array(analyser.fftSize);
        const analyserSession: ActiveAnalyserSession = {
          audioCtx: preAudioCtx,
          source,
          analyser,
          rafId: null,
        };
        let lastFrameMs = 0;
        const pumpVolume = (now: number) => {
          if (analyserSession.audioCtx.state === 'closed') return;
          if (now - lastFrameMs >= 60) {
            lastFrameMs = now;
            analyser.getByteTimeDomainData(dataArray);
            let sumSquares = 0;
            let peakFrame = 0;
            for (let i = 0; i < dataArray.length; i += 1) {
              const norm = (dataArray[i] - 128) / 128;
              const abs = Math.abs(norm);
              if (abs > peakFrame) peakFrame = abs;
              sumSquares += norm * norm;
            }
            const rms = Math.sqrt(sumSquares / dataArray.length);
            if (peakFrame > freeMaxPeakRef.current) freeMaxPeakRef.current = peakFrame;
            freeSumRmsRef.current += rms;
            freeFramesRef.current += 1;
            if (rms > 0.015 || peakFrame > 0.03) freeVoicedRef.current += 1;
            setFreeVolumeLevel(Math.min(100, Math.max(0, Math.round(rms * 320))));
          }
          analyserSession.rafId = window.requestAnimationFrame(pumpVolume);
        };
        if (typeof window !== 'undefined') {
          analyserSession.rafId = window.requestAnimationFrame(pumpVolume);
        }
        freeAnalyserRef.current = analyserSession;
      }

      const preferredMime = getPreferredRecorderMimeType();
      const recorder = createSpeechMediaRecorder(stream, preferredMime);

      const chunks: BlobPart[] = [];
      let hasFinalized = false;

      const finalizeFreeAudio = async () => {
        if (hasFinalized) return;
        hasFinalized = true;
        freeFinalizeFnRef.current = null;
        clearFreeTimers();

        closeAnalyserSession(freeAnalyserRef.current);
        freeAnalyserRef.current = null;
        stopMediaStream(stream);
        if (freeStreamRef.current === stream) {
          freeStreamRef.current = null;
        }
        if (freeRecorderRef.current === recorder) {
          freeRecorderRef.current = null;
        }

        setIsFreeRecording(false);
        setIsFreeTailFinalizing(false);
        setFreeVolumeLevel(0);
        if (freeSessionIdRef.current !== currentSessionId) {
          setIsTranscribingFree(false);
          return;
        }

        const actualMime = recorder.mimeType || preferredMime || 'audio/mp4';
        const audioBlob = new Blob(chunks, { type: actualMime });

        const avgRms =
          freeFramesRef.current > 0 ? freeSumRmsRef.current / freeFramesRef.current : 0;
        const durationMs =
          freeActiveDurationRef.current > 0
            ? freeActiveDurationRef.current
            : Date.now() - freeRecordStartMsRef.current;

        const qualityCheck = evaluateAudioCaptureQuality({
          activeDurationMs: durationMs,
          maxPeak: freeMaxPeakRef.current,
          avgRms,
          voicedFrames: freeVoicedRef.current,
          hasAnalyser: freeHasAnalyserRef.current,
          blobSizeBytes: audioBlob.size,
        });

        if (!qualityCheck.ok) {
          setIsTranscribingFree(false);
          setFreeMicMessage(
            qualityCheck.reason ||
              'Âm thanh quá ngắn hoặc hơi nhỏ — hãy giữ nút và đọc trọn âm cuối rồi thử lại.'
          );
          return;
        }

        setIsTranscribingFree(true);
        const controller = new AbortController();
        freeAbortRef.current = controller;
        const timeoutId =
          typeof window !== 'undefined'
            ? window.setTimeout(() => controller.abort(), API_TIMEOUT_MS)
            : null;

        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const response = await fetch('/api/grade-pronunciation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              mode: 'transcribe',
              audioBase64,
              mimeType: actualMime,
            }),
          });

          const payload = (await response.json()) as GeminiTranscribeApiResponse;
          if (freeSessionIdRef.current !== currentSessionId) return;

          if (!response.ok) {
            setFreeMicMessage(
              sanitizeFriendlyApiError(
                payload.error,
                response.status,
                FRIENDLY_FREE_AI_BUSY_MESSAGE
              )
            );
            return;
          }

          const recognized = (payload.spokenText || '').trim();
          if (!recognized) {
            setFreeMicMessage(
              'Đã thu được âm thanh nhưng AI chưa nghe rõ tiếng Trung, bạn hãy nói gần micro và thử lại nhé.'
            );
            return;
          }

          setGrammarInput(recognized);
          speak(recognized, { tag: 'free-echo', rate: playbackSpeed });
        } catch (fetchErr) {
          const isTimeoutAbort =
            controller.signal.aborted ||
            (fetchErr instanceof DOMException && fetchErr.name === 'AbortError');
          if (isTimeoutAbort) {
            setFreeMicMessage(
              'Kết nối hơi chậm (quá 18 giây), bạn hãy bấm "Nói tự do" để thử lại nhé.'
            );
          } else {
            setFreeMicMessage(FRIENDLY_FREE_AI_BUSY_MESSAGE);
          }
        } finally {
          if (timeoutId !== null && typeof window !== 'undefined') {
            window.clearTimeout(timeoutId);
          }
          if (freeAbortRef.current === controller) {
            freeAbortRef.current = null;
          }
          setIsTranscribingFree(false);
        }
      };

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onerror = () => {
        void finalizeFreeAudio();
      };

      recorder.onstop = () => {
        void finalizeFreeAudio();
      };

      freeFinalizeFnRef.current = finalizeFreeAudio;
      freeRecorderRef.current = recorder;
      freeRecordStartMsRef.current = Date.now();
      setIsFreeRecording(true);
      recorder.start(200);

      if (typeof window !== 'undefined') {
        freeTimerRef.current = window.setInterval(() => {
          setFreeRecordingSeconds((prev) => {
            const next = prev + 1;
            if (next >= MAX_RECORDING_SECONDS) {
              stopFreeRecording();
            }
            return next;
          });
        }, 1000);
      }
    } catch (err) {
      freeFinalizeFnRef.current = null;
      closeAnalyserSession(freeAnalyserRef.current);
      freeAnalyserRef.current = null;
      if (preAudioCtx && preAudioCtx.state !== 'closed') {
        void preAudioCtx.close().catch(() => {});
      }
      stopMediaStream(freeStreamRef.current);
      freeStreamRef.current = null;
      freeRecorderRef.current = null;
      setIsFreeRecording(false);
      setFreeVolumeLevel(0);
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setFreeMicMessage(
          'Quyền sử dụng Micro bị từ chối. Vui lòng cấp quyền Micro trong cài đặt Safari/trình duyệt hoặc nhập bằng Micro bàn phím iPad.'
        );
      } else {
        setFreeMicMessage(
          `Không thể bật Micro (${err instanceof Error ? err.message : 'lỗi thiết bị'}). Bạn hãy thử bấm lại hoặc nhập bằng bàn phím.`
        );
      }
    }
  };

  const handleCheckGrammar = async (overrideText?: string) => {
    const target = (overrideText ?? grammarInput).trim();
    if (!target) {
      setGrammarError('Vui lòng nhập hoặc nói một câu tiếng Trung trước khi kiểm tra.');
      return;
    }

    setCheckingGrammar(true);
    setGrammarError(null);

    try {
      const response = await fetch('/api/check-grammar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: target }),
      });

      const payload = (await response.json()) as GrammarAnalysisResult & { error?: string };
      if (!response.ok) {
        setGrammarError(
          sanitizeFriendlyApiError(
            payload.error,
            response.status,
            'Máy chủ AI đang hơi đông người dùng một chút, bạn đợi 3 giây rồi bấm Kiểm tra ngữ pháp lại nhé!'
          )
        );
        return;
      }

      setGrammarResult(payload);
    } catch {
      setGrammarError('Kết nối máy chủ tạm gián đoạn. Vui lòng thử kiểm tra lại.');
    } finally {
      setCheckingGrammar(false);
    }
  };

  const handleSendCorrectedToPractice = () => {
    if (!grammarResult) return;
    cleanupAudioSession();
    revokeUserAudioUrl();
    setSelectedSampleId(null);
    setPracticeText(grammarResult.correctedText);
    setPracticeMeaning(grammarResult.vietnameseMeaning);
    setPracticeTip(
      grammarResult.naturalAlternative?.hanzi
        ? `Gợi ý bản xứ Bắc Kinh: "${grammarResult.naturalAlternative.hanzi}" (${grammarResult.naturalAlternative.pinyin})`
        : 'Đọc theo mẫu câu vừa được chuẩn hóa ngữ pháp.'
    );
    setGradeReport(null);
    setPhoneticAnalysis(null);
    setSelectedTokenIndex(null);
    setManualTranscriptInput('');
    setPracticeMicError(null);
    setPronHistorySaved(false);
    hasSavedAttemptRef.current = false;
    mode2SectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ---------------- MODE 2 HANDLERS ----------------
  const handleSelectSample = (sample: SpeakingSampleItem) => {
    cleanupAudioSession();
    revokeUserAudioUrl();
    setSelectedSampleId(sample.id);
    setPracticeText(sample.hanzi);
    setPracticeMeaning(sample.meaning);
    setPracticeTip(sample.focusTip);
    setGradeReport(null);
    setPhoneticAnalysis(null);
    setSelectedTokenIndex(null);
    setManualTranscriptInput('');
    setPracticeMicError(null);
    setPronHistorySaved(false);
    hasSavedAttemptRef.current = false;
  };

  const handlePracticeDialogue = useCallback(
    (dialogue: PracticalDialogueRecord) => {
      cleanupAudioSession();
      revokeUserAudioUrl();
      setSelectedSampleId(null);
      setPracticeText(dialogue.hanzi);
      setPracticeMeaning(dialogue.meaning);
      setPracticeTip(
        dialogue.context_note
          ? `${dialogue.topic}: ${dialogue.context_note}`
          : `Chủ đề giao tiếp thực tế: ${dialogue.topic}`
      );
      setGradeReport(null);
      setPhoneticAnalysis(null);
      setSelectedTokenIndex(null);
      setManualTranscriptInput('');
      setPracticeMicError(null);
      setPronHistorySaved(false);
      hasSavedAttemptRef.current = false;
      mode2SectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [cleanupAudioSession, revokeUserAudioUrl]
  );

  const finalizeGradeFromKeyboard = useCallback(
    (spokenText: string) => {
      const cleanSpoken = spokenText.trim();
      if (!cleanSpoken) {
        setPracticeMicError('Vui lòng nhập hoặc đọc câu tiếng Trung vào ô bên dưới để chấm điểm.');
        return;
      }
      setPracticeMicError(null);
      setPhoneticAnalysis(null);
      const report = gradePronunciation(practiceText, cleanSpoken);
      setGradeReport(report);
      const firstIssueIdx = report.tokens.findIndex((t) => t.status !== 'correct');
      setSelectedTokenIndex(firstIssueIdx >= 0 ? firstIssueIdx : report.tokens.length > 0 ? 0 : null);
      savePronunciationHistory(report);
    },
    [practiceText, savePronunciationHistory]
  );

  const executeStopPracticeRecorderNow = useCallback(() => {
    stopAnalyserLoop(practiceAnalyserRef.current);
    setIsPracticeRecording(false);
    setIsPracticeTailFinalizing(false);
    setPracticeVolumeLevel(0);
    setHasAttemptedPractice(true);
    setIsGradingAudio(true);

    const recorder = practiceRecorderRef.current;
    const stream = practiceStreamRef.current;

    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.requestData();
      } catch {
        // Ignore if unsupported on current browser
      }
      try {
        recorder.stop();
      } catch {
        closeAnalyserSession(practiceAnalyserRef.current);
        practiceAnalyserRef.current = null;
        stopMediaStream(stream);
        practiceStreamRef.current = null;
        practiceRecorderRef.current = null;
        if (practiceFinalizeFnRef.current) {
          void practiceFinalizeFnRef.current();
        } else {
          setIsGradingAudio(false);
        }
        return;
      }

      // Đợi sự kiện onstop hoàn tất mới đóng AudioContext & dừng stream.getTracks()
      if (typeof window !== 'undefined') {
        practiceFinalizeFallbackRef.current = window.setTimeout(() => {
          practiceFinalizeFallbackRef.current = null;
          if (practiceFinalizeFnRef.current) {
            void practiceFinalizeFnRef.current();
          } else {
            closeAnalyserSession(practiceAnalyserRef.current);
            practiceAnalyserRef.current = null;
            stopMediaStream(stream);
            setIsGradingAudio(false);
          }
        }, 2000);
      }
    } else {
      closeAnalyserSession(practiceAnalyserRef.current);
      practiceAnalyserRef.current = null;
      stopMediaStream(stream);
      practiceStreamRef.current = null;
      practiceRecorderRef.current = null;
      if (practiceFinalizeFnRef.current) {
        void practiceFinalizeFnRef.current();
      } else {
        setIsGradingAudio(false);
      }
    }
  }, []);

  const stopPracticeCapture = useCallback(() => {
    if (isPracticeTailFinalizing || !isPracticeRecording) return;
    clearPracticeTimers();
    practiceActiveDurationRef.current = Math.max(0, Date.now() - practiceRecordStartMsRef.current);
    setIsPracticeTailFinalizing(true);

    // Đệm thu âm cuối +400ms để không cắt mất âm mũi cuối -n, -ng
    if (typeof window !== 'undefined') {
      practiceTailTimerRef.current = window.setTimeout(() => {
        practiceTailTimerRef.current = null;
        executeStopPracticeRecorderNow();
      }, RECORD_TAIL_BUFFER_MS);
    } else {
      executeStopPracticeRecorderNow();
    }
  }, [clearPracticeTimers, executeStopPracticeRecorderNow, isPracticeRecording, isPracticeTailFinalizing]);

  const startNewPracticeAttempt = useCallback(async () => {
    if (isGradingAudio || isPracticeTailFinalizing || cooldownSeconds > 0) return;

    if (!practiceText.trim()) {
      setPracticeMicError('Vui lòng chọn hoặc nhập câu mẫu cần luyện đọc.');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRecorderSupported(false);
      setPracticeMicError(
        'Trình duyệt này chưa hỗ trợ ghi âm web. Bạn hãy chạm vào ô bên dưới và dùng biểu tượng Micro (🎤) trên bàn phím iPad/iPhone.'
      );
      return;
    }

    // Dừng speechSynthesis, tạm dừng mọi thẻ <audio> & hủy phiên cũ trước khi thu âm mới
    cleanupAudioSession();
    revokeUserAudioUrl();

    const currentSessionId = practiceSessionIdRef.current;
    hasSavedAttemptRef.current = false;
    setPracticeMicError(null);
    setGradeReport(null);
    setPhoneticAnalysis(null);
    setSelectedTokenIndex(null);
    setPronHistorySaved(false);
    setRecordingSeconds(0);
    setPracticeVolumeLevel(0);
    setPracticeWaveformBars(INITIAL_STUDIO_BARS);
    setPracticePitchContour(INITIAL_STUDIO_PITCH);

    practiceMaxPeakRef.current = 0;
    practiceSumRmsRef.current = 0;
    practiceFramesRef.current = 0;
    practiceVoicedRef.current = 0;
    practiceHasAnalyserRef.current = false;
    practiceActiveDurationRef.current = 0;

    // Tạo sẵn & resume AudioContext ngay trong click gesture để ép Safari iPadOS giữ luồng dữ liệu micro thật
    const AudioCtxCtor = getAudioContextCtor();
    const preAudioCtx = AudioCtxCtor ? new AudioCtxCtor() : null;
    if (preAudioCtx && preAudioCtx.state === 'suspended') {
      void preAudioCtx.resume().catch(() => {});
    }

    try {
      const stream = await requestMicrophoneStream();
      if (practiceSessionIdRef.current !== currentSessionId) {
        stopMediaStream(stream);
        if (preAudioCtx && preAudioCtx.state !== 'closed') {
          void preAudioCtx.close().catch(() => {});
        }
        return;
      }

      practiceStreamRef.current = stream;

      if (preAudioCtx) {
        if (preAudioCtx.state === 'suspended') {
          await preAudioCtx.resume().catch(() => {});
        }
        const source = preAudioCtx.createMediaStreamSource(stream);
        const analyser = preAudioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.7;
        source.connect(analyser);
        practiceHasAnalyserRef.current = true;

        const dataArray = new Uint8Array(analyser.fftSize);
        const freqArray = new Uint8Array(analyser.frequencyBinCount);
        const analyserSession: ActiveAnalyserSession = {
          audioCtx: preAudioCtx,
          source,
          analyser,
          rafId: null,
        };
        let lastFrameMs = 0;
        const pumpVolume = (now: number) => {
          if (analyserSession.audioCtx.state === 'closed') return;
          if (now - lastFrameMs >= 50) {
            lastFrameMs = now;
            analyser.getByteTimeDomainData(dataArray);
            analyser.getByteFrequencyData(freqArray);
            let sumSquares = 0;
            let peakFrame = 0;
            for (let i = 0; i < dataArray.length; i += 1) {
              const norm = (dataArray[i] - 128) / 128;
              const abs = Math.abs(norm);
              if (abs > peakFrame) peakFrame = abs;
              sumSquares += norm * norm;
            }
            const rms = Math.sqrt(sumSquares / dataArray.length);
            if (peakFrame > practiceMaxPeakRef.current) practiceMaxPeakRef.current = peakFrame;
            practiceSumRmsRef.current += rms;
            practiceFramesRef.current += 1;
            if (rms > 0.015 || peakFrame > 0.03) practiceVoicedRef.current += 1;
            setPracticeVolumeLevel(Math.min(100, Math.max(0, Math.round(rms * 320))));

            const step = Math.max(1, Math.floor(dataArray.length / STUDIO_WAVEFORM_BARS));
            const nextBars: number[] = [];
            for (let b = 0; b < STUDIO_WAVEFORM_BARS; b += 1) {
              const amp = Math.abs((dataArray[b * step] ?? 128) - 128) / 128;
              nextBars.push(Math.max(3, Math.min(30, Math.round(amp * 76) + 3)));
            }
            setPracticeWaveformBars(nextBars);

            let weightedFreq = 0;
            let totalMag = 0;
            for (let k = 2; k < Math.min(30, freqArray.length); k += 1) {
              const mag = freqArray[k];
              weightedFreq += k * mag;
              totalMag += mag;
            }
            const yPitch =
              peakFrame > 0.025 && totalMag > 140
                ? Math.max(
                    10,
                    Math.min(58, 56 - Math.round(((weightedFreq / totalMag - 2) / 22) * 44))
                  )
                : 52;
            setPracticePitchContour((prev) => [...prev.slice(1), yPitch]);
          }
          analyserSession.rafId = window.requestAnimationFrame(pumpVolume);
        };
        if (typeof window !== 'undefined') {
          analyserSession.rafId = window.requestAnimationFrame(pumpVolume);
        }
        practiceAnalyserRef.current = analyserSession;
      }

      const preferredMime = getPreferredRecorderMimeType();
      const recorder = createSpeechMediaRecorder(stream, preferredMime);

      const chunks: BlobPart[] = [];
      let hasFinalized = false;

      const finalizePracticeAudio = async () => {
        if (hasFinalized) return;
        hasFinalized = true;
        practiceFinalizeFnRef.current = null;
        clearPracticeTimers();

        // Đợi onstop xong mới đóng AudioContext & dừng toàn bộ track của micro
        closeAnalyserSession(practiceAnalyserRef.current);
        practiceAnalyserRef.current = null;
        stopMediaStream(stream);
        if (practiceStreamRef.current === stream) {
          practiceStreamRef.current = null;
        }
        if (practiceRecorderRef.current === recorder) {
          practiceRecorderRef.current = null;
        }

        setIsPracticeRecording(false);
        setIsPracticeTailFinalizing(false);
        setPracticeVolumeLevel(0);
        setHasAttemptedPractice(true);

        if (practiceSessionIdRef.current !== currentSessionId) {
          setIsGradingAudio(false);
          return;
        }

        const actualMime = recorder.mimeType || preferredMime || 'audio/mp4';
        const audioBlob = new Blob(chunks, { type: actualMime });

        // Tạo URL nghe lại giọng của chính học viên ngay sau khi thu âm
        if (audioBlob.size >= 120) {
          try {
            const playbackUrl = URL.createObjectURL(audioBlob);
            userAudioUrlRef.current = playbackUrl;
            setUserAudioUrl(playbackUrl);
          } catch {
            // Non-fatal if browser fails object URL
          }
        }

        const avgRms =
          practiceFramesRef.current > 0
            ? practiceSumRmsRef.current / practiceFramesRef.current
            : 0;
        const durationMs =
          practiceActiveDurationRef.current > 0
            ? practiceActiveDurationRef.current
            : Date.now() - practiceRecordStartMsRef.current;

        const qualityCheck = evaluateAudioCaptureQuality({
          activeDurationMs: durationMs,
          maxPeak: practiceMaxPeakRef.current,
          avgRms,
          voicedFrames: practiceVoicedRef.current,
          hasAnalyser: practiceHasAnalyserRef.current,
          blobSizeBytes: audioBlob.size,
        });

        if (!qualityCheck.ok) {
          setIsGradingAudio(false);
          setPracticeMicError(
            qualityCheck.reason ||
              'Âm thanh quá ngắn hoặc hơi nhỏ — hãy giữ nút và đọc trọn âm cuối rồi thử lại.'
          );
          return;
        }

        setIsGradingAudio(true);
        const controller = new AbortController();
        practiceAbortRef.current = controller;
        const timeoutId =
          typeof window !== 'undefined'
            ? window.setTimeout(() => controller.abort(), API_TIMEOUT_MS)
            : null;

        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const targetSentenceSnapshot = practiceTextRef.current.trim();
          const targetMarkedPinyin = getToneMarkedPinyin(targetSentenceSnapshot);
          const response = await fetch('/api/grade-pronunciation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              mode: 'grade',
              audioBase64,
              mimeType: actualMime,
              targetSentence: targetSentenceSnapshot,
              targetPinyin: targetMarkedPinyin || getNumberedTonePinyin(targetSentenceSnapshot),
            }),
          });

          const payload = (await response.json()) as GeminiGradeApiResponse;
          if (practiceSessionIdRef.current !== currentSessionId) return;

          if (!response.ok) {
            setPracticeMicError(
              sanitizeFriendlyApiError(
                payload.error,
                response.status,
                FRIENDLY_AI_BUSY_MESSAGE
              )
            );
            return;
          }

          const heardRaw = (payload.heard_raw_pinyin || payload.spokenText || '').trim();
          if (!heardRaw) {
            setPracticeMicError(
              payload.mode_feedback ||
                'Đã thu được âm thanh nhưng AI chưa nghe thấy giọng đọc tiếng Trung rõ ràng. Bạn hãy bấm "Nghe lại giọng của bạn" để kiểm tra micro nhé.'
            );
            return;
          }

          const parsedScore = Math.max(
            0,
            Math.min(100, Math.round(Number(payload.overall_score ?? payload.score) || 0))
          );

          const normalizedPhonetic: PhoneticAnalysisResult = {
            heard_raw_pinyin: heardRaw,
            heard_hanzi_note: payload.heard_hanzi_note?.trim() || '',
            final_nasal_check: payload.final_nasal_check || 'không áp dụng',
            overall_score: parsedScore,
            mode_feedback: payload.mode_feedback?.trim() || '',
            syllables: Array.isArray(payload.syllables) ? payload.syllables : [],
            mouth_tongue_tip:
              payload.mouth_tongue_tip?.trim() ||
              payload.feedback?.trim() ||
              'Giữ hơi ổn định và phát âm trọn vẹn âm cuối.',
            confused_pair: payload.confused_pair ?? null,
            analysis_mode: payload.analysis_mode ?? 'sentence',
            spokenText: payload.spokenText?.trim() || heardRaw,
            score: parsedScore,
            charResults: Array.isArray(payload.charResults) ? payload.charResults : [],
            feedback: payload.mouth_tongue_tip?.trim() || payload.feedback?.trim() || '',
          };

          const report = buildReportFromGemini(targetSentenceSnapshot, payload);
          setPhoneticAnalysis(normalizedPhonetic);
          setGradeReport(report);
          const firstIssueIdx = report.tokens.findIndex((t) => t.status !== 'correct');
          setSelectedTokenIndex(
            firstIssueIdx >= 0 ? firstIssueIdx : report.tokens.length > 0 ? 0 : null
          );
          savePronunciationHistory(report);
        } catch (fetchErr) {
          const isTimeoutAbort =
            controller.signal.aborted ||
            (fetchErr instanceof DOMException && fetchErr.name === 'AbortError');
          if (isTimeoutAbort) {
            setPracticeMicError(
              'Kết nối hơi chậm (quá 18 giây), bạn bấm "Đọc lại câu này" để thử lại nhé (hoặc dùng Micro bàn phím iPad ngay bên dưới).'
            );
          } else {
            setPracticeMicError(FRIENDLY_AI_BUSY_MESSAGE);
          }
        } finally {
          if (timeoutId !== null && typeof window !== 'undefined') {
            window.clearTimeout(timeoutId);
          }
          if (practiceAbortRef.current === controller) {
            practiceAbortRef.current = null;
          }
          setIsGradingAudio(false);
          startPracticeCooldown();
        }
      };

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onerror = () => {
        void finalizePracticeAudio();
      };

      recorder.onstop = () => {
        void finalizePracticeAudio();
      };

      practiceFinalizeFnRef.current = finalizePracticeAudio;
      practiceRecorderRef.current = recorder;
      practiceRecordStartMsRef.current = Date.now();
      setIsPracticeRecording(true);
      recorder.start(200);

      if (typeof window !== 'undefined') {
        practiceTimerRef.current = window.setInterval(() => {
          setRecordingSeconds((prev) => {
            const next = prev + 1;
            if (next >= MAX_RECORDING_SECONDS) {
              stopPracticeCapture();
            }
            return next;
          });
        }, 1000);
      }
    } catch (err) {
      practiceFinalizeFnRef.current = null;
      closeAnalyserSession(practiceAnalyserRef.current);
      practiceAnalyserRef.current = null;
      if (preAudioCtx && preAudioCtx.state !== 'closed') {
        void preAudioCtx.close().catch(() => {});
      }
      stopMediaStream(practiceStreamRef.current);
      practiceStreamRef.current = null;
      practiceRecorderRef.current = null;
      setIsPracticeRecording(false);
      setIsPracticeTailFinalizing(false);
      setPracticeVolumeLevel(0);
      setIsGradingAudio(false);
      setHasAttemptedPractice(true);

      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setPracticeMicError(
          'Quyền truy cập Micro bị từ chối. Vui lòng bật quyền Micro cho trang web trong Safari/Cài đặt iPad, hoặc dùng Micro (🎤) bàn phím iPad bên dưới.'
        );
      } else {
        setPracticeMicError(
          `Không thể mở Micro trên thiết bị (${err instanceof Error ? err.message : 'lỗi phần cứng'}). Bạn hãy thử bấm lại hoặc dùng Micro bàn phím iPad ngay bên dưới.`
        );
      }
    }
  }, [
    cleanupAudioSession,
    clearPracticeTimers,
    cooldownSeconds,
    isGradingAudio,
    isPracticeTailFinalizing,
    practiceText,
    revokeUserAudioUrl,
    savePronunciationHistory,
    startPracticeCooldown,
    stopPracticeCapture,
  ]);

  const handleTogglePracticeRecording = () => {
    if (isGradingAudio || isPracticeTailFinalizing) return;
    if (isPracticeRecording) {
      stopPracticeCapture();
      return;
    }
    if (cooldownSeconds > 0) return;
    void startNewPracticeAttempt();
  };

  const handleRetryPracticeRecording = () => {
    if (isGradingAudio || isPracticeRecording || isPracticeTailFinalizing || cooldownSeconds > 0)
      return;
    void startNewPracticeAttempt();
  };

  const handleTogglePlayUserVoice = useCallback(() => {
    if (!userAudioUrl) return;

    if (isPlayingUserVoice && userAudioElRef.current) {
      stopUserAudioPlayback();
      return;
    }

    stopTTS();
    stopUserAudioPlayback();

    const audio = new Audio(userAudioUrl);
    userAudioElRef.current = audio;
    setIsPlayingUserVoice(true);

    audio.onended = () => {
      if (userAudioElRef.current === audio) {
        userAudioElRef.current = null;
      }
      setIsPlayingUserVoice(false);
    };

    audio.onerror = () => {
      if (userAudioElRef.current === audio) {
        userAudioElRef.current = null;
      }
      setIsPlayingUserVoice(false);
      setPracticeMicError('Không phát lại được bản thu trên trình duyệt này.');
    };

    void audio.play().catch(() => {
      if (userAudioElRef.current === audio) {
        userAudioElRef.current = null;
      }
      setIsPlayingUserVoice(false);
    });
  }, [isPlayingUserVoice, stopTTS, stopUserAudioPlayback, userAudioUrl]);

  const selectedToken: GradedCharacterResult | null = useMemo(() => {
    if (!gradeReport || selectedTokenIndex === null) return null;
    return gradeReport.tokens[selectedTokenIndex] ?? null;
  }, [gradeReport, selectedTokenIndex]);

  const tokenCardStyle = (
    status: GradedCharacterResult['status'],
    isSelected: boolean
  ) => {
    const ring = isSelected ? 'ring-2 ring-[#0F294A] dark:ring-[#D4AF37] shadow-sm' : '';
    if (status === 'correct') {
      return `border-[#0D9488]/65 bg-[#F0FDFA] text-[#0D9488] dark:border-[#2DD4BF]/50 dark:bg-[#0D9488]/15 dark:text-[#5EEAD4] ${ring}`;
    }
    if (status === 'tone_or_near') {
      return `border-[#B45309]/65 bg-[#FFFBEB] text-[#B45309] dark:border-[#F59E0B]/55 dark:bg-[#B45309]/15 dark:text-[#FCD34D] ${ring}`;
    }
    return `border-[#92400E]/60 bg-[#FEF3C7]/70 text-[#92400E] dark:border-[#D97706]/55 dark:bg-[#92400E]/20 dark:text-[#FCD34D] ${ring}`;
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 pb-28 sm:px-6 lg:px-8">
      {/* Top Navigation Back Strip */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
          <span>← Quay lại trang chủ</span>
        </Link>

        <PlaybackSpeedControl compact />
      </div>

      {/* Studio Header */}
      <header className="mb-8 rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309] dark:text-[#D4AF37]">
                <Mic className="h-3.5 w-3.5" />
                <span>AI Nghe Trực Tiếp &amp; Chấm Phát Âm Từng Chữ</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Giọng mẫu: {voiceGender === 'male' ? 'Nam Bắc Kinh' : 'Nữ Bắc Kinh'} ({playbackSpeed}x)
              </span>
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
              Phòng Luyện Nói AI &amp; Chuẩn Hóa Ngữ Pháp Tiếng Trung
            </h1>

            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              Thu âm trực tiếp giọng nói của bạn trên mọi thiết bị iPad, iPhone, máy tính để AI
              Gemini nghe và chấm điểm từng chữ Hán theo chuẩn thanh mẫu, vận mẫu, thanh điệu Bắc
              Kinh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="#che-do-1-sua-cau"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap"
            >
              <Wand2 className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>1. Sửa ngữ pháp câu</span>
            </a>
            <a
              href="#che-do-2-cham-phat-am"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/70 bg-[#FAF8F5] px-4 py-2 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:bg-[#20242D] dark:text-[#FAF8F5] whitespace-nowrap"
            >
              <BookOpenCheck className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>2. Chấm phát âm từng chữ</span>
            </a>
            <a
              href="#giao-tiep-thuc-te"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] whitespace-nowrap"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>3. Giao tiếp thực tế (5 chủ đề)</span>
            </a>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* MODE 1: FREE INPUT / FREE SPEAK + GRAMMAR CHECKER                     */}
      {/* ===================================================================== */}
      <section
        id="che-do-1-sua-cau"
        aria-label="Chế độ 1: Tự nhập, tự nói và sửa ngữ pháp tiếng Trung"
        className="mb-10 rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7"
      >
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
              Chế độ 1 · Tự nhập / Tự nói &amp; Sửa câu chuẩn ngữ pháp
            </p>
            <h2 className="font-display mt-0.5 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Kiểm tra ngữ pháp &amp; cách diễn đạt tự nhiên
            </h2>
          </div>

          <button
            type="button"
            disabled={isTranscribingFree || isFreeTailFinalizing}
            onClick={() => void handleToggleFreeSpeak()}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-65 ${
              isFreeRecording || isFreeTailFinalizing
                ? 'border-[#B45309] bg-[#B45309] text-white'
                : 'border-[#D4AF37] bg-[#0F294A] text-white hover:bg-[#0A1D36]'
            }`}
          >
            {isTranscribingFree ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                <span>AI đang nghe &amp; chép chữ Hán...</span>
              </>
            ) : isFreeTailFinalizing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-white" />
                <span>Đang thu trọn âm cuối...</span>
              </>
            ) : isFreeRecording ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Đang thu ({formatRecordingClock(freeRecordingSeconds)}) · Bấm để dừng</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4 text-[#D4AF37]" />
                <span>Nói tự do (Không cần câu mẫu)</span>
              </>
            )}
          </button>
        </div>

        {/* Input Box & Pinyin Live Preview */}
        <div className="space-y-3">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 sm:p-4">
            <label
              htmlFor="grammar-sentence-input"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Nhập, dán hoặc nói tự do câu tiếng Trung bạn muốn kiểm tra:
            </label>
            <textarea
              id="grammar-sentence-input"
              rows={3}
              maxLength={400}
              value={grammarInput}
              onChange={(e) => setGrammarInput(e.target.value)}
              placeholder="Ví dụ: 我是很好 / 我去学校明天 / 他比我很高 / 我吃饭在家里..."
              className="w-full resize-y rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 font-hanzi text-lg text-[var(--text-ink)] focus:border-[#D4AF37] focus:outline-none sm:text-xl"
            />
            {grammarInputPinyin && (
              <p className="mt-2 text-xs font-medium text-[#B45309] dark:text-[#D4AF37]">
                Pinyin nhận diện: <span className="font-semibold">{grammarInputPinyin}</span>
              </p>
            )}
          </div>

          {isFreeRecording && (
            <div
              role="status"
              className="space-y-2.5 rounded-xl border border-[#D4AF37] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-block h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[#0D9488]" />
                  <span className="font-semibold">
                    Đang thu âm tiếng Trung… Sau khi bấm dừng, AI sẽ chép thành chữ Hán và đọc lại.
                  </span>
                </div>
                <span className="font-mono-tabular font-bold text-[#0F294A] dark:text-[#D4AF37]">
                  {formatRecordingClock(freeRecordingSeconds)}
                </span>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                  <span>Mức âm lượng micro trực tiếp</span>
                  <span className="font-mono-tabular text-[#B45309] dark:text-[#D4AF37]">
                    {freeVolumeLevel}%
                  </span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full border border-[#D4AF37]/60 bg-white dark:bg-[#0F1115]"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={freeVolumeLevel}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0F294A] via-[#1E4B85] to-[#D4AF37] transition-[width] duration-75"
                    style={{ width: `${Math.max(4, freeVolumeLevel)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {freeMicMessage && (
            <p
              role="status"
              className="rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] px-4 py-2.5 text-xs font-medium text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
            >
              {freeMicMessage}
            </p>
          )}

          {/* Quick Vietnamese-Learner Mistake Examples */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Thử nhanh các lỗi ngữ pháp tiếng Trung người Việt hay gặp:
            </p>
            <div className="flex flex-wrap gap-2">
              {GRAMMAR_QUICK_EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  title={ex.hint}
                  onClick={() => {
                    setGrammarInput(ex.text);
                    void handleCheckGrammar(ex.text);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-ink)] transition-colors hover:border-[#D4AF37] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <span className="font-hanzi font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                    {ex.text}
                  </span>
                  <span className="hidden sm:inline text-[var(--text-muted)]">· {ex.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={checkingGrammar || !grammarInput.trim()}
              onClick={() => handleCheckGrammar()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap cursor-pointer"
            >
              {checkingGrammar ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                  <span>Đang phân tích ngữ pháp...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  <span>Kiểm tra ngữ pháp &amp; Phát âm</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!grammarInput.trim()}
              onClick={() =>
                speak(grammarInput, { tag: 'grammar-input-read', rate: playbackSpeed })
              }
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <SpeakerWaveIcon
                active={ttsPlaying && activeTag === 'grammar-input-read'}
                loading={ttsLoading && activeTag === 'grammar-input-read'}
                className="h-4 w-4 text-[#D4AF37]"
              />
              <span>Nghe câu vừa nhập</span>
            </button>

            {ttsActive && (
              <button
                type="button"
                onClick={stopTTS}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Dừng</span>
              </button>
            )}
          </div>

          {grammarError && (
            <div
              role="alert"
              className="rounded-xl border border-[#92400E]/45 bg-[#FEF3C7]/70 px-4 py-3 text-xs font-medium text-[#92400E] dark:bg-[#92400E]/20 dark:text-[#FCD34D]"
            >
              {grammarError}
            </div>
          )}
        </div>

        {/* Grammar Result Card */}
        {grammarResult && (
          <div className="mt-6 space-y-5 rounded-2xl border border-[#D4AF37]/65 bg-[#FAF8F5] p-5 dark:bg-[#171A21] sm:p-6">
            {/* 1. Status Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <div className="flex items-center gap-2">
                {grammarResult.isCorrect ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0D9488]" />
                ) : (
                  <AlertTriangle className="h-5 w-5 shrink-0 text-[#B45309]" />
                )}
                <h3
                  className={`font-display text-base font-bold sm:text-lg ${
                    grammarResult.isCorrect
                      ? 'text-[#0D9488] dark:text-[#2DD4BF]'
                      : 'text-[#B45309] dark:text-[#FCD34D]'
                  }`}
                >
                  {grammarResult.isCorrect
                    ? 'Câu đã chuẩn ngữ pháp & tự nhiên'
                    : 'Gợi ý chỉnh sửa cho đúng quy tắc'}
                </h3>
              </div>

              <span className="text-xs font-medium text-[var(--text-muted)]">
                {grammarResult.source === 'gemini'
                  ? 'Phân tích AI Gemini + Quy tắc Hán ngữ'
                  : 'Bộ phân tích quy tắc ngữ pháp Hán ngữ'}
              </span>
            </div>

            {/* 2. Corrected Sentence + Pinyin + Vietnamese Meaning */}
            <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
              <p className="text-xs font-semibold text-[var(--text-muted)]">
                {grammarResult.isCorrect ? 'Câu tiếng Trung chuẩn:' : 'Câu tiếng Trung đã chỉnh sửa:'}
              </p>
              <p className="text-sm font-semibold text-[#B45309] dark:text-[#D4AF37] sm:text-base">
                {grammarResult.correctedPinyin}
              </p>
              <p className="font-hanzi text-2xl font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
                {grammarResult.correctedText}
              </p>
              <p className="pt-1 text-sm text-[var(--text-ink)]">
                <span className="font-semibold text-[var(--text-muted)]">Nghĩa tiếng Việt: </span>
                {grammarResult.vietnameseMeaning}
              </p>
            </div>

            {/* 3. Grammar Issues Explanation & Native Alternative */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <h4 className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                  Chi tiết quy tắc ngữ pháp ({grammarResult.issues.length} điểm lưu ý)
                </h4>
                {grammarResult.issues.length === 0 ? (
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    Trật tự từ (Chủ ngữ – Thời gian – Địa điểm – Động từ – Tân ngữ), lượng từ và
                    cách dùng phó từ trong câu đều chính xác.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {grammarResult.issues.map((issue, idx) => (
                      <li
                        key={`${issue.ruleName}-${idx}`}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs"
                      >
                        <p className="font-bold text-[#B45309] dark:text-[#FCD34D]">
                          {idx + 1}. {issue.ruleName}
                        </p>
                        <p className="mt-1 font-hanzi text-sm">
                          <span className="line-through opacity-75">{issue.segment}</span>
                          <span className="mx-1.5 text-[var(--text-muted)]">→</span>
                          <span className="font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                            {issue.suggestion}
                          </span>
                        </p>
                        <p className="mt-1 leading-relaxed text-[var(--text-muted)]">
                          {issue.explanation}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-surface)] p-4">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                    Gợi ý cách nói tự nhiên hơn của người bản xứ Bắc Kinh
                  </h4>
                  <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    {grammarResult.naturalAlternative.pinyin}
                  </p>
                  <p className="font-hanzi text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    {grammarResult.naturalAlternative.hanzi}
                  </p>
                  <p className="text-xs text-[var(--text-ink)]">
                    {grammarResult.naturalAlternative.meaning}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {grammarResult.naturalAlternative.note}
                  </p>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() =>
                      speak(grammarResult.naturalAlternative.hanzi, {
                        tag: 'grammar-native',
                        rate: playbackSpeed,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <SpeakerWaveIcon
                      active={ttsPlaying && activeTag === 'grammar-native'}
                      loading={ttsLoading && activeTag === 'grammar-native'}
                      className="h-3.5 w-3.5 text-[#D4AF37]"
                    />
                    <span>Nghe cách nói bản xứ</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 4. Two Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  speak(grammarResult.correctedText, {
                    tag: 'grammar-sample',
                    rate: playbackSpeed,
                  })
                }
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
              >
                <SpeakerWaveIcon
                  active={ttsPlaying && activeTag === 'grammar-sample'}
                  loading={ttsLoading && activeTag === 'grammar-sample'}
                  className="h-4 w-4 text-[#D4AF37]"
                />
                <span>
                  Nghe mẫu câu chuẩn ({voiceGender === 'male' ? 'Nam' : 'Nữ'} Bắc Kinh)
                </span>
              </button>

              <button
                type="button"
                onClick={handleSendCorrectedToPractice}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] whitespace-nowrap cursor-pointer"
              >
                <ArrowDown className="h-4 w-4" />
                <span>Đưa câu này xuống luyện chấm phát âm</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* MODE 2: PRONUNCIATION SCORING & WORD-BY-WORD DIAGNOSTICS              */}
      {/* ===================================================================== */}
      <section
        ref={mode2SectionRef}
        id="che-do-2-cham-phat-am"
        aria-label="Chế độ 2: Chấm điểm phát âm và bắt lỗi chi tiết từng chữ Hán"
        className="rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7"
      >
        <div className="mb-5">
          <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
            Chế độ 2 · Thu âm thực tế &amp; AI Gemini nghe chấm phát âm từng chữ Hán
          </p>
          <h2 className="font-display mt-0.5 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Luyện đọc, nghe lại giọng bạn và soi lỗi từng âm tiết
          </h2>
        </div>

        {/* 4 Category Sample Library */}
        <div className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Kho 44 mẫu câu luyện đọc chuẩn Bắc Kinh (chọn hoặc tự sửa câu bên dưới):
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Nhóm mẫu câu luyện phát âm"
            className="flex flex-wrap gap-2"
          >
            {SPEAKING_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {categorySamples.map((sample) => {
              const selected = selectedSampleId === sample.id && practiceText === sample.hanzi;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSelectSample(sample)}
                  className={`flex flex-col justify-between gap-1.5 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                  }`}
                >
                  <div className="space-y-1">
                    <p
                      className={`text-[11px] font-semibold ${
                        selected ? 'text-[#D4AF37]' : 'text-[#B45309] dark:text-[#D4AF37]'
                      }`}
                    >
                      {sample.title}
                    </p>
                    <p className="font-hanzi line-clamp-2 text-base font-bold leading-snug">
                      {sample.hanzi}
                    </p>
                  </div>
                  <p
                    className={`line-clamp-1 text-xs ${
                      selected ? 'text-[#FAF8F5]/80' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {sample.meaning}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Target Practice Card */}
        <div className="rounded-2xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-5 dark:bg-[#171A21] sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  Câu mẫu đang luyện đọc:
                </span>
              </div>

              {/* Khung hiển thị chữ Hán lớn, rõ nét nằm ngay phía trên dòng Pinyin */}
              <div className="rounded-xl border border-[#D4AF37]/65 bg-white px-4 py-3.5 shadow-2xs dark:bg-[#0F294A]/40">
                <p className="font-hanzi text-2xl font-bold leading-relaxed text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
                  {practiceText.trim() ? (
                    practiceText
                  ) : (
                    <span className="text-base font-medium text-[var(--text-muted)]">
                      Chưa có chữ Hán — hãy chọn mẫu câu phía trên hoặc nhập vào ô chỉnh sửa bên dưới.
                    </span>
                  )}
                </p>
              </div>

              {practicePinyin && (
                <p className="text-sm font-semibold leading-relaxed text-[#B45309] dark:text-[#D4AF37] sm:text-base">
                  {practicePinyin}
                </p>
              )}

              <p className="text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                <span className="font-semibold text-[var(--text-muted)]">Nghĩa: </span>
                {practiceMeaning}
              </p>

              {practiceTip && (
                <p className="text-xs text-[var(--text-muted)]">
                  <strong className="text-[#0F294A] dark:text-[#D4AF37]">Mẹo phát âm: </strong>
                  {practiceTip}
                </p>
              )}

              {/* Ô chỉnh sửa trực tiếp câu mẫu đồng bộ với khung hiển thị trên */}
              <div className="pt-1">
                <label
                  htmlFor="practice-target-input"
                  className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                >
                  Chỉnh sửa trực tiếp câu mẫu (tùy chọn):
                </label>
                <textarea
                  id="practice-target-input"
                  rows={practiceText.length > 48 ? 2 : 1}
                  maxLength={400}
                  value={practiceText}
                  onChange={(e) => {
                    setSelectedSampleId(null);
                    setPracticeText(e.target.value);
                    setGradeReport(null);
                    setPhoneticAnalysis(null);
                    setSelectedTokenIndex(null);
                  }}
                  placeholder="Nhập hoặc sửa câu chữ Hán muốn luyện đọc..."
                  className="w-full resize-y rounded-xl border border-[var(--border-hairline)] bg-white px-3.5 py-2 font-hanzi text-lg font-semibold leading-snug text-[#0F294A] focus:border-[#D4AF37] focus:outline-none dark:bg-[#171A21] dark:text-[#FAF8F5]"
                />
              </div>
            </div>
          </div>

          {/* Recording & Side-by-Side Comparison Audio Controls */}
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              disabled={isGradingAudio || isPracticeTailFinalizing || (!isPracticeRecording && cooldownSeconds > 0)}
              onClick={handleTogglePracticeRecording}
              className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
                isPracticeRecording
                  ? 'border-[#B45309] bg-[#B45309] text-white'
                  : 'border-[#D4AF37] bg-[#0F294A] text-white hover:bg-[#0A1D36]'
              }`}
            >
              {isPracticeTailFinalizing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                  <span>Đang thu trọn âm cuối (+0.4s)...</span>
                </>
              ) : isGradingAudio ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                  <span>AI đang nghe &amp; chấm ngữ âm 2 bước...</span>
                </>
              ) : isPracticeRecording ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span>Dừng &amp; Chấm điểm ngay</span>
                </>
              ) : cooldownSeconds > 0 ? (
                <>
                  <RotateCcw className="h-4 w-4 text-[#D4AF37]" />
                  <span>
                    {gradeReport || hasAttemptedPractice
                      ? `Đọc lại câu này (${cooldownSeconds}s)`
                      : `Chờ chút (${cooldownSeconds}s)`}
                  </span>
                </>
              ) : gradeReport || hasAttemptedPractice ? (
                <>
                  <RotateCcw className="h-4 w-4 text-[#D4AF37]" />
                  <span>Đọc lại câu này</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 text-[#D4AF37]" />
                  <span>Bắt đầu đọc &amp; Chấm điểm</span>
                </>
              )}
            </button>

            {/* Side-by-side comparison buttons */}
            <button
              type="button"
              onClick={() =>
                speak(practiceText, { tag: 'practice-model', rate: playbackSpeed })
              }
              className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                ttsActive && activeTag === 'practice-model'
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                  : 'border-[#D4AF37]/75 bg-[var(--bg-surface)] text-[#0F294A] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5]'
              }`}
            >
              <SpeakerWaveIcon
                active={ttsPlaying && activeTag === 'practice-model'}
                loading={ttsLoading && activeTag === 'practice-model'}
                className="h-4 w-4 text-[#D4AF37]"
              />
              <span>
                Nghe giọng mẫu Bắc Kinh ({voiceGender === 'male' ? 'Nam' : 'Nữ'} · {playbackSpeed}x)
              </span>
            </button>

            <button
              type="button"
              disabled={!practiceText.trim()}
              onClick={() => {
                if (ttsActive && activeTag === 'practice-slow-model') {
                  stopTTS();
                } else {
                  speak(practiceText, { tag: 'practice-slow-model', rate: 0.6 });
                }
              }}
              title="Nghe giọng Bắc Kinh chậm rãi (0.6x) để đối chiếu từng âm tiết"
              className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                ttsActive && activeTag === 'practice-slow-model'
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                  : 'border-[#D4AF37]/75 bg-[var(--bg-surface)] text-[#0F294A] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5]'
              }`}
            >
              <SpeakerWaveIcon
                active={ttsPlaying && activeTag === 'practice-slow-model'}
                loading={ttsLoading && activeTag === 'practice-slow-model'}
                className="h-4 w-4 text-[#D4AF37]"
              />
              <span>Nghe chậm từng chữ (0.6x)</span>
            </button>

            {userAudioUrl && (
              <button
                type="button"
                onClick={handleTogglePlayUserVoice}
                className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  isPlayingUserVoice
                    ? 'border-[#0D9488] bg-[#0D9488] text-white'
                    : 'border-[#D4AF37]/75 bg-[var(--bg-surface)] text-[#0F294A] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5]'
                }`}
              >
                {isPlayingUserVoice ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Dừng giọng bạn</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current text-[#D4AF37]" />
                    <span>Nghe lại giọng của bạn</span>
                  </>
                )}
              </button>
            )}

            {ttsActive && (
              <button
                type="button"
                onClick={stopTTS}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Dừng đọc</span>
              </button>
            )}
          </div>

          {/* Live Recording Status Banner with Timer & Real-Time Volume Meter */}
          {isPracticeRecording && (
            <div
              role="status"
              className="mt-4 space-y-3 rounded-xl border border-[#D4AF37] bg-[#FFFBEB] p-4 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 font-semibold">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[#0D9488]"
                    aria-hidden="true"
                  />
                  <span className="text-[#0D9488] dark:text-[#5EEAD4]">
                    Đang thu âm giọng nói của bạn — Mời đọc to, rõ câu mẫu...
                  </span>
                </div>

                <span className="font-mono-tabular rounded-lg border border-[#D4AF37]/60 bg-white px-2.5 py-1 text-sm font-bold text-[#0F294A] dark:bg-[#0F1115] dark:text-[#D4AF37]">
                  {formatRecordingClock(recordingSeconds)}
                </span>
              </div>

              {/* Sóng âm & Đường cao độ thanh điệu trực tiếp */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                  <span>Sóng âm &amp; Đường cao độ thanh điệu trực tiếp</span>
                  <span className="font-mono-tabular text-[#B45309] dark:text-[#D4AF37]">
                    {practiceVolumeLevel}%
                  </span>
                </div>
                <div className="overflow-hidden rounded-lg border border-[#D4AF37]/50 bg-white px-2 py-1.5 dark:bg-[#0F1115]">
                  <svg
                    viewBox="0 0 320 64"
                    className="h-16 w-full"
                    role="img"
                    aria-label="Biểu đồ sóng âm và đường thanh điệu trực tiếp"
                  >
                    <line x1="0" y1="16" x2="320" y2="16" stroke="#D4AF37" strokeOpacity="0.22" strokeDasharray="3 3" />
                    <line x1="0" y1="32" x2="320" y2="32" stroke="#D4AF37" strokeOpacity="0.22" strokeDasharray="3 3" />
                    <line x1="0" y1="48" x2="320" y2="48" stroke="#D4AF37" strokeOpacity="0.22" strokeDasharray="3 3" />
                    {practiceWaveformBars.map((h, idx) => (
                      <rect
                        key={idx}
                        x={idx * (320 / STUDIO_WAVEFORM_BARS) + 3}
                        y={32 - h}
                        width="6"
                        height={h * 2}
                        rx="3"
                        fill="#0F294A"
                        fillOpacity="0.78"
                      />
                    ))}
                    <polyline
                      fill="none"
                      stroke="#D4AF37"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={practicePitchContour
                        .map(
                          (y, idx) =>
                            `${(idx * (320 / (STUDIO_PITCH_POINTS - 1))).toFixed(1)},${y}`
                        )
                        .join(' ')}
                    />
                  </svg>
                </div>
              </div>

              <p className="text-xs text-[var(--text-muted)]">
                Khi thấy sóng âm nhảy theo tiếng nói và đọc xong câu, bấm nút{' '}
                <strong>&ldquo;Dừng &amp; Chấm điểm ngay&rdquo;</strong> để AI Gemini nghe trực
                tiếp và chấm điểm từng chữ.
              </p>
            </div>
          )}

          {/* AI Analyzing Audio Status */}
          {isGradingAudio && (
            <div
              role="status"
              className="mt-4 flex items-center gap-3 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-4 py-3 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37]"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#D4AF37]" />
              <span>
                AI Gemini đang nghe trực tiếp file âm thanh của bạn để đối chiếu thanh mẫu, vận
                mẫu và 4 thanh điệu Bắc Kinh...
              </span>
            </div>
          )}

          {practiceMicError && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-[#B45309]/45 bg-[#FFFBEB] px-4 py-3 text-xs font-medium text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
            >
              {practiceMicError}
            </div>
          )}

          {/* Always-Ready 1-Tap iPad/iPhone Keyboard Mic Quick-Grading Box */}
          <div
            className={`mt-4 space-y-2.5 rounded-xl border bg-[var(--bg-surface)] p-3.5 sm:p-4 ${
              !recorderSupported
                ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/50'
                : 'border-[#D4AF37]/55'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
              <Keyboard className="h-4 w-4 shrink-0 text-[#D4AF37]" />
              <span>Dùng Micro bàn phím iPad / Chấm điểm 1 chạm (0 tốn lượt API)</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Hoặc bạn có thể chạm vào ô bên dưới rồi bấm biểu tượng Micro (🎤) trên bàn phím iPad để đọc thành chữ Hán — hệ thống so khớp trực tiếp tức thì không giới hạn lượt mỗi ngày.
            </p>
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <input
                  ref={keyboardMicInputRef}
                  type="text"
                  lang="zh-CN"
                  value={manualTranscriptInput}
                  onChange={(e) => setManualTranscriptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && manualTranscriptInput.trim()) {
                      e.preventDefault();
                      hasSavedAttemptRef.current = false;
                      setPronHistorySaved(false);
                      finalizeGradeFromKeyboard(manualTranscriptInput);
                    }
                  }}
                  placeholder="Chạm vào đây rồi bấm Micro (🎤) trên bàn phím để đọc..."
                  className="min-h-[48px] w-full rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-3.5 pr-16 font-hanzi text-base text-[var(--text-ink)] focus:border-[#D4AF37] focus:outline-none"
                />
                {manualTranscriptInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setManualTranscriptInput('');
                      keyboardMicInputRef.current?.focus();
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                  >
                    Xóa
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={!manualTranscriptInput.trim()}
                onClick={() => {
                  hasSavedAttemptRef.current = false;
                  setPronHistorySaved(false);
                  finalizeGradeFromKeyboard(manualTranscriptInput);
                }}
                className="min-h-[48px] w-full lg:w-auto rounded-lg border border-[#D4AF37] bg-[#0F294A] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0A1D36] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                Chấm điểm ngay
              </button>
            </div>
          </div>
        </div>

        {/* 2-Step AI Phonetic Analysis Card (Audio Recording) */}
        {phoneticAnalysis && (
          <div className="mt-6 space-y-3">
            <PhoneticAnalysisCard
              targetSentence={practiceText}
              targetPinyin={getToneMarkedPinyin(practiceText)}
              result={phoneticAnalysis}
              speak={speak}
              ttsLoading={ttsLoading}
              ttsPlaying={ttsPlaying}
              activeTag={activeTag}
              onRetryRecord={handleRetryPracticeRecording}
              disableRetry={
                isGradingAudio ||
                isPracticeRecording ||
                isPracticeTailFinalizing ||
                cooldownSeconds > 0
              }
            />
            {user ? (
              pronHistorySaved && (
                <p className="px-1 text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                  Đã lưu điểm phát âm vào{' '}
                  <Link href="/tai-khoan" className="underline underline-offset-2">
                    lịch sử học tập tài khoản
                  </Link>
                  .
                </p>
              )
            ) : (
              <p className="px-1 text-xs text-[#B45309] dark:text-[#D4AF37]">
                <Link href="/dang-nhap" className="underline underline-offset-2">
                  Đăng nhập
                </Link>{' '}
                để lưu điểm luyện phát âm vào hồ sơ cá nhân.
              </p>
            )}
          </div>
        )}

        {/* Pronunciation Score & Per-Character Inspection (Keyboard Dictation Fallback) */}
        {gradeReport && !phoneticAnalysis && (
          <div className="mt-6 space-y-5 rounded-2xl border border-[#D4AF37]/70 bg-[var(--bg-canvas)] p-5 sm:p-6">
            {/* Score Summary Strip */}
            <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-[#D4AF37] bg-[#0F294A] text-white">
                  <span className="font-display font-mono-tabular text-2xl font-bold text-[#D4AF37]">
                    {gradeReport.overallScore}%
                  </span>
                  <span className="text-[10px] font-medium text-[#FAF8F5]/85">Điểm phát âm</span>
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-bold text-[var(--text-ink)]">
                    {gradeReport.summaryComment}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-mono-tabular font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                      {gradeReport.correctCount} chữ chuẩn
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular font-semibold text-[#B45309] dark:text-[#FCD34D]">
                      {gradeReport.nearCount} chữ lệch thanh/gần đúng
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular font-semibold text-[#92400E] dark:text-[#FBBF24]">
                      {gradeReport.wrongCount} chữ cần sửa
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    AI nghe được:{' '}
                    <span className="font-hanzi font-semibold text-[var(--text-ink)]">
                      {gradeReport.recognizedText}
                    </span>
                  </p>
                  {user ? (
                    pronHistorySaved && (
                      <p className="text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                        Đã lưu điểm phát âm vào{' '}
                        <Link href="/tai-khoan" className="underline underline-offset-2">
                          lịch sử học tập tài khoản
                        </Link>
                        .
                      </p>
                    )
                  ) : (
                    <p className="text-xs text-[#B45309] dark:text-[#D4AF37]">
                      <Link href="/dang-nhap" className="underline underline-offset-2">
                        Đăng nhập
                      </Link>{' '}
                      để lưu điểm luyện phát âm vào hồ sơ cá nhân.
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={isGradingAudio || isPracticeRecording || cooldownSeconds > 0}
                onClick={handleRetryPracticeRecording}
                className="inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>
                  {cooldownSeconds > 0 ? `Đọc lại câu này (${cooldownSeconds}s)` : 'Đọc lại câu này'}
                </span>
              </button>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0D9488]" />
                <span>Đọc chuẩn</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309] dark:text-[#FCD34D]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#B45309]" />
                <span>Gần đúng / Lệch thanh điệu</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#92400E] dark:text-[#FBBF24]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#92400E]" />
                <span>Chưa rõ / Cần sửa</span>
              </span>
              <span className="text-[var(--text-muted)]">
                (Bấm vào từng chữ Hán bên dưới để xem lỗi chi tiết &amp; nghe sửa)
              </span>
            </div>

            {/* Interactive Token Grid */}
            <div className="flex flex-wrap gap-2.5">
              {gradeReport.tokens.map((tok) => {
                const isSelected = selectedTokenIndex === tok.index;
                return (
                  <button
                    key={`${tok.targetChar}-${tok.index}`}
                    type="button"
                    onClick={() => setSelectedTokenIndex(tok.index)}
                    className={`flex min-w-[60px] flex-col items-center rounded-xl border px-3 py-2 transition-transform hover:-translate-y-0.5 cursor-pointer ${tokenCardStyle(
                      tok.status,
                      isSelected
                    )}`}
                  >
                    <span className="text-[11px] font-semibold leading-tight">
                      {tok.targetPinyin}
                    </span>
                    <span className="font-hanzi mt-0.5 text-2xl font-bold leading-none">
                      {tok.targetChar}
                    </span>
                    <span className="mt-1 text-[10px] font-medium opacity-85">
                      {tok.status === 'correct'
                        ? 'Chuẩn'
                        : tok.status === 'tone_or_near'
                        ? 'Lệch thanh'
                        : 'Cần sửa'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Character Detailed Inspector */}
            {selectedToken && (
              <div className="rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-bold text-[#0F294A] dark:text-[#D4AF37]">
                        Chẩn đoán chữ #{selectedToken.index + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Thanh mẫu: <strong>{selectedToken.targetInitial || '(âm mở)'}</strong> · Vận
                        mẫu: <strong>{selectedToken.targetFinal || '—'}</strong> ·{' '}
                        <strong>{formatToneLabel(selectedToken.targetTone)}</strong>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-3">
                      <span className="font-hanzi text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {selectedToken.targetChar} ({selectedToken.targetPinyin})
                      </span>
                      {selectedToken.recognizedChar && (
                        <>
                          <span className="text-xs text-[var(--text-muted)]">vs AI nghe được:</span>
                          <span className="font-hanzi text-lg font-bold text-[#B45309] dark:text-[#FCD34D]">
                            {selectedToken.recognizedChar} ({selectedToken.recognizedPinyin} ·{' '}
                            {formatToneLabel(selectedToken.recognizedTone)})
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                      {selectedToken.reason}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      speak(selectedToken.targetChar, {
                        rate: 0.75,
                        tag: `char-fix-${selectedToken.index}`,
                      })
                    }
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
                  >
                    <SpeakerWaveIcon
                      active={ttsPlaying && activeTag === `char-fix-${selectedToken.index}`}
                      loading={ttsLoading && activeTag === `char-fix-${selectedToken.index}`}
                      className="h-4 w-4 text-[#D4AF37]"
                    />
                    <span>Nghe mẫu chữ này (0.75x)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* SECTION 3: PRACTICAL REAL-LIFE DIALOGUES (5 TOPICS FROM SUPABASE)     */}
      {/* ===================================================================== */}
      <PracticalDialoguesSection
        onPracticeDialogue={handlePracticeDialogue}
        speak={speak}
        voiceGender={voiceGender}
        playbackSpeed={playbackSpeed}
        ttsLoading={ttsLoading}
        ttsPlaying={ttsPlaying}
        activeTag={activeTag}
      />
    </div>
  );
}
