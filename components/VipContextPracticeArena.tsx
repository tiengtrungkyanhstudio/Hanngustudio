'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Mic,
  Plus,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type { PhoneticTargetItem } from '@/components/BeijingPhoneticModal';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { VipContextIcon } from '@/components/VipContextIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import type { UserLearningAnalyticsRecord } from '@/lib/hsk1Analytics';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  VIP_CONTEXT_MAP,
  buildCustomContextKey,
  type VipContextScenarioRecord,
  type VipScenarioExercise,
} from '@/lib/vipContexts';
import {
  RECORD_TAIL_BUFFER_MS,
  SHORT_OR_SILENT_AUDIO_WARNING,
  evaluateAudioCaptureQuality,
} from '@/lib/phoneticAnalysisTypes';

interface VipContextPracticeArenaProps {
  analytics: UserLearningAnalyticsRecord;
  isAdmin: boolean;
  onOpenWizard: () => void;
  onAnalyticsUpdated: (updated: UserLearningAnalyticsRecord) => void;
  onOpenPhoneticModal: (target: PhoneticTargetItem) => void;
}

type ArenaInnerTab = 'vocab' | 'exercises' | 'roleplay';

interface RoleplayTurnEntry {
  id: string;
  speaker: 'ai' | 'user';
  hanzi: string;
  pinyin: string;
  meaning?: string;
  pronunciationScore?: number;
  pronunciationTip?: string;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function normalizeChineseComparison(raw: string): string {
  return raw.replace(/[。？！，、；：“”"'’‘,.?!\s]/g, '').trim();
}

function deterministicShuffleTiles(tiles: string[], seedStr: string): string[] {
  const arr = [...tiles];
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    hash ^= i + 1;
    hash = Math.imul(hash, 16777619);
    const j = Math.abs(hash) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickSupportedRecorderMime(): string | undefined {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return undefined;
}

function blobToBase64Data(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',').pop() ?? '' : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ghi âm.'));
    reader.readAsDataURL(blob);
  });
}

export function VipContextPracticeArena({
  analytics,
  isAdmin,
  onOpenWizard,
  onAnalyticsUpdated,
  onOpenPhoneticModal,
}: VipContextPracticeArenaProps) {
  const {
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    activeTag,
    speak,
    stop: stopTTS,
  } = useBeijingTTS();

  const contextTabs = useMemo(() => {
    const list: Array<{
      key: string;
      label: string;
      iconName: (typeof VIP_CONTEXT_MAP)['daily']['iconName'] | 'custom';
      isCustom: boolean;
      customGoal?: string;
    }> = [];

    for (const k of analytics.selected_contexts) {
      const meta = VIP_CONTEXT_MAP[k];
      if (meta) {
        list.push({
          key: meta.key,
          label: meta.shortTitle,
          iconName: meta.iconName,
          isCustom: false,
        });
      }
    }

    const customGoal = analytics.custom_context_goal.trim();
    if (customGoal) {
      const customKey = buildCustomContextKey(customGoal);
      if (customKey) {
        list.push({
          key: customKey,
          label: customGoal,
          iconName: 'custom',
          isCustom: true,
          customGoal,
        });
      }
    }
    return list;
  }, [analytics.custom_context_goal, analytics.selected_contexts]);

  const [activeContextKey, setActiveContextKey] = useState<string>('');
  const [innerTab, setInnerTab] = useState<ArenaInnerTab>('vocab');
  const [pinyinOnlyMode, setPinyinOnlyMode] = useState(false);

  // Scenario cache in component memory per contextKey
  const [scenarioMap, setScenarioMap] = useState<Record<string, VipContextScenarioRecord>>({});
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [scenarioError, setScenarioError] = useState<string | null>(null);

  // Exercises state
  const [choiceAnswers, setChoiceAnswers] = useState<Record<string, string>>({});
  const [tileSelections, setTileSelections] = useState<Record<string, number[]>>({});
  const [exSubmitted, setExSubmitted] = useState(false);
  const [exSeed, setExSeed] = useState(1);
  const [savingProgress, setSavingProgress] = useState(false);

  // AI Roleplay state
  const [roleplayHistory, setRoleplayHistory] = useState<RoleplayTurnEntry[]>([]);
  const [roleplayTurn, setRoleplayTurn] = useState(1);
  const [roleplayCompleted, setRoleplayCompleted] = useState(false);
  const [showSuggestedReply, setShowSuggestedReply] = useState(true);
  const [suggestedReply, setSuggestedReply] = useState<{
    hanzi: string;
    pinyin: string;
    meaning: string;
  } | null>(null);
  const [roleplaySubmitting, setRoleplaySubmitting] = useState(false);
  const [roleplayError, setRoleplayError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTailFinalizing, setIsTailFinalizing] = useState(false);
  const [textReplyInput, setTextReplyInput] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const tailTimerRef = useRef<number | null>(null);
  const recordStartMsRef = useRef<number>(0);
  const activeDurationMsRef = useRef<number>(0);
  const analyserCtxRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const hasAnalyserRef = useRef<boolean>(false);
  const maxPeakRef = useRef<number>(0);
  const sumRmsRef = useRef<number>(0);
  const framesRef = useRef<number>(0);
  const voicedRef = useRef<number>(0);

  const cleanupRoleplayAudioMonitors = useCallback(() => {
    if (tailTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(tailTimerRef.current);
      tailTimerRef.current = null;
    }
    if (analyserRafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (analyserCtxRef.current && analyserCtxRef.current.state !== 'closed') {
      void analyserCtxRef.current.close().catch(() => {});
    }
    analyserCtxRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupRoleplayAudioMonitors();
      if (mediaStreamRef.current) {
        for (const track of mediaStreamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, [cleanupRoleplayAudioMonitors]);

  // Ensure activeContextKey stays synced with user's configured contextTabs
  useEffect(() => {
    if (contextTabs.length === 0) {
      setActiveContextKey('');
      return;
    }
    const exists = contextTabs.some((t) => t.key === activeContextKey);
    if (!exists) {
      setActiveContextKey(contextTabs[0].key);
    }
  }, [activeContextKey, contextTabs]);

  const activeTabMeta = useMemo(
    () => contextTabs.find((t) => t.key === activeContextKey) ?? null,
    [activeContextKey, contextTabs]
  );

  const activeScenario = activeContextKey ? scenarioMap[activeContextKey] ?? null : null;

  const initRoleplayFromScenario = useCallback((scenario: VipContextScenarioRecord) => {
    const script = scenario.roleplay_script;
    setRoleplayHistory([
      {
        id: 'ai-turn-0',
        speaker: 'ai',
        hanzi: script.starterHanzi,
        pinyin: script.starterPinyin,
        meaning: script.starterMeaning,
      },
    ]);
    setSuggestedReply({
      hanzi: script.suggestedReplyHanzi,
      pinyin: script.suggestedReplyPinyin,
      meaning: script.suggestedReplyMeaning,
    });
    setRoleplayTurn(1);
    setRoleplayCompleted(false);
    setRoleplayError(null);
    setTextReplyInput('');
  }, []);

  const fetchScenarioForTab = useCallback(
    async (
      tab: NonNullable<typeof activeTabMeta>,
      options?: { forceRefresh?: boolean }
    ) => {
      if (!options?.forceRefresh && scenarioMap[tab.key]) {
        return;
      }

      const supabase = getBrowserSupabaseClient();
      if (!supabase) return;

      setScenarioLoading(true);
      setScenarioError(null);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (!token) {
          setScenarioError('Vui lòng đăng nhập lại để tải nội dung thực chiến.');
          return;
        }

        const params = new URLSearchParams({
          contextKey: tab.key,
          foundationLevel: analytics.foundation_level,
        });
        if (tab.customGoal) {
          params.set('customGoal', tab.customGoal);
        }
        if (options?.forceRefresh && isAdmin) {
          params.set('refresh', '1');
        }

        const res = await fetch(`/api/vip/context-scenarios?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        const payload = (await res.json()) as {
          ok?: boolean;
          scenario?: VipContextScenarioRecord;
          error?: string;
        };

        if (!res.ok || !payload.ok || !payload.scenario) {
          setScenarioError(
            payload.error || 'Không thể tải bài thực chiến cho ngữ cảnh này lúc này.'
          );
          return;
        }

        setScenarioMap((prev) => ({
          ...prev,
          [tab.key]: payload.scenario!,
        }));
      } catch {
        setScenarioError('Kết nối gián đoạn khi tải nội dung thực chiến AI.');
      } finally {
        setScenarioLoading(false);
      }
    },
    [analytics.foundation_level, isAdmin, scenarioMap]
  );

  // Trigger scenario load when activeTabMeta changes
  useEffect(() => {
    if (!activeTabMeta) return;
    setChoiceAnswers({});
    setTileSelections({});
    setExSubmitted(false);
    setExSeed((s) => s + 1);
    void fetchScenarioForTab(activeTabMeta);
  }, [activeTabMeta, fetchScenarioForTab]);

  // Initialize roleplay starter when activeScenario becomes available
  useEffect(() => {
    if (!activeScenario) return;
    initRoleplayFromScenario(activeScenario);
  }, [activeScenario, initRoleplayFromScenario]);

  // Cleanup microphone stream on unmount
  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        for (const track of mediaStreamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  const shuffledTilesMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    if (!activeScenario) return map;
    for (const ex of activeScenario.exercises) {
      if (ex.kind === 'sentence_order' && ex.wordTiles.length > 0) {
        map[ex.id] = deterministicShuffleTiles(ex.wordTiles, `${ex.id}-${exSeed}`);
      }
    }
    return map;
  }, [activeScenario, exSeed]);

  const getUserExerciseAnswer = useCallback(
    (ex: VipScenarioExercise): string => {
      if (ex.kind === 'sentence_order') {
        const picked = tileSelections[ex.id] ?? [];
        const bank = shuffledTilesMap[ex.id] ?? ex.wordTiles;
        return picked.map((idx) => bank[idx] ?? '').join('');
      }
      return choiceAnswers[ex.id] ?? '';
    },
    [choiceAnswers, shuffledTilesMap, tileSelections]
  );

  const isExerciseCorrect = useCallback(
    (ex: VipScenarioExercise): boolean => {
      const userAns = getUserExerciseAnswer(ex);
      if (!userAns) return false;
      if (ex.kind === 'sentence_order') {
        return (
          normalizeChineseComparison(userAns) ===
          normalizeChineseComparison(ex.correctAnswer)
        );
      }
      return userAns === ex.correctAnswer;
    },
    [getUserExerciseAnswer]
  );

  const exerciseSummary = useMemo(() => {
    if (!activeScenario) {
      return { answered: 0, correct: 0, total: 0, percent: 0 };
    }
    let answered = 0;
    let correct = 0;
    for (const ex of activeScenario.exercises) {
      if (getUserExerciseAnswer(ex).trim()) answered += 1;
      if (isExerciseCorrect(ex)) correct += 1;
    }
    const total = activeScenario.exercises.length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { answered, correct, total, percent };
  }, [activeScenario, getUserExerciseAnswer, isExerciseCorrect]);

  const handleSubmitContextExercises = async () => {
    if (!activeScenario || !activeTabMeta) return;
    stopTTS();
    setExSubmitted(true);

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSavingProgress(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) return;

      const res = await fetch('/api/hsk1/analytics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          contextProgressUpdate: {
            contextKey: activeTabMeta.key,
            completed: exerciseSummary.correct,
            total: exerciseSummary.total,
            score: exerciseSummary.percent,
          },
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        analytics?: UserLearningAnalyticsRecord;
      };
      if (res.ok && payload.ok && payload.analytics) {
        onAnalyticsUpdated(payload.analytics);
      }
    } catch {
      // Ignore transient analytics error
    } finally {
      setSavingProgress(false);
    }
  };

  const submitRoleplayTurn = useCallback(
    async (input: { audioBase64?: string; mimeType?: string; spokenText?: string }) => {
      if (!activeScenario || !activeTabMeta || roleplayCompleted) return;
      const supabase = getBrowserSupabaseClient();
      if (!supabase) return;

      setRoleplaySubmitting(true);
      setRoleplayError(null);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (!token) {
          setRoleplayError('Vui lòng đăng nhập lại để tiếp tục đối đáp AI.');
          return;
        }

        const lastAi = [...roleplayHistory].reverse().find((h) => h.speaker === 'ai');

        const res = await fetch('/api/vip/roleplay', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            contextKey: activeTabMeta.key,
            contextTitle: activeScenario.title,
            persona: activeScenario.roleplay_script.aiRoleTitle,
            setting: activeScenario.roleplay_script.setting,
            turnNumber: roleplayTurn,
            lastAiPrompt: lastAi?.hanzi ?? activeScenario.roleplay_script.starterHanzi,
            history: roleplayHistory.map((h) => ({
              speaker: h.speaker,
              hanzi: h.hanzi,
              pinyin: h.pinyin,
            })),
            audioBase64: input.audioBase64,
            mimeType: input.mimeType,
            spokenText: input.spokenText,
          }),
        });

        const payload = (await res.json()) as {
          ok?: boolean;
          error?: string;
          result?: {
            spokenText: string;
            spokenPinyin: string;
            pronunciationScore: number;
            pronunciationTip: string;
            replyHanzi: string;
            replyPinyin: string;
            replyMeaning: string;
            nextSuggestedReplyHanzi: string;
            nextSuggestedReplyPinyin: string;
            nextSuggestedReplyMeaning: string;
            isCompleted: boolean;
          };
        };

        if (!res.ok || !payload.ok || !payload.result) {
          setRoleplayError(payload.error || 'Chưa nhận được phản hồi từ Gia sư Nhập vai AI.');
          return;
        }

        const r = payload.result;
        if (!r.spokenText) {
          setRoleplayError(
            r.pronunciationTip ||
              'Chưa nghe rõ tiếng Trung trong đoạn ghi âm. Bạn hãy nói to và rõ hơn một chút nhé.'
          );
          return;
        }

        const turnId = `turn-${Date.now()}`;
        const userEntry: RoleplayTurnEntry = {
          id: `user-${turnId}`,
          speaker: 'user',
          hanzi: r.spokenText,
          pinyin: r.spokenPinyin,
          pronunciationScore: r.pronunciationScore,
          pronunciationTip: r.pronunciationTip,
        };
        const aiEntry: RoleplayTurnEntry = {
          id: `ai-${turnId}`,
          speaker: 'ai',
          hanzi: r.replyHanzi,
          pinyin: r.replyPinyin,
          meaning: r.replyMeaning,
        };

        setRoleplayHistory((prev) => [...prev, userEntry, aiEntry]);
        setSuggestedReply({
          hanzi: r.nextSuggestedReplyHanzi,
          pinyin: r.nextSuggestedReplyPinyin,
          meaning: r.nextSuggestedReplyMeaning,
        });
        setTextReplyInput('');

        if (r.isCompleted || roleplayTurn >= 4) {
          setRoleplayCompleted(true);
        } else {
          setRoleplayTurn((t) => t + 1);
        }

        // Play AI persona Mandarin reply automatically
        void speak(r.replyHanzi, {
          tag: `rp-${aiEntry.id}-1x`,
          rate: 1.0,
        });
      } catch {
        setRoleplayError('Kết nối gián đoạn khi gửi lượt đối đáp. Vui lòng thử lại.');
      } finally {
        setRoleplaySubmitting(false);
      }
    },
    [
      activeScenario,
      activeTabMeta,
      roleplayCompleted,
      roleplayHistory,
      roleplayTurn,
      speak,
    ]
  );

  const handleToggleRecording = async () => {
    if (isTailFinalizing || roleplaySubmitting) return;

    if (isRecording) {
      activeDurationMsRef.current = Math.max(0, Date.now() - recordStartMsRef.current);
      setIsRecording(false);
      setIsTailFinalizing(true);

      const stopNow = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            setIsTailFinalizing(false);
          }
        } else {
          setIsTailFinalizing(false);
        }
      };

      if (typeof window !== 'undefined') {
        tailTimerRef.current = window.setTimeout(() => {
          tailTimerRef.current = null;
          stopNow();
        }, RECORD_TAIL_BUFFER_MS);
      } else {
        stopNow();
      }
      return;
    }

    stopTTS();
    setRoleplayError(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setRoleplayError(
        'Trình duyệt hiện chưa hỗ trợ thu âm trực tiếp. Bạn có thể gõ câu trả lời tiếng Trung ở khung bên dưới.'
      );
      return;
    }

    cleanupRoleplayAudioMonitors();
    hasAnalyserRef.current = false;
    maxPeakRef.current = 0;
    sumRmsRef.current = 0;
    framesRef.current = 0;
    voicedRef.current = 0;
    activeDurationMsRef.current = 0;

    let preAudioCtx: AudioContext | null = null;
    if (typeof window !== 'undefined') {
      const AudioCtxClass =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        try {
          preAudioCtx = new AudioCtxClass();
        } catch {
          preAudioCtx = null;
        }
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      if (preAudioCtx) {
        if (preAudioCtx.state === 'suspended') {
          await preAudioCtx.resume().catch(() => {});
        }
        const source = preAudioCtx.createMediaStreamSource(stream);
        const analyser = preAudioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.7;
        source.connect(analyser);
        analyserCtxRef.current = preAudioCtx;
        hasAnalyserRef.current = true;

        const dataArray = new Uint8Array(analyser.fftSize);
        let lastFrameMs = 0;
        const pump = (now: number) => {
          if (!analyserCtxRef.current || analyserCtxRef.current.state === 'closed') return;
          if (now - lastFrameMs >= 50) {
            lastFrameMs = now;
            analyser.getByteTimeDomainData(dataArray);
            let sumSq = 0;
            let peakFrame = 0;
            for (let i = 0; i < dataArray.length; i += 1) {
              const norm = (dataArray[i] - 128) / 128;
              const abs = Math.abs(norm);
              if (abs > peakFrame) peakFrame = abs;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / dataArray.length);
            if (peakFrame > maxPeakRef.current) maxPeakRef.current = peakFrame;
            sumRmsRef.current += rms;
            framesRef.current += 1;
            if (rms > 0.015 || peakFrame > 0.03) voicedRef.current += 1;
          }
          analyserRafRef.current = window.requestAnimationFrame(pump);
        };
        if (typeof window !== 'undefined') {
          analyserRafRef.current = window.requestAnimationFrame(pump);
        }
      }

      const mimeType = pickSupportedRecorderMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        cleanupRoleplayAudioMonitors();
        for (const track of stream.getTracks()) {
          track.stop();
        }
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setIsTailFinalizing(false);

        const finalMime = recorder.mimeType || mimeType || 'audio/mp4';
        const blob = new Blob(audioChunksRef.current, { type: finalMime });
        const avgRms = framesRef.current > 0 ? sumRmsRef.current / framesRef.current : 0;
        const durationMs =
          activeDurationMsRef.current > 0
            ? activeDurationMsRef.current
            : Date.now() - recordStartMsRef.current;

        const quality = evaluateAudioCaptureQuality({
          activeDurationMs: durationMs,
          maxPeak: maxPeakRef.current,
          avgRms,
          voicedFrames: voicedRef.current,
          hasAnalyser: hasAnalyserRef.current,
          blobSizeBytes: blob.size,
        });

        if (!quality.ok) {
          setRoleplayError(quality.reason || SHORT_OR_SILENT_AUDIO_WARNING);
          return;
        }

        void (async () => {
          try {
            const base64 = await blobToBase64Data(blob);
            await submitRoleplayTurn({ audioBase64: base64, mimeType: finalMime });
          } catch {
            setRoleplayError('Không thể xử lý tệp ghi âm vừa thu.');
          }
        })();
      };

      mediaRecorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      recorder.start(200);
      setIsRecording(true);
    } catch {
      cleanupRoleplayAudioMonitors();
      if (preAudioCtx && preAudioCtx.state !== 'closed') {
        void preAudioCtx.close().catch(() => {});
      }
      setIsRecording(false);
      setIsTailFinalizing(false);
      setRoleplayError(
        'Không thể truy cập Micro. Hãy cấp quyền Micro trên trình duyệt hoặc nhập câu tiếng Trung ở ô bên dưới.'
      );
    }
  };

  // Empty onboarding state when VIP user hasn't picked Step 2 contexts yet
  if (contextTabs.length === 0) {
    return (
      <section
        aria-label="Luyện tập thực chiến theo ngữ cảnh cá nhân"
        className="rounded-2xl border-2 border-[#D4AF37]/80 bg-[#FAF8F5] p-5 shadow-xs dark:bg-[#171A21] sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              <Compass className="h-4 w-4" />
              <span>Bước 2 · Thực Chiến Theo Nhu Cầu &amp; Ngành Nghề</span>
            </p>
            <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
              Luyện Tập Thực Chiến Theo Ngữ Cảnh Cá Nhân
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              Chọn 1 hoặc nhiều ngành nghề thực tế của bạn (Văn phòng, Công xưởng, Bảo trì máy móc,
              Đầu bếp, Nhà hàng, Xuất khẩu lao động, Thương lượng nhập hàng...) để AI mở phòng từ vựng,
              tình huống xử lý công việc và nhập vai đối đáp chuẩn Bắc Kinh.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer sm:text-sm"
          >
            <Sparkles className="h-4 w-4 text-[#D4AF37]" />
            <span>Chọn ngữ cảnh thực chiến ngay</span>
          </button>
        </div>
      </section>
    );
  }

  const activeProgress = activeTabMeta
    ? analytics.context_progress[activeTabMeta.key]
    : undefined;

  return (
    <section
      id="luyen-tap-thuc-chien-ngu-canh"
      aria-label="Luyện tập thực chiến theo ngữ cảnh cá nhân"
      className="space-y-5 rounded-2xl border-2 border-[#D4AF37]/75 bg-[var(--bg-surface)] p-5 shadow-xs sm:p-6"
    >
      {/* Header & Context Tabs */}
      <div className="space-y-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              <Compass className="h-3.5 w-3.5" />
              <span>Bước 2 · Thực chiến theo nhu cầu riêng của bạn</span>
            </p>
            <h2 className="font-display mt-0.5 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
              Luyện Tập Thực Chiến Theo Ngữ Cảnh Cá Nhân
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && activeTabMeta && (
              <button
                type="button"
                disabled={scenarioLoading}
                onClick={() => void fetchScenarioForTab(activeTabMeta, { forceRefresh: true })}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Tạo mới bài AI</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenWizard}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#FAF8F5] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:bg-[#171A21] dark:text-[#FAF8F5] whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#D4AF37]" />
              <span>Đổi / Thêm ngữ cảnh thực tế</span>
            </button>
          </div>
        </div>

        {/* Selected Context Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          {contextTabs.map((tab) => {
            const isSelected = tab.key === activeContextKey;
            const prog = analytics.context_progress[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveContextKey(tab.key)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white shadow-2xs'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                <VipContextIcon
                  name={tab.iconName}
                  className={`h-4 w-4 shrink-0 ${
                    isSelected ? 'text-[#D4AF37]' : 'text-[#B45309] dark:text-[#D4AF37]'
                  }`}
                />
                <span>{tab.label}</span>
                {prog && prog.bestScore > 0 && (
                  <span
                    className={`font-mono-tabular rounded-md px-1.5 py-0.5 text-[10px] ${
                      isSelected
                        ? 'bg-[#D4AF37] text-[#0F294A]'
                        : 'bg-[#0F766E]/15 text-[#0F766E] dark:text-[#5EEAD4]'
                    }`}
                  >
                    {prog.bestScore}%
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading or Error */}
      {scenarioLoading && !activeScenario ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#D4AF37]/45 bg-[#FAF8F5] py-14 text-center dark:bg-[#171A21]">
          <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
          <div className="space-y-1 px-4">
            <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Gia sư AI đang biên soạn bài thực chiến &ldquo;{activeTabMeta?.label}&rdquo;...
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Đang chuẩn bị 12 từ vựng/câu cửa miệng chuyên ngành, 6 tình huống xử lý công việc &amp;
              kịch bản nhập vai đối đáp chuẩn Bắc Kinh (lưu cache dùng lại siêu nhanh).
            </p>
          </div>
        </div>
      ) : scenarioError && !activeScenario ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[#B45309]/55 bg-[#FFFBEB] p-4 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D] sm:flex-row sm:items-center">
          <p className="font-semibold">{scenarioError}</p>
          {activeTabMeta && (
            <button
              type="button"
              onClick={() => void fetchScenarioForTab(activeTabMeta, { forceRefresh: true })}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Thử tải lại</span>
            </button>
          )}
        </div>
      ) : activeScenario ? (
        <div className="space-y-5">
          {/* Progress Mini Strip + 3 Inner Practice Mode Tabs */}
          <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-hairline)] bg-[#FAF8F5] p-3.5 dark:bg-[#171A21] lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="3 chế độ luyện tập ngữ cảnh thực chiến"
              className="flex flex-wrap gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={innerTab === 'vocab'}
                onClick={() => setInnerTab('vocab')}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  innerTab === 'vocab'
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>1. Từ vựng &amp; Câu cửa miệng ({activeScenario.vocab_items.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={innerTab === 'exercises'}
                onClick={() => setInnerTab('exercises')}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  innerTab === 'exercises'
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                <Puzzle className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>2. Xử lý tình huống &amp; Ghép câu ({activeScenario.exercises.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={innerTab === 'roleplay'}
                onClick={() => setInnerTab('roleplay')}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  innerTab === 'roleplay'
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>3. Nhập vai đối đáp AI</span>
              </button>
            </div>

            {activeProgress && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-mono-tabular font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  Điểm cao nhất: {activeProgress.bestScore}%
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {activeProgress.roleplayTurns} lượt đối đáp AI
                </span>
              </div>
            )}
          </div>

          {/* =============================================================== */}
          {/* TAB 1: VOCABULARY & PRACTICAL WORKPLACE PHRASES                 */}
          {/* =============================================================== */}
          {innerTab === 'vocab' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] px-4 py-3 dark:bg-[#171A21]">
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  Bấm loa để nghe chuẩn Bắc Kinh (<strong>1.0x</strong> &amp; <strong>0.75x chậm</strong>)
                  hoặc bấm <strong>Chấm phát âm AI</strong> để thu âm từng câu.
                </p>

                <button
                  type="button"
                  aria-pressed={pinyinOnlyMode}
                  onClick={() => setPinyinOnlyMode((prev) => !prev)}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    pinyinOnlyMode
                      ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                      : 'border-[#D4AF37]/70 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                  }`}
                >
                  {pinyinOnlyMode ? (
                    <Eye className="h-4 w-4 text-[#D4AF37]" />
                  ) : (
                    <EyeOff className="h-4 w-4 text-[#D4AF37]" />
                  )}
                  <span>Chế độ chỉ hiện Pinyin (Dành cho người cần nói nhanh)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {activeScenario.vocab_items.map((item, idx) => {
                  const tag1x = `ctx-v-${item.id}-1x`;
                  const tag075 = `ctx-v-${item.id}-075`;
                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 transition-colors hover:border-[#D4AF37]"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono-tabular font-bold text-[#B45309] dark:text-[#D4AF37]">
                            #{idx + 1} · {item.categoryTag}
                          </span>
                        </div>

                        {/* Large clear Pinyin prioritized for fast spoken recall */}
                        <p
                          className={`font-semibold tracking-wide text-[#B45309] dark:text-[#D4AF37] ${
                            pinyinOnlyMode ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
                          }`}
                        >
                          {item.pinyin}
                        </p>

                        {!pinyinOnlyMode && (
                          <p className="font-hanzi text-xl font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5]">
                            {item.hanzi}
                          </p>
                        )}

                        <p className="text-sm font-semibold text-[var(--text-ink)]">
                          {item.meaning}
                        </p>

                        {item.usageNote && (
                          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                            Mẹo dùng: {item.usageNote}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
                        <button
                          type="button"
                          onClick={() => speak(item.hanzi, { tag: tag1x, rate: 1.0 })}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && activeTag === tag1x}
                            loading={ttsLoading && activeTag === tag1x}
                            className="h-3.5 w-3.5 text-[#D4AF37]"
                          />
                          <span>Nghe 1.0x</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => speak(item.hanzi, { tag: tag075, rate: 0.75 })}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && activeTag === tag075}
                            loading={ttsLoading && activeTag === tag075}
                            className="h-3.5 w-3.5 text-[#D4AF37]"
                          />
                          <span>0.75x chậm</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onOpenPhoneticModal({
                              hanzi: item.hanzi,
                              pinyin: item.pinyin,
                              meaning: item.meaning,
                            })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0F766E]/55 bg-[#F0FDFA] px-3 py-1 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4] cursor-pointer"
                        >
                          <Mic className="h-3.5 w-3.5" />
                          <span>Chấm phát âm AI</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2: SITUATIONAL EXERCISES & SENTENCE ORDER                   */}
          {/* =============================================================== */}
          {innerTab === 'exercises' && (
            <div className="space-y-4">
              {exSubmitted && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/75 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl font-mono-tabular text-white ${
                        exerciseSummary.percent >= 65 ? 'bg-[#0F766E]' : 'bg-[#B45309]'
                      }`}
                    >
                      <span className="text-base font-bold">
                        {exerciseSummary.correct}/{exerciseSummary.total}
                      </span>
                      <span className="text-[10px]">{exerciseSummary.percent}%</span>
                    </div>
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        <Award className="h-4 w-4 text-[#D4AF37]" />
                        <span>
                          Kết quả xử lý tình huống: {exerciseSummary.correct}/
                          {exerciseSummary.total} câu ({exerciseSummary.percent}%)
                        </span>
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {savingProgress
                          ? 'Đang lưu tiến độ vào hồ sơ cá nhân...'
                          : 'Đã cập nhật điểm thực chiến của bạn vào bảng Lộ trình VIP.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setChoiceAnswers({});
                      setTileSelections({});
                      setExSubmitted(false);
                      setExSeed((s) => s + 1);
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Làm lại 6 tình huống</span>
                  </button>
                </div>
              )}

              <div className="space-y-4">
                {activeScenario.exercises.map((ex, idx) => {
                  const userAns = getUserExerciseAnswer(ex);
                  const right = exSubmitted && isExerciseCorrect(ex);
                  const tileBank = shuffledTilesMap[ex.id] ?? ex.wordTiles;
                  const pickedIndices = tileSelections[ex.id] ?? [];

                  return (
                    <article
                      key={ex.id}
                      className="space-y-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#B45309] dark:text-[#D4AF37]">
                          Tình huống {idx + 1}/{activeScenario.exercises.length} ·{' '}
                          {ex.kind === 'sentence_order'
                            ? 'Ghép câu báo cáo / giao tiếp'
                            : 'Nghe & Phản xạ xử lý'}
                        </span>
                        {exSubmitted && (
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              right
                                ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                                : 'text-[#B45309] dark:text-[#FCD34D]'
                            }`}
                          >
                            {right ? (
                              <>
                                <CheckCircle2 className="h-4 w-4" />
                                <span>Chính xác</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="h-4 w-4" />
                                <span>Cần xem lại</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-bold leading-relaxed text-[#0F294A] dark:text-[#FAF8F5] sm:text-base">
                        {ex.prompt}
                      </p>

                      {ex.audioText && (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-3">
                          <Volume2 className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                          <span className="text-xs font-semibold text-[var(--text-ink)]">
                            Nghe đối tác / quản lý nói:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speak(ex.audioText, { tag: `ctx-ex-${ex.id}-1x`, rate: 1.0 })
                            }
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === `ctx-ex-${ex.id}-1x`}
                              loading={ttsLoading && activeTag === `ctx-ex-${ex.id}-1x`}
                              className="h-3.5 w-3.5 text-[#D4AF37]"
                            />
                            <span>Nghe 1.0x</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              speak(ex.audioText, { tag: `ctx-ex-${ex.id}-075`, rate: 0.75 })
                            }
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-3 py-1 text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === `ctx-ex-${ex.id}-075`}
                              loading={ttsLoading && activeTag === `ctx-ex-${ex.id}-075`}
                              className="h-3.5 w-3.5 text-[#D4AF37]"
                            />
                            <span>0.75x chậm</span>
                          </button>

                          {exSubmitted && (
                            <p className="w-full pt-1 text-xs text-[var(--text-muted)]">
                              <span className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                                {ex.audioText}
                              </span>{' '}
                              {ex.audioPinyin ? `(${ex.audioPinyin})` : ''}
                            </p>
                          )}
                        </div>
                      )}

                      {ex.kind === 'sentence_order' ? (
                        <div className="space-y-3">
                          <div
                            className={`min-h-[60px] rounded-xl border p-3 ${
                              exSubmitted
                                ? right
                                  ? 'border-[#0F766E] bg-[#F0FDFA] dark:bg-[#0F766E]/15'
                                  : 'border-[#B45309] bg-[#FFFBEB] dark:bg-[#2A2212]'
                                : 'border-dashed border-[#D4AF37]/70 bg-[var(--bg-surface)]'
                            }`}
                          >
                            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-[var(--text-muted)]">
                                Câu bạn đang ghép:
                              </span>
                              {!exSubmitted && pickedIndices.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTileSelections((prev) => ({
                                      ...prev,
                                      [ex.id]: [],
                                    }))
                                  }
                                  className="font-bold text-[#B45309] hover:underline dark:text-[#D4AF37] cursor-pointer"
                                >
                                  Xóa ghép lại
                                </button>
                              )}
                            </div>

                            {pickedIndices.length === 0 ? (
                              <p className="text-xs italic text-[var(--text-muted)]">
                                Chạm vào các mảnh từ bên dưới theo đúng trật tự câu...
                              </p>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                {pickedIndices.map((tileIdx, posIdx) => (
                                  <button
                                    key={`${ex.id}-p-${posIdx}-${tileIdx}`}
                                    type="button"
                                    disabled={exSubmitted}
                                    onClick={() =>
                                      setTileSelections((prev) => ({
                                        ...prev,
                                        [ex.id]: (prev[ex.id] ?? []).filter(
                                          (_, i) => i !== posIdx
                                        ),
                                      }))
                                    }
                                    className="font-hanzi inline-flex min-h-[42px] items-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-base font-bold text-white cursor-pointer disabled:cursor-default"
                                  >
                                    {tileBank[tileIdx]}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {tileBank.map((tile, tileIdx) => {
                              const used = pickedIndices.includes(tileIdx);
                              return (
                                <button
                                  key={`${ex.id}-b-${tileIdx}`}
                                  type="button"
                                  disabled={exSubmitted || used}
                                  onClick={() =>
                                    setTileSelections((prev) => ({
                                      ...prev,
                                      [ex.id]: [...(prev[ex.id] ?? []), tileIdx],
                                    }))
                                  }
                                  className={`font-hanzi inline-flex min-h-[42px] items-center rounded-xl border px-3.5 py-1.5 text-base font-bold transition-colors ${
                                    used
                                      ? 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]/40 cursor-default'
                                      : 'border-[#D4AF37]/60 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer'
                                  }`}
                                >
                                  {tile}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {ex.options.map((opt, optIdx) => {
                            const selected = userAns === opt;
                            const isRightOpt = opt === ex.correctAnswer;

                            let cls =
                              'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]';
                            if (!exSubmitted && selected) {
                              cls = 'border-[#D4AF37] bg-[#0F294A] text-white';
                            } else if (exSubmitted && isRightOpt) {
                              cls =
                                'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
                            } else if (exSubmitted && selected && !isRightOpt) {
                              cls =
                                'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                            }

                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={exSubmitted}
                                onClick={() =>
                                  setChoiceAnswers((prev) => ({ ...prev, [ex.id]: opt }))
                                }
                                className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default sm:text-sm ${cls}`}
                              >
                                <span className="font-mono-tabular inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/25 text-[11px] font-bold">
                                  {OPTION_LETTERS[optIdx] ?? optIdx + 1}
                                </span>
                                <span className="font-hanzi leading-snug">{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {exSubmitted && (
                        <div className="space-y-1.5 rounded-xl border border-[#D4AF37]/40 bg-[var(--bg-surface)] p-3 text-xs leading-relaxed">
                          <p className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                            Đáp án chuẩn:{' '}
                            <span className="font-hanzi text-sm">{ex.correctAnswer}</span>{' '}
                            {ex.correctPinyin ? `· ${ex.correctPinyin}` : ''}
                          </p>
                          <p className="text-[var(--text-muted)]">{ex.explanation}</p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {!exSubmitted && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                  <span className="text-xs text-[var(--text-muted)]">
                    Đã hoàn thành{' '}
                    <strong className="font-mono-tabular text-[#0F294A] dark:text-[#FAF8F5]">
                      {exerciseSummary.answered}/{exerciseSummary.total}
                    </strong>{' '}
                    tình huống
                  </span>

                  <button
                    type="button"
                    disabled={exerciseSummary.answered === 0}
                    onClick={() => void handleSubmitContextExercises()}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer sm:text-sm"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" />
                    <span>Chấm điểm thực chiến ngay</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 3: AI ROLEPLAY DIALOGUE (3-4 TURNS WITH MIC GRADING)        */}
          {/* =============================================================== */}
          {innerTab === 'roleplay' && (
            <div className="space-y-4">
              {/* Roleplay Context Header */}
              <div className="flex flex-col gap-3 rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] p-4 text-[#FAF8F5] sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#D4AF37]">
                    Nhập vai AI · {activeScenario.roleplay_script.aiRoleTitle} ↔{' '}
                    {activeScenario.roleplay_script.userRoleTitle}
                  </p>
                  <p className="text-sm font-semibold leading-snug text-white">
                    {activeScenario.roleplay_script.setting}
                  </p>
                  <p className="text-xs text-[#FAF8F5]/80">
                    {activeScenario.roleplay_script.missionTip}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className="font-mono-tabular rounded-lg border border-[#D4AF37]/60 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#D4AF37]">
                    {roleplayCompleted
                      ? 'Hoàn thành 4/4 lượt'
                      : `Lượt ${Math.min(4, roleplayTurn)}/4`}
                  </span>
                  <button
                    type="button"
                    onClick={() => initRoleplayFromScenario(activeScenario)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Nhập vai lại</span>
                  </button>
                </div>
              </div>

              {/* Conversation Thread */}
              <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                {roleplayHistory.map((turn) => {
                  const isAi = turn.speaker === 'ai';
                  const tag1x = `rp-${turn.id}-1x`;
                  const tag075 = `rp-${turn.id}-075`;

                  return (
                    <div
                      key={turn.id}
                      className={`rounded-xl border p-3.5 sm:p-4 ${
                        isAi
                          ? 'border-[#D4AF37]/55 bg-[#FAF8F5] dark:bg-[#171A21]'
                          : 'border-[#0F766E]/45 bg-[#F0FDFA] dark:bg-[#0F766E]/15'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-bold ${
                            isAi
                              ? 'text-[#0F294A] dark:text-[#D4AF37]'
                              : 'text-[#0F766E] dark:text-[#5EEAD4]'
                          }`}
                        >
                          {isAi
                            ? activeScenario.roleplay_script.aiRoleTitle
                            : 'Bạn (Câu trả lời của bạn)'}
                        </span>

                        {!isAi && typeof turn.pronunciationScore === 'number' && (
                          <span
                            className={`font-mono-tabular rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              turn.pronunciationScore >= 75
                                ? 'bg-[#0F766E] text-white'
                                : 'bg-[#B45309] text-white'
                            }`}
                          >
                            Ngữ âm Bắc Kinh: {turn.pronunciationScore}/100
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 text-base font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        {turn.pinyin}
                      </p>
                      <p className="font-hanzi mt-0.5 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {turn.hanzi}
                      </p>
                      {turn.meaning && (
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          Nghĩa: {turn.meaning}
                        </p>
                      )}
                      {turn.pronunciationTip && (
                        <p className="mt-1.5 text-xs font-medium text-[#0F294A] dark:text-[#FAF8F5]">
                          Góp ý phát âm: {turn.pronunciationTip}
                        </p>
                      )}

                      {isAi && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => speak(turn.hanzi, { tag: tag1x, rate: 1.0 })}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === tag1x}
                              loading={ttsLoading && activeTag === tag1x}
                              className="h-3.5 w-3.5 text-[#D4AF37]"
                            />
                            <span>Nghe lại 1.0x</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => speak(turn.hanzi, { tag: tag075, rate: 0.75 })}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === tag075}
                              loading={ttsLoading && activeTag === tag075}
                              className="h-3.5 w-3.5 text-[#D4AF37]"
                            />
                            <span>0.75x chậm</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Suggested Reply Helper */}
              {!roleplayCompleted && suggestedReply && (
                <div className="rounded-xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-3.5 dark:bg-[#171A21]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                      Gợi ý cách đáp lại tự nhiên (bạn có thể nói theo hoặc nói ý khác):
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSuggestedReply((v) => !v)}
                      className="text-xs font-semibold text-[#0F294A] underline dark:text-[#D4AF37] cursor-pointer"
                    >
                      {showSuggestedReply ? 'Ẩn gợi ý để tự nói' : 'Xem gợi ý'}
                    </button>
                  </div>

                  {showSuggestedReply && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-surface)] p-3">
                      <div>
                        <p className="text-sm font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          {suggestedReply.pinyin}
                        </p>
                        <p className="font-hanzi text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {suggestedReply.hanzi}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {suggestedReply.meaning}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speak(suggestedReply.hanzi, { tag: 'rp-suggest-085', rate: 0.85 })
                        }
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[#0F294A] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                      >
                        <SpeakerWaveIcon
                          active={ttsPlaying && activeTag === 'rp-suggest-085'}
                          loading={ttsLoading && activeTag === 'rp-suggest-085'}
                          className="h-3.5 w-3.5 text-[#D4AF37]"
                        />
                        <span>Nghe gợi ý</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {roleplayError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#B45309]/55 bg-[#FFFBEB] p-3 text-xs font-medium text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
                >
                  {roleplayError}
                </div>
              )}

              {/* Voice + Text Reply Controls */}
              {roleplayCompleted ? (
                <div className="flex flex-col gap-3 rounded-xl border border-[#0F766E]/45 bg-[#F0FDFA] p-4 text-xs dark:bg-[#0F766E]/20 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                      Tuyệt vời! Bạn đã hoàn thành trọn vẹn cuộc đối đáp thực tế 4 lượt!
                    </p>
                    <p className="mt-0.5 text-[var(--text-muted)]">
                      Bạn có thể bấm &ldquo;Nhập vai lại&rdquo; để luyện phản xạ trôi chảy hơn hoặc
                      chọn ngành nghề khác ở trên.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => initRoleplayFromScenario(activeScenario)}
                    className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4 text-[#D4AF37]" />
                    <span>Luyện lại hội thoại này</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3 rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={roleplaySubmitting || isTailFinalizing}
                      onClick={() => void handleToggleRecording()}
                      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 sm:text-sm ${
                        isRecording || isTailFinalizing
                          ? 'border-[#B45309] bg-[#B45309] text-white'
                          : 'border-[#D4AF37] bg-[#0F294A] text-white hover:bg-[#0A1D36]'
                      }`}
                    >
                      {isTailFinalizing ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-white" />
                          <span>Đang thu trọn âm cuối...</span>
                        </>
                      ) : isRecording ? (
                        <>
                          <Square className="h-4 w-4 fill-current" />
                          <span>Đang thu âm... Bấm để gửi câu nói</span>
                        </>
                      ) : roleplaySubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                          <span>AI đang nghe &amp; chấm ngữ âm...</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-4 w-4 text-[#D4AF37]" />
                          <span>Bấm thu âm trả lời bằng tiếng Trung</span>
                        </>
                      )}
                    </button>

                    <span className="text-xs text-[var(--text-muted)]">
                      hoặc nhập chữ Hán/Pinyin nhanh bên dưới nếu đang ở nơi ồn:
                    </span>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleaned = textReplyInput.trim();
                      if (!cleaned || roleplaySubmitting || isRecording || isTailFinalizing) return;
                      void submitRoleplayTurn({ spokenText: cleaned });
                    }}
                    className="flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      value={textReplyInput}
                      onChange={(e) => setTextReplyInput(e.target.value)}
                      disabled={roleplaySubmitting || isRecording || isTailFinalizing}
                      placeholder="Nhập câu đáp tiếng Trung của bạn (VD: 好的，我马上处理)..."
                      className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-ink)] outline-none focus:border-[#D4AF37]"
                    />
                    <button
                      type="submit"
                      disabled={!textReplyInput.trim() || roleplaySubmitting || isRecording || isTailFinalizing}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Gửi lượt đáp</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
