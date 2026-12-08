'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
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
  MicOff,
  RotateCcw,
  Sparkles,
  Square,
  Wand2,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { PracticalDialoguesSection } from '@/components/PracticalDialoguesSection';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import type { GrammarAnalysisResult } from '@/lib/chineseGrammarRules';
import {
  getToneMarkedPinyin,
  gradePronunciation,
  type GradedCharacterResult,
  type PronunciationGradeReport,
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

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function formatToneLabel(tone: number | null): string {
  if (tone === null) return '—';
  if (tone === 0) return 'Khinh thanh (nhẹ)';
  return `Thanh ${tone}`;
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

  // ---------------- MODE 1: Free Input / Free Speech + Grammar Checker ----------------
  const [grammarInput, setGrammarInput] = useState<string>(
    initialClean || '我是很好，你呢？'
  );
  const [isFreeListening, setIsFreeListening] = useState<boolean>(false);
  const [freeLiveTranscript, setFreeLiveTranscript] = useState<string>('');
  const [freeMicMessage, setFreeMicMessage] = useState<string | null>(null);
  const [checkingGrammar, setCheckingGrammar] = useState<boolean>(false);
  const [grammarError, setGrammarError] = useState<string | null>(null);
  const [grammarResult, setGrammarResult] = useState<GrammarAnalysisResult | null>(null);

  const freeRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const isFreeRecActiveRef = useRef<boolean>(false);
  const freeSpokenTextRef = useRef<string>('');
  const freeSessionIdRef = useRef<number>(0);
  const hasCompletedFreeSessionRef = useRef<boolean>(false);
  const freeStartWatchdogRef = useRef<number | null>(null);
  const freeRetryTimerRef = useRef<number | null>(null);

  // ---------------- MODE 2: Pronunciation Grader & Word-by-Word Diagnostics ----------------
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
      ? 'Bấm "Nghe giọng mẫu Bắc Kinh" hoặc "Nghe chậm từng chữ (0.6x)" trước, sau đó bấm "Bắt đầu đọc & Chấm điểm" để đối chiếu từng âm tiết.'
      : defaultSample.focusTip
  );

  const [isPracticeRecording, setIsPracticeRecording] = useState<boolean>(false);
  const [hasAttemptedPractice, setHasAttemptedPractice] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [manualTranscriptInput, setManualTranscriptInput] = useState<string>('');
  const [showKeyboardMicFallback, setShowKeyboardMicFallback] = useState<boolean>(false);
  const [practiceMicError, setPracticeMicError] = useState<string | null>(null);
  const [speechApiSupported, setSpeechApiSupported] = useState<boolean>(true);
  const [gradeReport, setGradeReport] = useState<PronunciationGradeReport | null>(null);
  const [selectedTokenIndex, setSelectedTokenIndex] = useState<number | null>(null);
  const [pronHistorySaved, setPronHistorySaved] = useState<boolean>(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const isPracticeRecActiveRef = useRef<boolean>(false);
  const startWatchdogRef = useRef<number | null>(null);
  const retryStartTimerRef = useRef<number | null>(null);
  const spokenTextRef = useRef<string>('');
  const practiceSessionIdRef = useRef<number>(0);
  const hasCompletedPracticeSessionRef = useRef<boolean>(false);
  const mode2SectionRef = useRef<HTMLElement | null>(null);
  const keyboardMicInputRef = useRef<HTMLInputElement | null>(null);
  const hasSavedAttemptRef = useRef<boolean>(false);

  const clearPracticeTimers = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (startWatchdogRef.current !== null) {
      window.clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
    if (retryStartTimerRef.current !== null) {
      window.clearTimeout(retryStartTimerRef.current);
      retryStartTimerRef.current = null;
    }
  }, []);

  const clearFreeTimers = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (freeStartWatchdogRef.current !== null) {
      window.clearTimeout(freeStartWatchdogRef.current);
      freeStartWatchdogRef.current = null;
    }
    if (freeRetryTimerRef.current !== null) {
      window.clearTimeout(freeRetryTimerRef.current);
      freeRetryTimerRef.current = null;
    }
  }, []);

  const detachRecognitionHandlers = useCallback((rec: BrowserSpeechRecognition | null) => {
    if (!rec) return;
    try {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
    } catch {
      // Ignore handler detach errors
    }
  }, []);

  const releasePlaybackAudioForMic = useCallback(() => {
    stopTTS();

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
          audioEl.removeAttribute('src');
          audioEl.load();
        } catch {
          // Ignore audio cleanup errors
        }
      });
    }
  }, [stopTTS]);

  const cleanupAudioSession = useCallback(() => {
    clearPracticeTimers();
    clearFreeTimers();
    releasePlaybackAudioForMic();

    if (freeRecognitionRef.current) {
      detachRecognitionHandlers(freeRecognitionRef.current);
      if (isFreeRecActiveRef.current) {
        isFreeRecActiveRef.current = false;
        try {
          freeRecognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
      }
    }

    if (recognitionRef.current) {
      detachRecognitionHandlers(recognitionRef.current);
      if (isPracticeRecActiveRef.current) {
        isPracticeRecActiveRef.current = false;
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
      }
    }

    setIsFreeListening(false);
    setIsPracticeRecording(false);
  }, [clearFreeTimers, clearPracticeTimers, detachRecognitionHandlers, releasePlaybackAudioForMic]);

  useEffect(() => {
    setSpeechApiSupported(Boolean(getSpeechRecognitionCtor()));
  }, []);

  // Release SpeechRecognition instances and timers cleanly on unmount
  useEffect(() => {
    return () => {
      clearPracticeTimers();
      clearFreeTimers();
      if (freeRecognitionRef.current) {
        detachRecognitionHandlers(freeRecognitionRef.current);
        try {
          freeRecognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
        freeRecognitionRef.current = null;
      }
      if (recognitionRef.current) {
        detachRecognitionHandlers(recognitionRef.current);
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
        recognitionRef.current = null;
      }
    };
  }, [clearFreeTimers, clearPracticeTimers, detachRecognitionHandlers]);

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

  // ---------------- MODE 1 HANDLERS ----------------
  const completeFreeAttempt = useCallback(
    (sessionId: number) => {
      if (freeSessionIdRef.current !== sessionId) return;
      if (hasCompletedFreeSessionRef.current) return;
      hasCompletedFreeSessionRef.current = true;

      clearFreeTimers();
      setIsFreeListening(false);
      const captured = freeSpokenTextRef.current.trim();
      if (captured) {
        setGrammarInput(captured);
        speak(captured, { tag: 'free-echo', rate: playbackSpeed });
      } else {
        setFreeMicMessage('Chưa nghe rõ giọng đọc, bạn hãy bấm Nói tự do và nói to hơn nhé');
      }
    },
    [clearFreeTimers, playbackSpeed, speak]
  );

  const stopFreeSpeechRecognition = useCallback(() => {
    const activeSessionId = freeSessionIdRef.current;
    clearFreeTimers();
    isFreeRecActiveRef.current = false;
    setIsFreeListening(false);

    const rec = freeRecognitionRef.current;
    if (rec) {
      detachRecognitionHandlers(rec);
      try {
        rec.stop();
      } catch {
        try {
          rec.abort();
        } catch {
          // Ignore stop/abort errors
        }
      }
    }

    completeFreeAttempt(activeSessionId);
  }, [clearFreeTimers, completeFreeAttempt, detachRecognitionHandlers]);

  const handleToggleFreeSpeak = () => {
    if (isFreeListening) {
      stopFreeSpeechRecognition();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setFreeMicMessage(
        'Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói trực tiếp (SpeechRecognition). Bạn hãy dùng Chrome, Edge hoặc Safari mới nhất, hoặc gõ trực tiếp câu tiếng Trung vào ô bên dưới.'
      );
      return;
    }

    // Dọn dẹp phần cứng âm thanh & phiên cũ trước khi thu
    cleanupAudioSession();

    freeSessionIdRef.current += 1;
    const currentSessionId = freeSessionIdRef.current;
    hasCompletedFreeSessionRef.current = false;
    freeSpokenTextRef.current = '';
    setFreeMicMessage(null);
    setFreeLiveTranscript('');

    // Tái sử dụng duy nhất một thực thể SpeechRecognition trong freeRecognitionRef
    if (!freeRecognitionRef.current) {
      freeRecognitionRef.current = new Ctor();
    }
    const recognition = freeRecognitionRef.current;
    recognition.lang = 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      if (freeSessionIdRef.current !== currentSessionId) return;
      isFreeRecActiveRef.current = true;
      clearFreeTimers();
    };

    recognition.onresult = (event) => {
      if (freeSessionIdRef.current !== currentSessionId) return;
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const resultItem = event.results[i];
        combined += resultItem?.[0]?.transcript ?? '';
      }
      const cleaned = combined.trim();
      if (cleaned) {
        freeSpokenTextRef.current = cleaned;
        setFreeLiveTranscript(cleaned);
        setGrammarInput(cleaned);
      }
    };

    recognition.onerror = (event) => {
      if (freeSessionIdRef.current !== currentSessionId) return;
      isFreeRecActiveRef.current = false;
      clearFreeTimers();
      hasCompletedFreeSessionRef.current = true;
      setIsFreeListening(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setFreeMicMessage(
          'Quyền truy cập Micro bị từ chối. Vui lòng cho phép trình duyệt sử dụng Micro rồi thử lại.'
        );
      } else if (event.error === 'no-speech') {
        setFreeMicMessage('Chưa nghe rõ giọng đọc, bạn hãy bấm Nói tự do và nói to hơn nhé');
      } else if (event.error !== 'aborted') {
        setFreeMicMessage('Không thể thu âm lúc này. Bạn có thể thử lại hoặc nhập trực tiếp.');
      }
    };

    recognition.onend = () => {
      if (freeSessionIdRef.current !== currentSessionId) return;
      isFreeRecActiveRef.current = false;
      completeFreeAttempt(currentSessionId);
    };

    isFreeRecActiveRef.current = true;
    setIsFreeListening(true);

    if (typeof window !== 'undefined') {
      freeStartWatchdogRef.current = window.setTimeout(() => {
        freeStartWatchdogRef.current = null;
        if (freeSessionIdRef.current !== currentSessionId) return;
        isFreeRecActiveRef.current = false;
        hasCompletedFreeSessionRef.current = true;
        detachRecognitionHandlers(recognition);
        try {
          recognition.abort();
        } catch {
          // Ignore abort errors
        }
        setIsFreeListening(false);
        setFreeMicMessage(
          'Trình duyệt đang tạm khóa Micro web, bạn hãy bấm thử lại hoặc dùng bàn phím iPad/iPhone để nhập giọng nói trực tiếp vào ô bên dưới.'
        );
      }, 2500);
    }

    const startFreeRecognition = (allowRetry: boolean) => {
      try {
        recognition.start();
      } catch (err) {
        const errName = err instanceof Error ? err.name : '';
        const errMsg = err instanceof Error ? err.message : '';
        const isInvalidState =
          errName === 'InvalidStateError' ||
          errMsg.toLowerCase().includes('already started') ||
          errMsg.toLowerCase().includes('invalidstate');

        if (isInvalidState && allowRetry && typeof window !== 'undefined') {
          try {
            recognition.abort();
          } catch {
            // Ignore abort errors
          }
          freeRetryTimerRef.current = window.setTimeout(() => {
            freeRetryTimerRef.current = null;
            if (freeSessionIdRef.current !== currentSessionId) return;
            startFreeRecognition(false);
          }, 350);
          return;
        }

        isFreeRecActiveRef.current = false;
        clearFreeTimers();
        hasCompletedFreeSessionRef.current = true;
        setIsFreeListening(false);
        setFreeMicMessage('Không thể khởi động Micro. Vui lòng thử lại hoặc nhập trực tiếp.');
      }
    };

    startFreeRecognition(true);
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
        setGrammarError(payload.error || 'Không thể kiểm tra câu lúc này.');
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
    setSelectedSampleId(null);
    setPracticeText(grammarResult.correctedText);
    setPracticeMeaning(grammarResult.vietnameseMeaning);
    setPracticeTip(
      grammarResult.naturalAlternative?.hanzi
        ? `Gợi ý bản xứ Bắc Kinh: "${grammarResult.naturalAlternative.hanzi}" (${grammarResult.naturalAlternative.pinyin})`
        : 'Đọc theo mẫu câu vừa được chuẩn hóa ngữ pháp.'
    );
    setGradeReport(null);
    setSelectedTokenIndex(null);
    setInterimTranscript('');
    setManualTranscriptInput('');
    setPracticeMicError(null);
    setPronHistorySaved(false);
    hasSavedAttemptRef.current = false;
    mode2SectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ---------------- MODE 2 HANDLERS ----------------
  const handleSelectSample = (sample: SpeakingSampleItem) => {
    cleanupAudioSession();
    setSelectedSampleId(sample.id);
    setPracticeText(sample.hanzi);
    setPracticeMeaning(sample.meaning);
    setPracticeTip(sample.focusTip);
    setGradeReport(null);
    setSelectedTokenIndex(null);
    setInterimTranscript('');
    setManualTranscriptInput('');
    setPracticeMicError(null);
    setPronHistorySaved(false);
    hasSavedAttemptRef.current = false;
  };

  const handlePracticeDialogue = useCallback(
    (dialogue: PracticalDialogueRecord) => {
      cleanupAudioSession();
      setSelectedSampleId(null);
      setPracticeText(dialogue.hanzi);
      setPracticeMeaning(dialogue.meaning);
      setPracticeTip(
        dialogue.context_note
          ? `${dialogue.topic}: ${dialogue.context_note}`
          : `Chủ đề giao tiếp thực tế: ${dialogue.topic}`
      );
      setGradeReport(null);
      setSelectedTokenIndex(null);
      setInterimTranscript('');
      setManualTranscriptInput('');
      setPracticeMicError(null);
      setPronHistorySaved(false);
      hasSavedAttemptRef.current = false;
      mode2SectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [cleanupAudioSession]
  );

  const finalizeGrade = useCallback(
    (spokenText: string) => {
      const cleanSpoken = spokenText.trim();
      if (!cleanSpoken) {
        setPracticeMicError(
          'Chưa nghe rõ giọng đọc, bạn hãy bấm Bắt đầu đọc và nói to hơn nhé'
        );
        return;
      }
      setPracticeMicError(null);
      const report = gradePronunciation(practiceText, cleanSpoken);
      setGradeReport(report);
      const firstIssueIdx = report.tokens.findIndex((t) => t.status !== 'correct');
      setSelectedTokenIndex(firstIssueIdx >= 0 ? firstIssueIdx : report.tokens.length > 0 ? 0 : null);

      if (user && !hasSavedAttemptRef.current) {
        hasSavedAttemptRef.current = true;
        const supabase = getBrowserSupabaseClient();
        if (supabase) {
          const topicLabel =
            report.targetSentence.trim().slice(0, 120) ||
            practiceText.trim().slice(0, 120) ||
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
        }
      }
    },
    [practiceText, user]
  );

  const completePracticeAttempt = useCallback(
    (sessionId: number) => {
      if (practiceSessionIdRef.current !== sessionId) return;
      if (hasCompletedPracticeSessionRef.current) return;
      hasCompletedPracticeSessionRef.current = true;

      isPracticeRecActiveRef.current = false;
      clearPracticeTimers();
      setIsPracticeRecording(false);
      setHasAttemptedPractice(true);

      const captured = spokenTextRef.current.trim();
      if (!captured) {
        setPracticeMicError(
          'Chưa nghe rõ giọng đọc, bạn hãy bấm Bắt đầu đọc và nói to hơn nhé'
        );
        return;
      }

      finalizeGrade(captured);
    },
    [clearPracticeTimers, finalizeGrade]
  );

  const stopPracticeCapture = useCallback(() => {
    const activeSessionId = practiceSessionIdRef.current;

    // 1. Nhả nút tức thì & xóa toàn bộ bộ đếm giờ ngay trong handler, tuyệt đối không chờ onend
    isPracticeRecActiveRef.current = false;
    setIsPracticeRecording(false);
    setHasAttemptedPractice(true);
    clearPracticeTimers();

    // 2. Bọc recognitionRef.current?.stop() trong try/catch để không bao giờ văng lỗi
    const rec = recognitionRef.current;
    if (rec) {
      detachRecognitionHandlers(rec);
      try {
        rec.stop();
      } catch {
        try {
          rec.abort();
        } catch {
          // Ignore stop/abort errors if already closed
        }
      }
    }

    // 3. Chấm điểm ngay từ spokenTextRef.current hoặc nhắc nhẹ & mở khóa nút ngay
    completePracticeAttempt(activeSessionId);
  }, [clearPracticeTimers, completePracticeAttempt, detachRecognitionHandlers]);

  const startNewPracticeAttempt = useCallback(() => {
    if (!practiceText.trim()) {
      setPracticeMicError('Vui lòng chọn hoặc nhập câu mẫu cần luyện đọc.');
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechApiSupported(false);
      setShowKeyboardMicFallback(true);
      setPracticeMicError(
        'Trình duyệt này chưa hỗ trợ nhận diện giọng nói trực tiếp. Hãy dùng nút Micro trên bàn phím iPad/iPhone ở ô bên dưới.'
      );
      return;
    }

    // Bước 1: Ngắt speechSynthesis, tạm dừng + xóa src mọi thẻ <audio> để trả phần cứng âm thanh về chế độ Thu âm
    cleanupAudioSession();

    // Bước 2: Reset sạch bộ đệm tạm & giao diện cho lượt đọc mới
    practiceSessionIdRef.current += 1;
    const currentSessionId = practiceSessionIdRef.current;
    hasCompletedPracticeSessionRef.current = false;
    hasSavedAttemptRef.current = false;
    spokenTextRef.current = '';

    setPracticeMicError(null);
    setGradeReport(null);
    setSelectedTokenIndex(null);
    setInterimTranscript('');
    setPronHistorySaved(false);

    // Bước 3: Chỉ khởi tạo MỘT thực thể SpeechRecognition duy nhất trong recognitionRef và tái sử dụng
    if (!recognitionRef.current) {
      recognitionRef.current = new Ctor();
    }
    const recognition = recognitionRef.current;
    recognition.lang = 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      if (practiceSessionIdRef.current !== currentSessionId) return;
      isPracticeRecActiveRef.current = true;
      clearPracticeTimers();
    };

    recognition.onresult = (event) => {
      if (practiceSessionIdRef.current !== currentSessionId) return;
      let fullTranscript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const resultItem = event.results[i];
        fullTranscript += resultItem?.[0]?.transcript ?? '';
      }
      const cleaned = fullTranscript.trim();
      if (cleaned) {
        spokenTextRef.current = cleaned;
        setInterimTranscript(cleaned);
      }
    };

    recognition.onerror = (event) => {
      if (practiceSessionIdRef.current !== currentSessionId) return;
      isPracticeRecActiveRef.current = false;
      clearPracticeTimers();
      setIsPracticeRecording(false);
      setHasAttemptedPractice(true);

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        hasCompletedPracticeSessionRef.current = true;
        setShowKeyboardMicFallback(true);
        setPracticeMicError(
          'Trình duyệt đang tạm khóa Micro web, bạn hãy bấm thử lại hoặc dùng nút Micro bàn phím iPad bên dưới'
        );
      } else if (event.error === 'no-speech') {
        completePracticeAttempt(currentSessionId);
      } else if (event.error !== 'aborted') {
        if (spokenTextRef.current.trim()) {
          completePracticeAttempt(currentSessionId);
        } else {
          hasCompletedPracticeSessionRef.current = true;
          setShowKeyboardMicFallback(true);
          setPracticeMicError(
            'Trình duyệt đang tạm khóa Micro web, bạn hãy bấm thử lại hoặc dùng nút Micro bàn phím iPad bên dưới'
          );
        }
      }
    };

    recognition.onend = () => {
      if (practiceSessionIdRef.current !== currentSessionId) return;
      isPracticeRecActiveRef.current = false;
      clearPracticeTimers();
      completePracticeAttempt(currentSessionId);
    };

    // Bước 4: Bật trạng thái đang thu & khởi chạy bộ đếm giám sát Watchdog 2.5 giây
    isPracticeRecActiveRef.current = true;
    setIsPracticeRecording(true);

    if (typeof window !== 'undefined') {
      startWatchdogRef.current = window.setTimeout(() => {
        startWatchdogRef.current = null;
        if (practiceSessionIdRef.current !== currentSessionId) return;
        isPracticeRecActiveRef.current = false;
        hasCompletedPracticeSessionRef.current = true;
        detachRecognitionHandlers(recognition);
        try {
          recognition.abort();
        } catch {
          // Ignore abort errors
        }
        setIsPracticeRecording(false);
        setHasAttemptedPractice(true);
        setShowKeyboardMicFallback(true);
        setPracticeMicError(
          'Trình duyệt đang tạm khóa Micro web, bạn hãy bấm thử lại hoặc dùng nút Micro bàn phím iPad bên dưới'
        );
      }, 2500);
    }

    // Bước 5: Gọi start() đồng bộ, tự động hồi phục InvalidStateError sau 350ms
    const launchRecognition = (allowRetry: boolean) => {
      try {
        recognition.start();
      } catch (err) {
        const errName = err instanceof Error ? err.name : '';
        const errMsg = err instanceof Error ? err.message : '';
        const isInvalidState =
          errName === 'InvalidStateError' ||
          errMsg.toLowerCase().includes('already started') ||
          errMsg.toLowerCase().includes('invalidstate');

        if (isInvalidState && allowRetry && typeof window !== 'undefined') {
          try {
            recognition.abort();
          } catch {
            // Ignore abort errors
          }
          retryStartTimerRef.current = window.setTimeout(() => {
            retryStartTimerRef.current = null;
            if (practiceSessionIdRef.current !== currentSessionId) return;
            launchRecognition(false);
          }, 350);
          return;
        }

        isPracticeRecActiveRef.current = false;
        clearPracticeTimers();
        hasCompletedPracticeSessionRef.current = true;
        setIsPracticeRecording(false);
        setHasAttemptedPractice(true);
        setShowKeyboardMicFallback(true);
        setPracticeMicError(
          'Trình duyệt đang tạm khóa Micro web, bạn hãy bấm thử lại hoặc dùng nút Micro bàn phím iPad bên dưới'
        );
      }
    };

    launchRecognition(true);
  }, [
    cleanupAudioSession,
    clearPracticeTimers,
    completePracticeAttempt,
    detachRecognitionHandlers,
    practiceText,
  ]);

  const handleTogglePracticeRecording = () => {
    if (isPracticeRecording) {
      stopPracticeCapture();
      return;
    }
    startNewPracticeAttempt();
  };

  const handleRetryPracticeRecording = () => {
    startNewPracticeAttempt();
  };

  const handleOpenKeyboardMicFallback = () => {
    if (isPracticeRecording) {
      isPracticeRecActiveRef.current = false;
      clearPracticeTimers();
      hasCompletedPracticeSessionRef.current = true;
      setIsPracticeRecording(false);
      const rec = recognitionRef.current;
      if (rec) {
        detachRecognitionHandlers(rec);
        try {
          rec.abort();
        } catch {
          // Ignore abort errors
        }
      }
    }

    flushSync(() => {
      setShowKeyboardMicFallback(true);
    });
    keyboardMicInputRef.current?.focus();
  };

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
      return `border-[#0D9488]/60 bg-[#F0FDFA] text-[#0D9488] dark:border-[#2DD4BF]/50 dark:bg-[#0D9488]/15 dark:text-[#5EEAD4] ${ring}`;
    }
    if (status === 'tone_or_near') {
      return `border-[#B45309]/65 bg-[#FFFBEB] text-[#B45309] dark:border-[#F59E0B]/55 dark:bg-[#B45309]/15 dark:text-[#FCD34D] ${ring}`;
    }
    return `border-[#9A3412]/65 bg-[#FFF7ED] text-[#9A3412] dark:border-[#EA580C]/55 dark:bg-[#9A3412]/20 dark:text-[#FDBA74] ${ring}`;
  };

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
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
                <span>AI Sửa Ngữ Pháp &amp; Chấm Phát Âm Từng Chữ</span>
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
              Tự do nhập hoặc nói câu tiếng Trung để sửa lỗi ngữ pháp đặc trưng của người Việt,
              sau đó đọc lại và chấm điểm chi tiết từng chữ Hán kèm phân tích thanh mẫu, vận mẫu,
              thanh điệu.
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
            onClick={handleToggleFreeSpeak}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isFreeListening
                ? 'border-[#B45309] bg-[#B45309] text-white'
                : 'border-[#D4AF37] bg-[#0F294A] text-white hover:bg-[#0A1D36]'
            }`}
          >
            {isFreeListening ? (
              <>
                <MicOff className="h-4 w-4" />
                <span>Đang nghe tiếng Trung… Bấm để dừng</span>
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

          {isFreeListening && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
            >
              <span>
                Hãy nói bằng tiếng Trung (zh-CN). Hệ thống sẽ ghi thành chữ Hán và phát lại giọng
                Bắc Kinh khi bạn nói xong.
              </span>
              {freeLiveTranscript && (
                <span className="font-hanzi font-semibold">{freeLiveTranscript}</span>
              )}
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
              className="rounded-xl border border-[#9A3412]/45 bg-[#FFF7ED] px-4 py-3 text-xs font-medium text-[#9A3412] dark:bg-[#9A3412]/20 dark:text-[#FDBA74]"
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
            Chế độ 2 · Chấm điểm phát âm &amp; bắt lỗi từng chữ Hán
          </p>
          <h2 className="font-display mt-0.5 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Luyện đọc, nghe chậm đối chiếu và soi lỗi từng âm tiết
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
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="practice-target-input"
                  className="text-xs font-semibold text-[var(--text-muted)]"
                >
                  Câu mẫu đang luyện đọc (bạn có thể chỉnh sửa trực tiếp):
                </label>
              </div>

              <textarea
                id="practice-target-input"
                rows={practiceText.length > 48 ? 3 : 2}
                maxLength={400}
                value={practiceText}
                onChange={(e) => {
                  setSelectedSampleId(null);
                  setPracticeText(e.target.value);
                  setGradeReport(null);
                  setSelectedTokenIndex(null);
                }}
                className="w-full resize-y rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 font-hanzi text-2xl font-bold leading-relaxed text-[#0F294A] focus:border-[#D4AF37] focus:outline-none dark:text-[#FAF8F5] sm:text-3xl"
              />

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
            </div>
          </div>

          {/* Recording & Side-by-Side Comparison Audio Controls */}
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              onClick={handleTogglePracticeRecording}
              className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                isPracticeRecording
                  ? 'border-[#B45309] bg-[#B45309] text-white'
                  : 'border-[#D4AF37] bg-[#0F294A] text-white hover:bg-[#0A1D36]'
              }`}
            >
              {isPracticeRecording ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span>Dừng &amp; Chấm điểm ngay</span>
                </>
              ) : gradeReport ? (
                <>
                  <RotateCcw className="h-4 w-4 text-[#D4AF37]" />
                  <span>Đọc lại để cải thiện điểm</span>
                </>
              ) : hasAttemptedPractice ? (
                <>
                  <Mic className="h-4 w-4 text-[#D4AF37]" />
                  <span>Bắt đầu đọc lại</span>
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

          {/* Live Transcript Banner during Recording */}
          {isPracticeRecording && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-[#D4AF37] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
            >
              <p className="font-semibold">
                Đang nghe &amp; nhận diện chữ Hán theo thời gian thực (zh-CN)...
              </p>
              <p className="font-hanzi mt-1.5 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                {interimTranscript || 'Hãy đọc to câu mẫu bằng tiếng Trung...'}
              </p>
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

          {/* Compact Fallback Button for iPad/iPhone Safari Private Browsing */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenKeyboardMicFallback}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] cursor-pointer"
            >
              <Keyboard className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Dùng Micro bàn phím iPad / Nhập câu vừa đọc</span>
            </button>
          </div>

          {/* Quick Apple Keyboard Mic / Manual Transcript Grader */}
          {(showKeyboardMicFallback || !speechApiSupported) && (
            <div className="mt-3 space-y-2 rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-3.5 sm:p-4">
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                Chạm vào ô bên dưới rồi nhấn biểu tượng <strong className="text-[#0F294A] dark:text-[#D4AF37]">Micro</strong> trên góc bàn phím iPad/iPhone để đọc tiếng Trung (hoặc nhập trực tiếp), sau đó bấm <strong className="text-[#0F294A] dark:text-[#D4AF37]">Chấm điểm ngay</strong>:
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
                      finalizeGrade(manualTranscriptInput);
                    }
                  }}
                  placeholder="Chạm để bật bàn phím & bấm Micro đọc tiếng Trung..."
                  className="min-h-[44px] flex-1 rounded-lg border border-[#D4AF37]/55 bg-[var(--bg-canvas)] px-3.5 font-hanzi text-base text-[var(--text-ink)] focus:border-[#D4AF37] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!manualTranscriptInput.trim()}
                  onClick={() => {
                    hasSavedAttemptRef.current = false;
                    setPronHistorySaved(false);
                    finalizeGrade(manualTranscriptInput);
                  }}
                  className="min-h-[44px] rounded-lg border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  Chấm điểm ngay
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Pronunciation Score & Per-Character Inspection */}
        {gradeReport && (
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
                    <span className="font-mono-tabular font-semibold text-[#9A3412] dark:text-[#FDBA74]">
                      {gradeReport.wrongCount} chữ sai/thiếu
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Máy nghe được:{' '}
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
                onClick={handleRetryPracticeRecording}
                className="inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Đọc lại để cải thiện điểm</span>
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
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#9A3412] dark:text-[#FDBA74]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#9A3412]" />
                <span>Đọc sai / Thiếu chữ</span>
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
                      <span className="text-xs text-[var(--text-muted)]">vs máy nghe được:</span>
                      <span className="font-hanzi text-lg font-bold text-[#B45309] dark:text-[#FCD34D]">
                        {selectedToken.recognizedChar
                          ? `${selectedToken.recognizedChar} (${selectedToken.recognizedPinyin} · ${formatToneLabel(
                              selectedToken.recognizedTone
                            )})`
                          : 'Bỏ sót chữ này'}
                      </span>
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
    </main>
  );
}
