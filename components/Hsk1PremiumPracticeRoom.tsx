'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Headphones,
  Layers,
  Loader2,
  Lock,
  Mic,
  NotebookPen,
  Puzzle,
  RotateCcw,
  Sparkles,
  Unlock,
  Volume2,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import {
  BeijingPhoneticModal,
  type PhoneticTargetItem,
} from '@/components/BeijingPhoneticModal';
import { DeviceLimitModal } from '@/components/DeviceLimitModal';
import { Hsk1AnalyticsRoadmapPanel } from '@/components/Hsk1AnalyticsRoadmapPanel';
import { Hsk1PreviewModal } from '@/components/Hsk1PreviewModal';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { QuickSignInModal } from '@/components/QuickSignInModal';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { VietQrCheckoutModal } from '@/components/VietQrCheckoutModal';
import { VipContextPracticeArena } from '@/components/VipContextPracticeArena';
import { VipRoadmapWizardModal } from '@/components/VipRoadmapWizardModal';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import {
  MAX_DEVICES,
  getOrCreateClientDeviceInfo,
  type DeviceSyncResponse,
  type UserDeviceRecord,
} from '@/lib/deviceTracking';
import {
  DEFAULT_HSK1_PRODUCT,
  HSK1_30_PRODUCT_SLUG,
  HSK1_EBOOK_ROUTE,
  calculateDiscountPercent,
  formatVndCurrency,
  normalizeDigitalProductRecord,
  type DigitalProductRecord,
} from '@/lib/digitalProducts';
import {
  HSK1_PREVIEW_QUESTIONS,
  HSK1_TOPICS,
  type Hsk1DrillQuestion,
  type Hsk1PracticeSet,
  type Hsk1TopicId,
} from '@/lib/hsk1PremiumData';
import {
  HSK1_QUESTION_LOOKUP,
  buildEmptySkillStats,
  type UserLearningAnalyticsRecord,
} from '@/lib/hsk1Analytics';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { warmUpMandarinVoices } from '@/lib/vocabAudio';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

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

function TopicIcon({ topicId }: { topicId: Hsk1TopicId }) {
  if (topicId === 'listening') return <Headphones className="h-4 w-4 shrink-0" />;
  if (topicId === 'grammar-builder') return <Puzzle className="h-4 w-4 shrink-0" />;
  if (topicId === 'mock-exams') return <Clock className="h-4 w-4 shrink-0" />;
  return <BookOpen className="h-4 w-4 shrink-0" />;
}

export function Hsk1PremiumPracticeRoom() {
  const { user, loading: authLoading } = useAuth();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));
  const {
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    activeTag,
    speak,
    stop: stopTTS,
  } = useBeijingTTS();

  const [product, setProduct] = useState<DigitalProductRecord>(DEFAULT_HSK1_PRODUCT);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isOwned, setIsOwned] = useState(false);

  // Modals when locked
  const [previewOpen, setPreviewOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const openCheckoutAfterLoginRef = useRef(false);

  // 5-device limit state
  const [currentDeviceId, setCurrentDeviceId] = useState('');
  const [linkedDevices, setLinkedDevices] = useState<UserDeviceRecord[]>([]);
  const [removalsUsed, setRemovalsUsed] = useState(0);
  const [deviceLimitReached, setDeviceLimitReached] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);

  // Active topic / set / practice state
  const [activeTopicId, setActiveTopicId] = useState<Hsk1TopicId>('vocab-pinyin');
  const [activeSetId, setActiveSetId] = useState<string>(HSK1_TOPICS[0].sets[0].id);
  const [attemptSeed, setAttemptSeed] = useState<number>(1);
  const [choiceAnswers, setChoiceAnswers] = useState<Record<string, string>>({});
  const [tileSelections, setTileSelections] = useState<Record<string, number[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [historySaved, setHistorySaved] = useState(false);

  // Personalized Roadmap, Wrong-Answer Notebook & AI Mock Exam Feedback
  const [analytics, setAnalytics] = useState<UserLearningAnalyticsRecord>({
    skill_stats: buildEmptySkillStats(),
    wrong_question_ids: [],
    last_ai_feedback: '',
    last_ai_feedback_at: null,
    foundation_level: 'zero',
    selected_contexts: [],
    custom_context_goal: '',
    context_progress: {},
    updated_at: null,
  });
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsMissingTable, setAnalyticsMissingTable] = useState(false);
  const [analyticsMissing2Step, setAnalyticsMissing2Step] = useState(false);
  const [roadmapWizardOpen, setRoadmapWizardOpen] = useState(false);
  const [isWrongReviewMode, setIsWrongReviewMode] = useState(false);
  const [wrongReviewQuestions, setWrongReviewQuestions] = useState<Hsk1DrillQuestion[]>([]);
  const [aiTutorFeedback, setAiTutorFeedback] = useState<string>('');
  const [aiTutorLoading, setAiTutorLoading] = useState(false);
  const [aiTutorError, setAiTutorError] = useState<string | null>(null);
  const [phoneticTarget, setPhoneticTarget] = useState<PhoneticTargetItem | null>(null);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, string>>({});
  const [previewSubmitted, setPreviewSubmitted] = useState(false);

  const timerRef = useRef<number | null>(null);
  const hasSavedAttemptRef = useRef(false);
  const hasSyncedAnalyticsRef = useRef(false);
  const hasRequestedAiFeedbackRef = useRef(false);

  useEffect(() => {
    warmUpMandarinVoices();
    return () => {
      stopTTS();
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, [stopTTS]);

  const loadProductInfo = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('digital_products')
        .select('*')
        .eq('slug', HSK1_30_PRODUCT_SLUG)
        .maybeSingle();

      if (!error && data) {
        const normalized = normalizeDigitalProductRecord(data as Record<string, unknown>);
        if (normalized) {
          setProduct(normalized);
        }
      }
    } catch {
      // Fallback gracefully to DEFAULT_HSK1_PRODUCT
    }
  }, []);

  const checkAccess = useCallback(async () => {
    if (authLoading) return;
    const devInfo = getOrCreateClientDeviceInfo();
    if (devInfo.deviceId) {
      setCurrentDeviceId(devInfo.deviceId);
    }

    if (!user) {
      setIsOwned(false);
      setLinkedDevices([]);
      setRemovalsUsed(0);
      setDeviceLimitReached(false);
      setCheckingAccess(false);
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setIsOwned(false);
      setCheckingAccess(false);
      return;
    }

    setCheckingAccess(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setIsOwned(false);
        return;
      }

      const [accessRes, deviceRes] = await Promise.all([
        fetch(
          `/api/payment/access?productSlug=${encodeURIComponent(HSK1_30_PRODUCT_SLUG)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        ),
        devInfo.deviceId
          ? fetch('/api/devices/sync', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                deviceId: devInfo.deviceId,
                deviceName: devInfo.deviceName,
              }),
            })
          : Promise.resolve(null),
      ]);

      if (accessRes.ok) {
        const payload = (await accessRes.json()) as { ok?: boolean; owned?: boolean };
        setIsOwned(Boolean((payload.ok && payload.owned) || isAdmin));
      } else {
        setIsOwned(isAdmin);
      }

      if (deviceRes && deviceRes.ok) {
        const devPayload = (await deviceRes.json()) as DeviceSyncResponse;
        if (devPayload.ok) {
          setLinkedDevices(devPayload.devices ?? []);
          setRemovalsUsed(devPayload.removalsUsedLast30Days ?? 0);
          setDeviceLimitReached(Boolean(devPayload.limitReached) && !isAdmin);
        }
      }
    } catch {
      setIsOwned(isAdmin);
    } finally {
      setCheckingAccess(false);
    }
  }, [authLoading, isAdmin, user]);

  useEffect(() => {
    void loadProductInfo();
  }, [loadProductInfo]);

  useEffect(() => {
    void checkAccess();
  }, [checkAccess]);

  const loadAnalytics = useCallback(async () => {
    if (!user || (!isOwned && !isAdmin)) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setAnalyticsLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) return;

      const res = await fetch('/api/hsk1/analytics', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        ok?: boolean;
        missingTable?: boolean;
        missing2StepColumns?: boolean;
        analytics?: UserLearningAnalyticsRecord;
      };
      if (payload.ok && payload.analytics) {
        setAnalytics(payload.analytics);
        setAnalyticsMissingTable(Boolean(payload.missingTable));
        setAnalyticsMissing2Step(Boolean(payload.missing2StepColumns));
      }
    } catch {
      // Ignore transient analytics fetch error
    } finally {
      setAnalyticsLoading(false);
    }
  }, [isAdmin, isOwned, user]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    if (user && openCheckoutAfterLoginRef.current) {
      openCheckoutAfterLoginRef.current = false;
      setSignInOpen(false);
      if (!isOwned) {
        setCheckoutOpen(true);
      }
    }
  }, [isOwned, user]);

  const activeTopic = useMemo(
    () => HSK1_TOPICS.find((t) => t.id === activeTopicId) ?? HSK1_TOPICS[0],
    [activeTopicId]
  );

  const activeSet: Hsk1PracticeSet = useMemo(() => {
    if (isWrongReviewMode && wrongReviewQuestions.length > 0) {
      return {
        id: 'wrong-review-notebook',
        title: `Sổ Tay Lỗi Sai (${wrongReviewQuestions.length} câu từng làm sai)`,
        subtitle:
          'Làm đúng lại câu hỏi bất kỳ để tự động gạch bỏ câu đó khỏi Sổ tay lỗi sai của bạn.',
        estimatedMinutes: Math.max(3, Math.ceil(wrongReviewQuestions.length * 1.2)),
        questions: wrongReviewQuestions,
      };
    }
    return activeTopic.sets.find((s) => s.id === activeSetId) ?? activeTopic.sets[0];
  }, [activeTopic, activeSetId, isWrongReviewMode, wrongReviewQuestions]);

  // Prepared tile banks per sentence_order question
  const shuffledTileMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const q of activeSet.questions) {
      if (q.kind === 'sentence_order' && Array.isArray(q.wordTiles)) {
        map[q.id] = deterministicShuffleTiles(q.wordTiles, `${q.id}-${attemptSeed}`);
      }
    }
    return map;
  }, [activeSet.questions, attemptSeed]);

  const resetSetState = useCallback(
    (nextSet: Hsk1PracticeSet) => {
      stopTTS();
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setChoiceAnswers({});
      setTileSelections({});
      setSubmitted(false);
      setHistorySaved(false);
      setAiTutorFeedback('');
      setAiTutorError(null);
      setAiTutorLoading(false);
      hasSavedAttemptRef.current = false;
      hasSyncedAnalyticsRef.current = false;
      hasRequestedAiFeedbackRef.current = false;
      setAttemptSeed((s) => s + 1);
      setRemainingSeconds(
        typeof nextSet.timeLimitSeconds === 'number' && nextSet.timeLimitSeconds > 0
          ? nextSet.timeLimitSeconds
          : null
      );
    },
    [stopTTS]
  );

  const handleSelectTopic = useCallback(
    (topicId: Hsk1TopicId) => {
      const targetTopic = HSK1_TOPICS.find((t) => t.id === topicId) ?? HSK1_TOPICS[0];
      const firstSet = targetTopic.sets[0];
      setIsWrongReviewMode(false);
      setActiveTopicId(targetTopic.id);
      setActiveSetId(firstSet.id);
      resetSetState(firstSet);
    },
    [resetSetState]
  );

  const handleSelectSet = useCallback(
    (setObj: Hsk1PracticeSet) => {
      setIsWrongReviewMode(false);
      setActiveSetId(setObj.id);
      resetSetState(setObj);
    },
    [resetSetState]
  );

  const handleStartWrongReview = useCallback(() => {
    const resolvedQuestions = analytics.wrong_question_ids
      .map((qId) => HSK1_QUESTION_LOOKUP[qId]?.question)
      .filter((q): q is Hsk1DrillQuestion => Boolean(q));

    if (resolvedQuestions.length === 0) return;

    setWrongReviewQuestions(resolvedQuestions);
    setIsWrongReviewMode(true);
    resetSetState({
      id: 'wrong-review-notebook',
      title: 'Sổ Tay Lỗi Sai',
      subtitle: '',
      estimatedMinutes: 5,
      questions: resolvedQuestions,
    });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 320, behavior: 'smooth' });
    }
  }, [analytics.wrong_question_ids, resetSetState]);

  const handleExitWrongReview = useCallback(() => {
    setIsWrongReviewMode(false);
    resetSetState(activeSet);
  }, [activeSet, resetSetState]);

  // Sync timer when set changes initially or when unlocked
  useEffect(() => {
    if (!isOwned) return;
    if (typeof activeSet.timeLimitSeconds === 'number' && activeSet.timeLimitSeconds > 0) {
      setRemainingSeconds(activeSet.timeLimitSeconds);
    } else {
      setRemainingSeconds(null);
    }
  }, [activeSet.id, activeSet.timeLimitSeconds, isOwned]);

  // Countdown interval for timed mock exams
  useEffect(() => {
    if (!isOwned || submitted || remainingSeconds === null) {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (remainingSeconds <= 0) {
      setSubmitted(true);
      return;
    }

    timerRef.current = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isOwned, remainingSeconds, submitted]);

  const getUserAnswerString = useCallback(
    (q: Hsk1DrillQuestion): string => {
      if (q.kind === 'sentence_order') {
        const pickedIndices = tileSelections[q.id] ?? [];
        const bank = shuffledTileMap[q.id] ?? q.wordTiles ?? [];
        return pickedIndices.map((idx) => bank[idx] ?? '').join('');
      }
      return choiceAnswers[q.id] ?? '';
    },
    [choiceAnswers, shuffledTileMap, tileSelections]
  );

  const isQuestionCorrect = useCallback(
    (q: Hsk1DrillQuestion): boolean => {
      const userAns = getUserAnswerString(q);
      if (!userAns) return false;
      if (q.kind === 'sentence_order') {
        return (
          normalizeChineseComparison(userAns) ===
          normalizeChineseComparison(q.correctAnswer)
        );
      }
      return userAns === q.correctAnswer;
    },
    [getUserAnswerString]
  );

  const summary = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const q of activeSet.questions) {
      const ans = getUserAnswerString(q);
      if (ans.trim().length > 0) {
        answered += 1;
      }
      if (isQuestionCorrect(q)) {
        correct += 1;
      }
    }
    const total = activeSet.questions.length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = percent >= 60;
    return { answered, correct, total, percent, passed };
  }, [activeSet.questions, getUserAnswerString, isQuestionCorrect]);

  // Persist completed practice/mock exam result into Supabase user_study_history, user_learning_analytics & Mock-Exam AI Tutor Feedback
  useEffect(() => {
    if (!submitted || (!isOwned && !isAdmin) || !user || summary.total === 0) {
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    if (!hasSavedAttemptRef.current) {
      hasSavedAttemptRef.current = true;
      void (async () => {
        try {
          const { error } = await supabase.from('user_study_history').insert({
            user_id: user.id,
            activity_type: 'hsk_mock',
            level_or_topic: `HSK 1 (3.0) · ${activeSet.title}`,
            score: summary.correct,
            total_score: summary.total,
            details: {
              correctCount: summary.correct,
              totalQuestions: summary.total,
              passed: summary.passed,
              percent: summary.percent,
            },
          });
          if (!error) {
            setHistorySaved(true);
          }
        } catch {
          // Ignore transient history insert error
        }
      })();
    }

    if (!hasSyncedAnalyticsRef.current) {
      hasSyncedAnalyticsRef.current = true;
      const wrongIdsToAdd: string[] = [];
      const fixedIdsToRemove: string[] = [];
      const wrongItemsForAi: Array<{
        prompt: string;
        correctAnswer: string;
        userAnswer: string;
      }> = [];

      for (const q of activeSet.questions) {
        const right = isQuestionCorrect(q);
        if (right) {
          fixedIdsToRemove.push(q.id);
        } else {
          wrongIdsToAdd.push(q.id);
          wrongItemsForAi.push({
            prompt: q.prompt,
            correctAnswer: q.correctAnswer,
            userAnswer: getUserAnswerString(q),
          });
        }
      }

      void (async () => {
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const token = sessionData?.session?.access_token;
          if (!token) return;

          const analyticsRes = await fetch('/api/hsk1/analytics', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              topicId: isWrongReviewMode ? undefined : activeTopicId,
              correctCount: summary.correct,
              totalCount: summary.total,
              wrongIdsToAdd,
              fixedIdsToRemove,
            }),
          });

          let latestStats = analytics.skill_stats;
          if (analyticsRes.ok) {
            const payload = (await analyticsRes.json()) as {
              ok?: boolean;
              analytics?: UserLearningAnalyticsRecord;
            };
            if (payload.ok && payload.analytics) {
              setAnalytics(payload.analytics);
              latestStats = payload.analytics.skill_stats;
            }
          } else {
            const payload = (await analyticsRes.json().catch(() => ({}))) as {
              missingTable?: boolean;
            };
            if (payload.missingTable) {
              setAnalyticsMissingTable(true);
            }
          }

          // Exclusively generate AI Tutor Feedback after submitting Chuyên đề 4 (Đề thi thử tổng hợp)
          if (
            !isWrongReviewMode &&
            activeTopicId === 'mock-exams' &&
            !hasRequestedAiFeedbackRef.current
          ) {
            hasRequestedAiFeedbackRef.current = true;
            setAiTutorLoading(true);
            setAiTutorError(null);
            try {
              const aiRes = await fetch('/api/hsk1/ai-feedback', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  examTitle: activeSet.title,
                  score: summary.correct,
                  totalQuestions: summary.total,
                  percent: summary.percent,
                  wrongItems: wrongItemsForAi,
                  skillStats: latestStats,
                }),
              });
              const aiPayload = (await aiRes.json()) as {
                ok?: boolean;
                feedback?: string;
                generatedAt?: string;
                error?: string;
              };
              if (aiRes.ok && aiPayload.ok && aiPayload.feedback) {
                setAiTutorFeedback(aiPayload.feedback);
                setAnalytics((prev) => ({
                  ...prev,
                  last_ai_feedback: aiPayload.feedback!,
                  last_ai_feedback_at: aiPayload.generatedAt ?? new Date().toISOString(),
                }));
              } else {
                setAiTutorError(
                  aiPayload.error ?? 'Gia sư AI tạm bận, bạn vẫn có thể xem đáp án chi tiết bên dưới.'
                );
              }
            } catch {
              setAiTutorError('Không thể kết nối Gia sư AI lúc này.');
            } finally {
              setAiTutorLoading(false);
            }
          }
        } catch {
          // Ignore transient analytics sync error
        }
      })();
    }
  }, [
    activeSet.questions,
    activeSet.title,
    activeTopicId,
    analytics.skill_stats,
    getUserAnswerString,
    isAdmin,
    isOwned,
    isQuestionCorrect,
    isWrongReviewMode,
    submitted,
    summary,
    user,
  ]);

  const handleRequestPurchase = useCallback(() => {
    if (!user) {
      openCheckoutAfterLoginRef.current = true;
      setSignInOpen(true);
      return;
    }
    setCheckoutOpen(true);
  }, [user]);

  const handleToggleTile = (questionId: string, tileIndex: number) => {
    if (submitted) return;
    setTileSelections((prev) => {
      const current = prev[questionId] ?? [];
      if (current.includes(tileIndex)) {
        return {
          ...prev,
          [questionId]: current.filter((idx) => idx !== tileIndex),
        };
      }
      return {
        ...prev,
        [questionId]: [...current, tileIndex],
      };
    });
  };

  const handleRemovePickedPosition = (questionId: string, positionIdx: number) => {
    if (submitted) return;
    setTileSelections((prev) => {
      const current = prev[questionId] ?? [];
      return {
        ...prev,
        [questionId]: current.filter((_, idx) => idx !== positionIdx),
      };
    });
  };

  const handleSubmitPractice = () => {
    stopTTS();
    setSubmitted(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRetryAiFeedback = useCallback(async () => {
    if (!user || isWrongReviewMode || activeTopicId !== 'mock-exams') return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setAiTutorLoading(true);
    setAiTutorError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setAiTutorError('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
        return;
      }

      const wrongItemsForAi = activeSet.questions
        .filter((q) => !isQuestionCorrect(q))
        .map((q) => ({
          prompt: q.prompt,
          correctAnswer: q.correctAnswer,
          userAnswer: getUserAnswerString(q),
        }));

      const aiRes = await fetch('/api/hsk1/ai-feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          examTitle: activeSet.title,
          score: summary.correct,
          totalQuestions: summary.total,
          percent: summary.percent,
          wrongItems: wrongItemsForAi,
          skillStats: analytics.skill_stats,
        }),
      });
      const aiPayload = (await aiRes.json()) as {
        ok?: boolean;
        feedback?: string;
        generatedAt?: string;
        error?: string;
      };
      if (aiRes.ok && aiPayload.ok && aiPayload.feedback) {
        setAiTutorFeedback(aiPayload.feedback);
        setAnalytics((prev) => ({
          ...prev,
          last_ai_feedback: aiPayload.feedback!,
          last_ai_feedback_at: aiPayload.generatedAt ?? new Date().toISOString(),
        }));
      } else {
        setAiTutorError(
          aiPayload.error ?? 'Gia sư AI tạm bận, bạn vẫn có thể xem đáp án chi tiết bên dưới.'
        );
      }
    } catch {
      setAiTutorError('Không thể kết nối Gia sư AI lúc này.');
    } finally {
      setAiTutorLoading(false);
    }
  }, [
    activeSet.questions,
    activeSet.title,
    activeTopicId,
    analytics.skill_stats,
    getUserAnswerString,
    isQuestionCorrect,
    isWrongReviewMode,
    summary.correct,
    summary.percent,
    summary.total,
    user,
  ]);

  const discountPct = calculateDiscountPercent(
    product.price_vnd,
    product.original_price_vnd
  );

  // Loading state while verifying ownership
  if (authLoading || checkingAccess) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] py-16 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
          <p className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
            Đang kiểm tra quyền truy cập Phòng Luyện Tập HSK 1 (3.0)...
          </p>
        </div>
      </div>
    );
  }

  // Locked gate screen if user has not purchased
  if (!isOwned && !isAdmin) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/tai-lieu"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:text-[#B45309] dark:text-[#D4AF37]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại Kho tài liệu</span>
          </Link>
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#D4AF37]/75 bg-[var(--bg-surface)] shadow-sm">
          <div className="bg-[#0F294A] px-6 py-7 text-[#FAF8F5] sm:px-8">
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/60 bg-white/10 px-3 py-1 text-xs font-semibold text-[#D4AF37]">
              <Lock className="h-3.5 w-3.5" />
              <span>Khu vực độc quyền · Đã mở khóa khi sở hữu Trọn Bộ HSK 1 (3.0)</span>
            </div>

            <h1 className="font-display mt-3 text-2xl font-bold leading-snug text-white sm:text-3xl">
              Phòng Luyện Tập Thực Chiến HSK 1 (Chuẩn HSK 3.0) — 75 Câu Hỏi
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#FAF8F5]/85">
              Ngân hàng 75 câu hỏi độc quyền dành riêng cho học viên sở hữu{' '}
              <strong>{product.title}</strong>: 45 câu chia 3 chuyên đề kỹ năng + 2 Bộ Đề Thi Thử
              Tổng Hợp 30 câu bấm giờ kích hoạt Gia sư AI nhận xét. Tài khoản miễn phí được làm thử
              5 câu đầu tiên ngay bên dưới.
            </p>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {HSK1_TOPICS.map((topic, idx) => (
                <article
                  key={topic.id}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                >
                  <div className="flex items-center gap-2.5 text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D4AF37]/50 bg-[#0F294A] text-[#D4AF37]">
                      {idx + 1}
                    </span>
                    <TopicIcon topicId={topic.id} />
                    <span>{topic.shortTitle}</span>
                  </div>
                  <h2 className="mt-2.5 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    {topic.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                    {topic.description}
                  </p>
                </article>
              ))}
            </div>

            {/* Inline Free Preview: First 5 Questions (q_v01..q_v05) */}
            <section className="space-y-4 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-canvas)] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                    Học thử miễn phí · 5 / 75 câu thực chiến (q_v01–q_v05)
                  </p>
                  <h2 className="font-display mt-0.5 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    Làm thử 5 câu đầu tiên ngay tại đây
                  </h2>
                </div>
                {previewSubmitted && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewAnswers({});
                      setPreviewSubmitted(false);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Làm lại 5 câu</span>
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {HSK1_PREVIEW_QUESTIONS.map((pq, pIdx) => {
                  const chosen = previewAnswers[pq.id];
                  const isRight = previewSubmitted && chosen === pq.correctAnswer;
                  return (
                    <div
                      key={pq.id}
                      className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          Câu {pIdx + 1}/5 · {pq.sectionTag}
                        </span>
                        {previewSubmitted && (
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              isRight
                                ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                                : 'text-[#B45309] dark:text-[#FCD34D]'
                            }`}
                          >
                            {isRight ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Đúng</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="h-3.5 w-3.5" />
                                <span>Chưa đúng</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-bold leading-relaxed text-[#0F294A] dark:text-[#FAF8F5]">
                        {pq.prompt}
                      </p>
                      {pq.hanziHint && (
                        <p className="text-xs text-[var(--text-muted)]">{pq.hanziHint}</p>
                      )}

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {pq.options.map((opt, oIdx) => {
                          const selected = chosen === opt;
                          const isRightOpt = opt === pq.correctAnswer;
                          let cls =
                            'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]';
                          if (!previewSubmitted && selected) {
                            cls = 'border-[#D4AF37] bg-[#0F294A] text-white';
                          } else if (previewSubmitted && isRightOpt) {
                            cls =
                              'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
                          } else if (previewSubmitted && selected && !isRightOpt) {
                            cls =
                              'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                          }

                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={previewSubmitted}
                              onClick={() =>
                                setPreviewAnswers((prev) => ({
                                  ...prev,
                                  [pq.id]: opt,
                                }))
                              }
                              className={`flex min-h-[42px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                            >
                              <span className="font-mono-tabular inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/25 text-[11px] font-bold">
                                {OPTION_LETTERS[oIdx] ?? oIdx + 1}
                              </span>
                              <span className="font-hanzi leading-snug">{opt}</span>
                            </button>
                          );
                        })}
                      </div>

                      {previewSubmitted && (
                        <div className="rounded-lg border border-[#D4AF37]/40 bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed">
                          {pq.correctPinyin && (
                            <p className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                              {pq.correctPinyin}
                            </p>
                          )}
                          <p className="mt-0.5 text-[var(--text-muted)]">{pq.explanation}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[var(--text-muted)]">
                  {previewSubmitted ? (
                    <>
                      Kết quả thử sức:{' '}
                      <strong className="font-mono-tabular text-[#0F294A] dark:text-[#D4AF37]">
                        {
                          HSK1_PREVIEW_QUESTIONS.filter(
                            (pq) => previewAnswers[pq.id] === pq.correctAnswer
                          ).length
                        }
                        /{HSK1_PREVIEW_QUESTIONS.length} câu đúng
                      </strong>{' '}
                      — Mở khóa VIP để luyện trọn bộ 75 câu + 2 Đề thi thử có Gia sư AI.
                    </>
                  ) : (
                    <span>
                      Đã chọn{' '}
                      <strong className="font-mono-tabular text-[#0F294A] dark:text-[#FAF8F5]">
                        {HSK1_PREVIEW_QUESTIONS.filter((pq) => Boolean(previewAnswers[pq.id])).length}
                        /{HSK1_PREVIEW_QUESTIONS.length}
                      </strong>{' '}
                      câu xem thử.
                    </span>
                  )}
                </p>

                {!previewSubmitted && (
                  <button
                    type="button"
                    disabled={
                      HSK1_PREVIEW_QUESTIONS.filter((pq) => Boolean(previewAnswers[pq.id])).length ===
                      0
                    }
                    onClick={() => setPreviewSubmitted(true)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" />
                    <span>Chấm điểm 5 câu thử</span>
                  </button>
                )}
              </div>
            </section>

            <div className="flex flex-col gap-4 rounded-2xl border border-[#D4AF37]/60 bg-[#FAF8F5] p-5 dark:bg-[#171A21] sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Trọn gói Cẩm Nang Tương Tác + Ngân hàng 75 câu (4 chuyên đề &amp; 2 Đề thi thử)
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                  <span className="font-mono-tabular text-2xl font-bold text-[#0F294A] dark:text-[#D4AF37]">
                    {formatVndCurrency(product.price_vnd)}
                  </span>
                  {product.original_price_vnd > product.price_vnd && (
                    <span className="font-mono-tabular text-sm text-[var(--text-muted)] line-through">
                      {formatVndCurrency(product.original_price_vnd)}
                    </span>
                  )}
                  {discountPct > 0 && (
                    <span className="rounded-md bg-[#D4AF37]/25 px-2 py-0.5 text-xs font-bold text-[#92400E] dark:text-[#FCD34D]">
                      Tiết kiệm {discountPct}%
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#FAF8F5] dark:text-[#FAF8F5] cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 text-[#D4AF37]" />
                  <span>Xem thử miễn phí</span>
                </button>

                <button
                  type="button"
                  onClick={handleRequestPurchase}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  <span>Mua trọn bộ &amp; Mở khóa ngay</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
              <p className="font-medium text-[#0F294A] dark:text-[#D4AF37]">
                Học liệu số trực tuyến (Đọc Cẩm nang E-book tương tác &amp; Luyện tập trực tiếp trên web — không bao gồm sách giấy).
              </p>
              <p>
                Khi tiến hành thanh toán hoặc kích hoạt mã, bạn xác nhận đã đọc và đồng ý với Chính sách giao nhận sản phẩm số &amp; Điều khoản sử dụng của Hán Ngữ Studio.
              </p>
            </div>

            {!user && (
              <p className="text-xs text-[var(--text-muted)]">
                Đã mua bộ tài liệu trước đó?{' '}
                <button
                  type="button"
                  onClick={() => setSignInOpen(true)}
                  className="font-bold text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37] cursor-pointer"
                >
                  Đăng nhập đúng tài khoản đã thanh toán
                </button>{' '}
                để mở khóa ngay lập tức.
              </p>
            )}
          </div>
        </section>

        <Hsk1PreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          product={product}
          isOwned={isOwned}
          onRequestPurchase={handleRequestPurchase}
        />

        <QuickSignInModal
          open={signInOpen}
          onClose={() => setSignInOpen(false)}
          title="Đăng nhập để mở khóa HSK 1 (3.0)"
          subtitle="Đồng bộ quyền sở hữu tài liệu & lịch sử luyện thi"
          description="Vui lòng đăng nhập bằng Gmail hoặc tài khoản học viên để thanh toán VietQR hoặc khôi phục quyền truy cập nếu bạn đã mua trọn bộ."
        />

        <VietQrCheckoutModal
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          product={product}
          onPaidSuccess={() => {
            setIsOwned(true);
            void checkAccess();
          }}
        />
      </div>
    );
  }

  // Device limit lockout gate (when user owns package but already reached MAX_DEVICES = 5)
  if ((isOwned || isAdmin) && deviceLimitReached && !isAdmin) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/tai-lieu"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:text-[#B45309] dark:text-[#D4AF37]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại Kho tài liệu</span>
          </Link>
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#D4AF37]/75 bg-[var(--bg-surface)] shadow-sm">
          <div className="bg-[#0F294A] px-6 py-6 text-[#FAF8F5] sm:px-8">
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/60 bg-white/10 px-3 py-1 text-xs font-semibold text-[#D4AF37]">
              <Lock className="h-3.5 w-3.5" />
              <span>Giới hạn bảo vệ tài khoản ({linkedDevices.length}/{MAX_DEVICES} thiết bị)</span>
            </div>

            <h1 className="font-display mt-3 text-2xl font-bold leading-snug text-white">
              Tạm khóa quyền truy cập trên thiết bị mới
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#FAF8F5]/85">
              Tài khoản của bạn đã đạt giới hạn tối đa {MAX_DEVICES} thiết bị đăng nhập. Vui lòng gỡ bớt thiết bị cũ để tiếp tục học trên thiết bị này.
            </p>
          </div>

          <div className="space-y-4 p-6 sm:p-8">
            <div className="rounded-xl border border-[#B45309]/45 bg-[#FFFBEB] p-4 text-xs leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
              <p className="font-semibold">
                Cả Phòng Luyện Tập HSK 1 (3.0) và Cẩm Nang Tương Tác đều được tạm khóa trên trình duyệt này cho tới khi bạn gỡ ít nhất 1 thiết bị cũ trong danh sách {MAX_DEVICES} thiết bị.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--text-muted)]">
                Số thiết bị đã liên kết:{' '}
                <strong className="font-mono-tabular text-[#0F294A] dark:text-[#D4AF37]">
                  {linkedDevices.length}/{MAX_DEVICES}
                </strong>
              </span>

              <button
                type="button"
                onClick={() => setDeviceModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
              >
                <Unlock className="h-4 w-4 text-[#D4AF37]" />
                <span>Mở Quản lý &amp; Gỡ thiết bị cũ</span>
              </button>
            </div>
          </div>
        </section>

        <DeviceLimitModal
          open={deviceModalOpen}
          onClose={() => setDeviceModalOpen(false)}
          devices={linkedDevices}
          currentDeviceId={currentDeviceId}
          removalsUsedLast30Days={removalsUsed}
          limitReached={deviceLimitReached}
          onDevicesUpdated={({ devices: nextDevices, removalsUsedLast30Days: nextUsed, allowed }) => {
            setLinkedDevices(nextDevices);
            setRemovalsUsed(nextUsed);
            setDeviceLimitReached(!allowed);
            if (allowed) {
              setDeviceModalOpen(false);
            }
          }}
        />
      </div>
    );
  }

  const currentTopicIndex = HSK1_TOPICS.findIndex((t) => t.id === activeTopic.id);
  const currentSetIndex = activeTopic.sets.findIndex((s) => s.id === activeSet.id);
  const nextSetInTopic = activeTopic.sets[currentSetIndex + 1] ?? null;
  const nextTopic = HSK1_TOPICS[currentTopicIndex + 1] ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Top Bar */}
      <header className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/tai-lieu"
              className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:text-[#B45309] dark:text-[#D4AF37]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại Kho tài liệu</span>
            </Link>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#0F766E]/45 bg-[#F0FDFA] px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]">
              <Unlock className="h-3 w-3" />
              <span>Đã mở khóa vĩnh viễn</span>
            </span>
          </div>

          <h1 className="font-display mt-2 text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
            Phòng Luyện Tập Thực Chiến HSK 1 (Chuẩn HSK 3.0) — 75 Câu
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            45 câu chuyên đề kỹ năng + 2 Đề thi thử 30 câu · Giọng Bắc Kinh 0.75x &amp; 1x · Đồng bộ Sổ tay lỗi sai &amp; Gia sư AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={HSK1_EBOOK_ROUTE}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4" />
            <span>Đọc Cẩm Nang Tương Tác</span>
          </Link>

          <PlaybackSpeedControl compact />
        </div>
      </header>

      {/* Personalized Roadmap, 4-Skill Diagnosis & Smart Wrong-Answer Notebook */}
      <Hsk1AnalyticsRoadmapPanel
        analytics={analytics}
        loading={analyticsLoading}
        missingTable={analyticsMissingTable}
        missing2StepColumns={analyticsMissing2Step}
        isAdmin={isAdmin}
        isWrongReviewActive={isWrongReviewMode}
        onStartWrongReview={handleStartWrongReview}
        onExitWrongReview={handleExitWrongReview}
        onRetrySync={() => void loadAnalytics()}
        onOpenWizard={() => setRoadmapWizardOpen(true)}
      />

      {/* Step 2: VIP Real-World Context Practice Arena */}
      <VipContextPracticeArena
        analytics={analytics}
        isAdmin={isAdmin}
        onOpenWizard={() => setRoadmapWizardOpen(true)}
        onAnalyticsUpdated={(updated) => setAnalytics(updated)}
        onOpenPhoneticModal={(target) => setPhoneticTarget(target)}
      />

      {/* 4 Topic Switcher */}
      <nav
        aria-label="Chọn 1 trong 4 chuyên đề luyện tập HSK 1"
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
      >
        {HSK1_TOPICS.map((topic) => {
          const isActive = !isWrongReviewMode && topic.id === activeTopic.id;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => handleSelectTopic(topic.id)}
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-left text-xs font-bold transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#D4AF37] bg-[#0F294A] text-white shadow-xs'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  isActive
                    ? 'bg-[#D4AF37] text-[#0F294A]'
                    : 'bg-[#FAF8F5] text-[#0F294A] dark:bg-[#1E2330] dark:text-[#D4AF37]'
                }`}
              >
                <TopicIcon topicId={topic.id} />
              </span>
              <span className="line-clamp-2">{topic.shortTitle}</span>
            </button>
          );
        })}
      </nav>

      {/* Topic Header & Set Selector OR Wrong-Answer Review Banner */}
      {isWrongReviewMode ? (
        <section className="flex flex-col gap-3 rounded-2xl border-2 border-[#D4AF37] bg-[#FAF8F5] p-5 dark:bg-[#171A21] sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              <NotebookPen className="h-3.5 w-3.5" />
              <span>Chế độ Sổ Tay Lỗi Sai Thông Minh</span>
            </p>
            <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
              {activeSet.title}
            </h2>
            <p className="text-xs text-[var(--text-muted)] sm:text-sm">
              {activeSet.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExitWrongReview}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
          >
            Quay về 4 chuyên đề
          </button>
        </section>
      ) : (
        <section className="space-y-4 rounded-2xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-5 dark:bg-[#171A21]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                {activeTopic.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                {activeTopic.description}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37]">
              <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>{activeTopic.sets.length} bộ bài thực hành</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeTopic.sets.map((s) => {
              const selected = s.id === activeSet.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectSet(s)}
                  className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#D4AF37] bg-[var(--bg-surface)] ring-1 ring-[#D4AF37]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 hover:border-[#D4AF37]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      {s.title}
                    </p>
                    {s.timeLimitSeconds && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#FFFBEB] px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]">
                        <Clock className="h-3 w-3" />
                        <span>{Math.round(s.timeLimitSeconds / 60)}p</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{s.subtitle}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Set Status / Timer Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            {activeSet.title}
          </span>
          <span className="font-mono-tabular rounded-lg bg-[#FAF8F5] px-2.5 py-1 font-semibold text-[var(--text-muted)] dark:bg-[#1E2330]">
            Đã làm: {summary.answered}/{summary.total} câu
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {remainingSeconds !== null && !submitted && (
            <div
              role="timer"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                remainingSeconds <= 60
                  ? 'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
                  : 'border-[#D4AF37]/60 bg-[#0F294A] text-[#FAF8F5]'
              }`}
            >
              <Clock className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Còn lại: {formatTimer(remainingSeconds)}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => resetSetState(activeSet)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Làm lại bài này</span>
          </button>
        </div>
      </div>

      {/* Score Summary After Submission */}
      {submitted && (
        <section
          aria-live="polite"
          className="rounded-2xl border border-[#D4AF37]/75 bg-[#FAF8F5] p-5 shadow-xs dark:bg-[#171A21] sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border font-mono-tabular ${
                  summary.passed
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#B45309] bg-[#B45309] text-white'
                }`}
              >
                <span className="text-xl font-bold">
                  {summary.correct}/{summary.total}
                </span>
                <span className="text-[11px] font-semibold opacity-90">{summary.percent}%</span>
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    {summary.passed
                      ? 'Hoàn thành xuất sắc! Đạt chuẩn HSK 1 (3.0)'
                      : 'Đã chấm điểm xong — Xem lại giải thích bên dưới'}
                  </h3>
                  {historySaved && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#0F766E]/40 bg-[#F0FDFA] px-2 py-0.5 text-[11px] font-semibold text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]">
                      <Award className="h-3 w-3" />
                      <span>Đã lưu vào Lịch sử học tập</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)] sm:text-sm">
                  Bạn trả lời đúng {summary.correct} trên tổng số {summary.total} câu ({summary.percent}%). Hãy xem đối chiếu Pinyin và giải thích chi tiết từng câu bên dưới.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => resetSetState(activeSet)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Làm lại</span>
              </button>

              {!isWrongReviewMode && nextSetInTopic ? (
                <button
                  type="button"
                  onClick={() => handleSelectSet(nextSetInTopic)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                >
                  <span>Bài tiếp theo</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                </button>
              ) : !isWrongReviewMode && nextTopic ? (
                <button
                  type="button"
                  onClick={() => handleSelectTopic(nextTopic.id)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                >
                  <span>Sang {nextTopic.shortTitle}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Exclusively show AI Tutor Feedback Card for Chuyên đề 4 (Đề thi thử tổng hợp) */}
          {!isWrongReviewMode && activeTopicId === 'mock-exams' && (
            <div className="mt-4 rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                <span>Nhận xét tổng kết từ Gia sư AI (Đề thi thử HSK 1)</span>
              </div>

              {aiTutorLoading ? (
                <div className="mt-2 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                  <span>Gia sư AI đang phân tích bài thi và lộ trình của bạn...</span>
                </div>
              ) : aiTutorFeedback ? (
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                  {aiTutorFeedback}
                </p>
              ) : aiTutorError ? (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#92400E] dark:text-[#FCD34D]">
                    {aiTutorError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleRetryAiFeedback()}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3 text-[#D4AF37]" />
                    <span>Thử lại phân tích AI</span>
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </section>
      )}

      {/* Questions List */}
      <div className="space-y-5">
        {activeSet.questions.map((q, qIdx) => {
          const userAns = getUserAnswerString(q);
          const correct = submitted && isQuestionCorrect(q);
          const tileBank = shuffledTileMap[q.id] ?? q.wordTiles ?? [];
          const pickedIndices = tileSelections[q.id] ?? [];

          return (
            <article
              key={q.id}
              className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  Câu {qIdx + 1}/{activeSet.questions.length} · {q.sectionTag}
                </span>

                {submitted && (
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      correct
                        ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                        : 'text-[#B45309] dark:text-[#FCD34D]'
                    }`}
                  >
                    {correct ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Chính xác</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4" />
                        <span>Chưa đúng</span>
                      </>
                    )}
                  </span>
                )}
              </div>

              <h3 className="text-base font-bold leading-relaxed text-[#0F294A] dark:text-[#FAF8F5]">
                {q.prompt}
              </h3>

              {q.hanziHint && (
                <p className="rounded-lg bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[var(--text-muted)] dark:bg-[#171A21]">
                  {q.hanziHint}
                </p>
              )}

              {/* Beijing Male/Female 0.75x & 1x Playback Bar */}
              {q.audioText && (
                <div className="space-y-2 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-3.5 dark:bg-[#171A21]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Volume2 className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <span className="text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                      Nghe giọng chuẩn Bắc Kinh:
                    </span>

                    {(
                      [
                        { label: 'Nam (1x)', voice: 'male', rate: 1.0 },
                        { label: 'Nữ (1x)', voice: 'female', rate: 1.0 },
                        { label: 'Nam chậm (0.75x)', voice: 'male', rate: 0.75 },
                        { label: 'Nữ chậm (0.75x)', voice: 'female', rate: 0.75 },
                      ] as const
                    ).map((btn) => {
                      const tag = `${q.id}-${btn.voice}-${btn.rate}`;
                      const isThisActive = activeTag === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            speak(q.audioText!, {
                              tag,
                              voice: btn.voice,
                              rate: btn.rate,
                            })
                          }
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            isThisActive && (ttsPlaying || ttsLoading)
                              ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                              : 'border-[#D4AF37]/60 bg-[#0F294A] text-white hover:bg-[#0A1D36]'
                          }`}
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && isThisActive}
                            loading={ttsLoading && isThisActive}
                            className={`h-3.5 w-3.5 ${
                              isThisActive && (ttsPlaying || ttsLoading)
                                ? 'text-[#0F294A]'
                                : 'text-[#D4AF37]'
                            }`}
                          />
                          <span>{btn.label}</span>
                        </button>
                      );
                    })}

                    {(submitted || activeTopicId !== 'listening') && (
                      <button
                        type="button"
                        onClick={() =>
                          setPhoneticTarget({
                            hanzi: q.audioText!,
                            pinyin: q.audioPinyin,
                          })
                        }
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0D9488]/60 bg-[#F0FDFA] px-3 py-1 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        <span>Luyện đọc AI</span>
                      </button>
                    )}
                  </div>

                  {submitted && (
                    <div className="border-t border-[#D4AF37]/25 pt-2 text-xs">
                      <p className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                        Nội dung nghe: {q.audioText}
                      </p>
                      {q.audioPinyin && (
                        <p className="mt-0.5 text-[var(--text-muted)]">{q.audioPinyin}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Question Body: Sentence Order vs Multiple Choice */}
              {q.kind === 'sentence_order' ? (
                <div className="space-y-3">
                  {/* Assembled Sentence Tray */}
                  <div
                    className={`min-h-[64px] rounded-xl border p-3.5 transition-colors ${
                      submitted
                        ? correct
                          ? 'border-[#0F766E] bg-[#F0FDFA] dark:bg-[#0F766E]/15'
                          : 'border-[#B45309] bg-[#FFFBEB] dark:bg-[#2A2212]'
                        : 'border-dashed border-[#D4AF37]/70 bg-[#FAF8F5] dark:bg-[#171A21]'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        Câu bạn đang ghép (chạm vào mảnh để bỏ ra):
                      </span>
                      {!submitted && pickedIndices.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTileSelections((prev) => ({
                              ...prev,
                              [q.id]: [],
                            }))
                          }
                          className="text-[11px] font-bold text-[#B45309] hover:underline dark:text-[#D4AF37] cursor-pointer"
                        >
                          Xóa ghép lại
                        </button>
                      )}
                    </div>

                    {pickedIndices.length === 0 ? (
                      <p className="text-xs italic text-[var(--text-muted)]">
                        Chạm vào các thẻ chữ Hán bên dưới theo đúng trật tự câu tiếng Trung...
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {pickedIndices.map((tileIdx, posIdx) => (
                          <button
                            key={`${q.id}-picked-${posIdx}-${tileIdx}`}
                            type="button"
                            disabled={submitted}
                            onClick={() => handleRemovePickedPosition(q.id, posIdx)}
                            className="font-hanzi inline-flex min-h-[42px] items-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-1.5 text-lg font-bold text-white shadow-2xs transition-colors hover:bg-[#0A1D36] disabled:cursor-default cursor-pointer"
                          >
                            {tileBank[tileIdx]}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Available Tiles */}
                  <div className="flex flex-wrap items-center gap-2">
                    {tileBank.map((tileText, tileIdx) => {
                      const alreadyUsed = pickedIndices.includes(tileIdx);
                      return (
                        <button
                          key={`${q.id}-bank-${tileIdx}`}
                          type="button"
                          disabled={submitted || alreadyUsed}
                          onClick={() => handleToggleTile(q.id, tileIdx)}
                          className={`font-hanzi inline-flex min-h-[42px] items-center rounded-xl border px-4 py-1.5 text-lg font-bold transition-colors ${
                            alreadyUsed
                              ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]/40 cursor-default'
                              : 'border-[#D4AF37]/60 bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] hover:bg-[#FAF8F5] dark:text-[#FAF8F5] cursor-pointer'
                          }`}
                        >
                          {tileText}
                        </button>
                      );
                    })}
                  </div>

                  {submitted && !correct && (
                    <p className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                      Đáp án chuẩn: <span className="font-hanzi text-base">{q.correctAnswer}</span>
                    </p>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {q.options.map((opt, idx) => {
                    const selected = userAns === opt;
                    const isRightOpt = opt === q.correctAnswer;

                    let cardClass =
                      'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]';
                    if (!submitted && selected) {
                      cardClass = 'border-[#D4AF37] bg-[#0F294A] text-white shadow-xs';
                    } else if (submitted && isRightOpt) {
                      cardClass =
                        'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
                    } else if (submitted && selected && !isRightOpt) {
                      cardClass =
                        'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={submitted}
                        onClick={() =>
                          setChoiceAnswers((prev) => ({
                            ...prev,
                            [q.id]: opt,
                          }))
                        }
                        className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default ${cardClass}`}
                      >
                        <span className="font-mono-tabular inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/25 text-xs font-bold">
                          {OPTION_LETTERS[idx] ?? idx + 1}
                        </span>
                        <span className="font-hanzi leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Explanation after Submit */}
              {submitted && (
                <div className="space-y-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#FAF8F5] p-3.5 text-xs leading-relaxed dark:bg-[#171A21]">
                  {q.correctPinyin && (
                    <p className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                      {q.correctPinyin}
                    </p>
                  )}
                  <p className="text-[var(--text-ink)]">{q.explanation}</p>
                  {(() => {
                    const speakableTarget =
                      q.audioText ||
                      q.correctSentenceHanzi ||
                      (/[\u4e00-\u9fff]/.test(q.correctAnswer) ? q.correctAnswer : '');
                    if (!speakableTarget) return null;
                    return (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setPhoneticTarget({
                              hanzi: speakableTarget,
                              pinyin: q.audioPinyin || q.correctPinyin,
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0D9488]/60 bg-[#F0FDFA] px-3 py-1 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
                        >
                          <Mic className="h-3.5 w-3.5" />
                          <span>Luyện đọc &amp; Chấm ngữ âm câu này</span>
                        </button>
                      </div>
                    );
                  })()}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Bottom Submit Action */}
      {!submitted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/60 bg-[#FAF8F5] p-5 dark:bg-[#171A21]">
          <p className="text-xs text-[var(--text-muted)]">
            Bạn đã trả lời{' '}
            <strong className="font-mono-tabular text-[#0F294A] dark:text-[#FAF8F5]">
              {summary.answered}/{summary.total}
            </strong>{' '}
            câu trong bài này.
          </p>

          <button
            type="button"
            disabled={summary.answered === 0}
            onClick={handleSubmitPractice}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" />
            <span>Nộp bài &amp; Chấm điểm ngay</span>
          </button>
        </div>
      )}

      <DeviceLimitModal
        open={deviceModalOpen}
        onClose={() => setDeviceModalOpen(false)}
        devices={linkedDevices}
        currentDeviceId={currentDeviceId}
        removalsUsedLast30Days={removalsUsed}
        limitReached={deviceLimitReached}
        onDevicesUpdated={({ devices: nextDevices, removalsUsedLast30Days: nextUsed, allowed }) => {
          setLinkedDevices(nextDevices);
          setRemovalsUsed(nextUsed);
          setDeviceLimitReached(!allowed);
        }}
      />

      <BeijingPhoneticModal
        target={phoneticTarget}
        onClose={() => setPhoneticTarget(null)}
      />

      <VipRoadmapWizardModal
        open={roadmapWizardOpen}
        onClose={() => setRoadmapWizardOpen(false)}
        initialFoundation={analytics.foundation_level}
        initialContexts={analytics.selected_contexts}
        initialCustomGoal={analytics.custom_context_goal}
        isAdmin={isAdmin}
        onSaved={(updated) => {
          setAnalytics(updated);
          setAnalyticsMissing2Step(false);
        }}
      />
    </div>
  );
}
