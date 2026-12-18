'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Mic,
  Square,
  Volume2,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import {
  readSharedDailyAiQuota,
  recordSharedDailyAiQuotaUse,
  type SharedDailyAiQuota,
} from '@/lib/nddvData';
import { NDDV_DAILY_AI_LIMIT } from '@/lib/nddvPricing';
import {
  RECORD_TAIL_BUFFER_MS,
  evaluateAudioCaptureQuality,
  type PhoneticAnalysisResult,
} from '@/lib/phoneticAnalysisTypes';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  formatConcisePronunciationFeedback,
  splitAudioTextWithHighlights,
} from '@/lib/transcriptKeywords';

export interface ListeningTranscriptFeedbackProps {
  questionId: string;
  audioText: string;
  audioPinyin?: string | null;
  audioMeaning?: string | null;
  explanation?: string | null;
  speak: (text: string, opts?: { tag?: string; rate?: number }) => void;
  ttsLoading: boolean;
  ttsPlaying: boolean;
  ttsTag: string | null;
}

const PREFERRED_AUDIO_MIME_TYPES = [
  'audio/mp4',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
] as const;

const MAX_RECORD_SECONDS = 25;
const API_TIMEOUT_MS = 18000;

type BrowserAudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): BrowserAudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: BrowserAudioContextCtor;
    webkitAudioContext?: BrowserAudioContextCtor;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

function getPreferredRecorderMimeType(): string {
  if (
    typeof window === 'undefined' ||
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !== 'function'
  ) {
    return '';
  }
  for (const candidate of PREFERRED_AUDIO_MIME_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) return candidate;
    } catch {
      // Check next candidate
    }
  }
  return '';
}

function createMediaRecorderSafe(stream: MediaStream, preferredMime: string): MediaRecorder {
  const options: MediaRecorderOptions = { audioBitsPerSecond: 32000 };
  if (preferredMime) options.mimeType = preferredMime;
  try {
    return new MediaRecorder(stream, options);
  } catch {
    try {
      return new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
    } catch {
      return preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
    }
  }
}

async function getMicrophoneStream(): Promise<MediaStream> {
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
    if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') throw err;
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  }
}

function stopMediaStream(stream: MediaStream | null | undefined) {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore
      }
    });
  } catch {
    // Ignore
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const base64 = raw.includes(',') ? raw.split(',').pop() ?? '' : raw;
      if (!base64) {
        reject(new Error('Không thể đọc dữ liệu âm thanh vừa thu.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Lỗi đọc bộ đệm âm thanh từ trình duyệt.'));
    reader.readAsDataURL(blob);
  });
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export function ListeningTranscriptFeedback({
  questionId,
  audioText,
  audioPinyin,
  audioMeaning,
  explanation,
  speak,
  ttsLoading,
  ttsPlaying,
  ttsTag,
}: ListeningTranscriptFeedbackProps) {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );
  const cleanAudio = audioText.trim();
  const cleanPinyin = (audioPinyin ?? '').trim();
  const cleanMeaning = (audioMeaning ?? '').trim();

  const segments = useMemo(
    () => splitAudioTextWithHighlights(cleanAudio, explanation),
    [cleanAudio, explanation]
  );

  const [quota, setQuota] = useState<SharedDailyAiQuota>(() => ({
    date: '',
    used: 0,
    remaining: NDDV_DAILY_AI_LIMIT,
    limit: NDDV_DAILY_AI_LIMIT,
  }));
  const [isRecording, setIsRecording] = useState(false);
  const [isFinalizingTail, setIsFinalizingTail] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    score: number;
    passed: boolean;
    lines: string[];
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const tailTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const finalizeFnRef = useRef<(() => Promise<void>) | null>(null);
  const sessionIdRef = useRef(0);
  const userAudioUrlRef = useRef<string | null>(null);

  const recordStartMsRef = useRef(0);
  const activeDurationMsRef = useRef(0);
  const maxPeakRef = useRef(0);
  const sumRmsRef = useRef(0);
  const frameCountRef = useRef(0);
  const voicedFramesRef = useRef(0);
  const hasAnalyserRef = useRef(false);

  useEffect(() => {
    setQuota(readSharedDailyAiQuota(user?.id));
  }, [user?.id, questionId]);

  const revokeAudioUrl = useCallback(() => {
    if (userAudioUrlRef.current) {
      try {
        URL.revokeObjectURL(userAudioUrlRef.current);
      } catch {
        // Ignore
      }
      userAudioUrlRef.current = null;
    }
    setUserAudioUrl(null);
  }, []);

  const stopAnalyser = useCallback(() => {
    if (rafRef.current !== null && typeof window !== 'undefined') {
      try {
        window.cancelAnimationFrame(rafRef.current);
      } catch {
        // Ignore
      }
      rafRef.current = null;
    }
    try {
      sourceRef.current?.disconnect();
    } catch {
      // Ignore
    }
    try {
      analyserRef.current?.disconnect();
    } catch {
      // Ignore
    }
    sourceRef.current = null;
    analyserRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      try {
        void audioCtxRef.current.close();
      } catch {
        // Ignore
      }
    }
    audioCtxRef.current = null;
  }, []);

  const clearTimers = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (tailTimerRef.current !== null) {
      window.clearTimeout(tailTimerRef.current);
      tailTimerRef.current = null;
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const cleanupSession = useCallback(() => {
    sessionIdRef.current += 1;
    clearTimers();
    finalizeFnRef.current = null;

    if (abortRef.current) {
      try {
        abortRef.current.abort();
      } catch {
        // Ignore
      }
      abortRef.current = null;
    }

    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.onstop = null;
      rec.onerror = null;
      rec.ondataavailable = null;
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
    recorderRef.current = null;
    stopAnalyser();
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    setIsRecording(false);
    setIsFinalizingTail(false);
    setIsGrading(false);
  }, [clearTimers, stopAnalyser]);

  useEffect(() => {
    cleanupSession();
    revokeAudioUrl();
    setFeedback(null);
    setErrorMessage(null);
    setRecordingSeconds(0);
    return () => {
      cleanupSession();
      revokeAudioUrl();
    };
  }, [questionId, cleanAudio, cleanupSession, revokeAudioUrl]);

  const executeStopRecorderNow = useCallback(() => {
    const rec = recorderRef.current;
    const stream = streamRef.current;
    setIsRecording(false);
    setIsFinalizingTail(false);
    setIsGrading(true);

    if (rec && rec.state !== 'inactive') {
      try {
        rec.requestData();
      } catch {
        // Ignore
      }
      try {
        rec.stop();
      } catch {
        stopAnalyser();
        stopMediaStream(stream);
        streamRef.current = null;
        recorderRef.current = null;
        if (finalizeFnRef.current) {
          void finalizeFnRef.current();
        } else {
          setIsGrading(false);
        }
        return;
      }

      if (typeof window !== 'undefined') {
        fallbackTimerRef.current = window.setTimeout(() => {
          fallbackTimerRef.current = null;
          if (finalizeFnRef.current) {
            void finalizeFnRef.current();
          } else {
            stopAnalyser();
            stopMediaStream(stream);
            setIsGrading(false);
          }
        }, 1800);
      }
    } else {
      stopAnalyser();
      stopMediaStream(stream);
      streamRef.current = null;
      recorderRef.current = null;
      if (finalizeFnRef.current) {
        void finalizeFnRef.current();
      } else {
        setIsGrading(false);
      }
    }
  }, [stopAnalyser]);

  const stopRecording = useCallback(() => {
    if (isFinalizingTail || !isRecording) return;
    clearTimers();
    activeDurationMsRef.current = Math.max(0, Date.now() - recordStartMsRef.current);
    setIsFinalizingTail(true);

    // Đệm thu âm cuối +400ms để không cắt mất âm cuối -n, -ng
    if (typeof window !== 'undefined') {
      tailTimerRef.current = window.setTimeout(() => {
        tailTimerRef.current = null;
        executeStopRecorderNow();
      }, RECORD_TAIL_BUFFER_MS);
    } else {
      executeStopRecorderNow();
    }
  }, [clearTimers, executeStopRecorderNow, isFinalizingTail, isRecording]);

  const startRecording = useCallback(async () => {
    if (isGrading || isFinalizingTail || !cleanAudio) return;

    const latestQuota = readSharedDailyAiQuota(user?.id);
    setQuota(latestQuota);
    if (!isAdmin && latestQuota.remaining <= 0) {
      setErrorMessage(
        `Bạn đã dùng hết ${latestQuota.limit} lượt chấm AI hôm nay. Bạn vẫn có thể bấm Nghe lại (1×) hoặc Chậm (0.75×) không giới hạn!`
      );
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMessage(
        'Trình duyệt chưa hỗ trợ thu âm trực tiếp. Vui lòng dùng Safari (iPad/iPhone) hoặc Chrome mới nhất.'
      );
      return;
    }

    cleanupSession();
    revokeAudioUrl();
    const currentSessionId = sessionIdRef.current;

    setErrorMessage(null);
    setFeedback(null);
    setRecordingSeconds(0);
    maxPeakRef.current = 0;
    sumRmsRef.current = 0;
    frameCountRef.current = 0;
    voicedFramesRef.current = 0;
    hasAnalyserRef.current = false;
    activeDurationMsRef.current = 0;

    // Synchronous AudioContext unlock for iPadOS Safari
    const AudioCtxCtor = getAudioContextCtor();
    const preAudioCtx = AudioCtxCtor ? new AudioCtxCtor() : null;
    if (preAudioCtx && preAudioCtx.state === 'suspended') {
      void preAudioCtx.resume().catch(() => {});
    }

    try {
      const stream = await getMicrophoneStream();
      if (sessionIdRef.current !== currentSessionId) {
        stopMediaStream(stream);
        if (preAudioCtx && preAudioCtx.state !== 'closed') {
          void preAudioCtx.close().catch(() => {});
        }
        return;
      }

      streamRef.current = stream;

      if (preAudioCtx) {
        if (preAudioCtx.state === 'suspended') {
          await preAudioCtx.resume().catch(() => {});
        }
        audioCtxRef.current = preAudioCtx;
        const source = preAudioCtx.createMediaStreamSource(stream);
        const analyser = preAudioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        sourceRef.current = source;
        analyserRef.current = analyser;
        hasAnalyserRef.current = true;

        const timeData = new Uint8Array(analyser.fftSize);
        let lastFrameMs = 0;
        const sampleFrame = (now: number) => {
          if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') return;
          if (now - lastFrameMs >= 45) {
            lastFrameMs = now;
            analyser.getByteTimeDomainData(timeData);
            let sumSquares = 0;
            let peakFrame = 0;
            for (let i = 0; i < timeData.length; i += 1) {
              const norm = (timeData[i] - 128) / 128;
              const abs = Math.abs(norm);
              if (abs > peakFrame) peakFrame = abs;
              sumSquares += norm * norm;
            }
            const rms = Math.sqrt(sumSquares / timeData.length);
            if (peakFrame > maxPeakRef.current) maxPeakRef.current = peakFrame;
            sumRmsRef.current += rms;
            frameCountRef.current += 1;
            if (rms > 0.015 || peakFrame > 0.03) voicedFramesRef.current += 1;
          }
          rafRef.current = window.requestAnimationFrame(sampleFrame);
        };
        if (typeof window !== 'undefined') {
          rafRef.current = window.requestAnimationFrame(sampleFrame);
        }
      }

      const preferredMime = getPreferredRecorderMimeType();
      const recorder = createMediaRecorderSafe(stream, preferredMime);
      const chunks: BlobPart[] = [];
      let finalized = false;

      const finalizeAudio = async () => {
        if (finalized) return;
        finalized = true;
        finalizeFnRef.current = null;
        clearTimers();

        stopAnalyser();
        stopMediaStream(stream);
        if (streamRef.current === stream) streamRef.current = null;
        if (recorderRef.current === recorder) recorderRef.current = null;
        setIsRecording(false);
        setIsFinalizingTail(false);

        if (sessionIdRef.current !== currentSessionId) {
          setIsGrading(false);
          return;
        }

        const actualMime = recorder.mimeType || preferredMime || 'audio/mp4';
        const audioBlob = new Blob(chunks, { type: actualMime });

        if (audioBlob.size >= 120) {
          try {
            const url = URL.createObjectURL(audioBlob);
            userAudioUrlRef.current = url;
            setUserAudioUrl(url);
          } catch {
            // Ignore
          }
        }

        const avgRms = frameCountRef.current > 0 ? sumRmsRef.current / frameCountRef.current : 0;
        const durationMs =
          activeDurationMsRef.current > 0
            ? activeDurationMsRef.current
            : Date.now() - recordStartMsRef.current;

        const qualityCheck = evaluateAudioCaptureQuality({
          activeDurationMs: durationMs,
          maxPeak: maxPeakRef.current,
          avgRms,
          voicedFrames: voicedFramesRef.current,
          hasAnalyser: hasAnalyserRef.current,
          blobSizeBytes: audioBlob.size,
        });

        if (!qualityCheck.ok) {
          setIsGrading(false);
          setErrorMessage(
            qualityCheck.reason ||
              'Âm thanh quá ngắn hoặc hơi nhỏ — hãy đọc trọn âm cuối rồi thử lại.'
          );
          return;
        }

        setIsGrading(true);
        const controller = new AbortController();
        abortRef.current = controller;
        const timeoutId =
          typeof window !== 'undefined'
            ? window.setTimeout(() => controller.abort(), API_TIMEOUT_MS)
            : null;

        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          const supabase = getBrowserSupabaseClient();
          if (supabase) {
            const { data } = await supabase.auth.getSession();
            if (data.session?.access_token) {
              headers.Authorization = `Bearer ${data.session.access_token}`;
            }
          }

          const res = await fetch('/api/grade-pronunciation', {
            method: 'POST',
            headers,
            signal: controller.signal,
            body: JSON.stringify({
              mode: 'grade',
              audioBase64,
              mimeType: actualMime,
              targetSentence: cleanAudio,
              ...(cleanPinyin ? { targetPinyin: cleanPinyin } : {}),
            }),
          });

          const payload = (await res.json()) as Partial<PhoneticAnalysisResult> & {
            error?: string;
            quotaUsed?: number;
          };
          if (sessionIdRef.current !== currentSessionId) return;

          if (res.status === 429) {
            setErrorMessage(
              payload.error ||
                `Bạn đã dùng hết ${NDDV_DAILY_AI_LIMIT} lượt chấm AI hôm nay.`
            );
            setQuota((prev) => ({ ...prev, remaining: 0, used: prev.limit }));
            return;
          }

          if (!res.ok) {
            setErrorMessage(
              payload.error || 'Máy chủ AI đang bận, bạn đợi 3 giây rồi thử nói lại nhé.'
            );
            return;
          }

          if (!payload.heard_raw_pinyin || !payload.heard_raw_pinyin.trim()) {
            setErrorMessage(
              payload.mode_feedback ||
                'Chưa nghe rõ tiếng Trung — bạn hãy nói gần micro hơn rồi thử lại nhé.'
            );
            return;
          }

          const summary = formatConcisePronunciationFeedback(payload);
          setFeedback(summary);

          if (!isAdmin) {
            const updated = await recordSharedDailyAiQuotaUse(user?.id, payload.quotaUsed);
            setQuota(updated);
          }
        } catch (err) {
          const isTimeout =
            controller.signal.aborted ||
            (err instanceof DOMException && err.name === 'AbortError');
          setErrorMessage(
            isTimeout
              ? 'Kết nối chấm AI hơi chậm, bạn bấm "Tập nói lại" để thử lại nhé.'
              : 'Không thể kết nối máy chủ chấm phát âm lúc này.'
          );
        } finally {
          if (timeoutId !== null && typeof window !== 'undefined') {
            window.clearTimeout(timeoutId);
          }
          if (abortRef.current === controller) abortRef.current = null;
          setIsGrading(false);
        }
      };

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onerror = () => void finalizeAudio();
      recorder.onstop = () => void finalizeAudio();

      finalizeFnRef.current = finalizeAudio;
      recorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      setIsRecording(true);
      recorder.start(200);

      if (typeof window !== 'undefined') {
        timerRef.current = window.setInterval(() => {
          setRecordingSeconds((prev) => {
            const next = prev + 1;
            if (next >= MAX_RECORD_SECONDS) stopRecording();
            return next;
          });
        }, 1000);
      }
    } catch (err) {
      finalizeFnRef.current = null;
      stopAnalyser();
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      recorderRef.current = null;
      setIsRecording(false);
      setIsFinalizingTail(false);
      const errName = err instanceof Error ? err.name : '';
      setErrorMessage(
        errName === 'NotAllowedError' || errName === 'PermissionDeniedError'
          ? 'Quyền truy cập Micro bị từ chối. Vui lòng bật Micro trong cài đặt trình duyệt.'
          : `Không thể khởi động Micro (${err instanceof Error ? err.message : 'lỗi phần cứng'}).`
      );
    }
  }, [cleanAudio, cleanPinyin, cleanupSession, isAdmin, isFinalizingTail, isGrading, revokeAudioUrl, stopAnalyser, stopRecording, user?.id]);

  if (!cleanAudio) return null;

  const tag1x = `transcript-1x-${questionId}`;
  const tag075x = `transcript-075x-${questionId}`;
  const remainingDisplay = isAdmin ? quota.limit : quota.remaining;

  return (
    <div className="mt-3 rounded-xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-3.5 text-left dark:bg-[#171A21] sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {/* Left: Transcript Content */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              Nội dung câu vừa nghe
            </p>
            <span className="font-mono-tabular text-[11px] font-medium text-[var(--text-muted)]">
              · AI hôm nay: {remainingDisplay}/{quota.limit}
            </span>
          </div>

          {cleanPinyin && (
            <p className="text-sm font-medium leading-snug text-[#0F294A] dark:text-[#FAF8F5]/90">
              {cleanPinyin}
            </p>
          )}

          <p className="font-hanzi text-xl font-bold leading-relaxed text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
            {segments.map((seg, idx) =>
              seg.highlight ? (
                <mark
                  key={`${seg.text}-${idx}`}
                  className="rounded bg-[#D4AF37]/30 px-0.5 text-[#0F294A] dark:bg-[#D4AF37]/35 dark:text-[#FAF8F5]"
                >
                  {seg.text}
                </mark>
              ) : (
                <React.Fragment key={`${seg.text}-${idx}`}>{seg.text}</React.Fragment>
              )
            )}
          </p>

          {cleanMeaning && (
            <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              {cleanMeaning}
            </p>
          )}
        </div>

        {/* Right: Replay 1x, Slow 0.75x, Practice Speaking */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch lg:flex-row lg:items-center">
          <button
            type="button"
            onClick={() => speak(cleanAudio, { tag: tag1x, rate: 1.0 })}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              (ttsPlaying || ttsLoading) && ttsTag === tag1x
                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                : 'border-[#D4AF37]/65 bg-white text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#1E232E] dark:text-[#FAF8F5]'
            }`}
          >
            <SpeakerWaveIcon
              active={ttsPlaying && ttsTag === tag1x}
              loading={ttsLoading && ttsTag === tag1x}
              className="h-3.5 w-3.5 text-[#D4AF37]"
            />
            <span>Nghe lại (1×)</span>
          </button>

          <button
            type="button"
            onClick={() => speak(cleanAudio, { tag: tag075x, rate: 0.75 })}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              (ttsPlaying || ttsLoading) && ttsTag === tag075x
                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                : 'border-[#D4AF37]/65 bg-white text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#1E232E] dark:text-[#FAF8F5]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Chậm (0.75×)</span>
          </button>

          <button
            type="button"
            disabled={isGrading || isFinalizingTail}
            onClick={() => {
              if (isRecording) {
                stopRecording();
              } else {
                void startRecording();
              }
            }}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
              isRecording
                ? 'border-[#D97706] bg-[#D97706] text-white hover:bg-[#B45309]'
                : 'border-[#D4AF37] bg-[#0F294A] text-white hover:bg-[#0A1D36]'
            }`}
          >
            {isFinalizingTail ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                <span>Thu trọn âm cuối…</span>
              </>
            ) : isGrading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4AF37]" />
                <span>Đang chấm AI…</span>
              </>
            ) : isRecording ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                <span>Dừng ({formatClock(recordingSeconds)})</span>
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Tập nói lại</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Inline Recording Notice */}
      {isRecording && (
        <p className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-[#0D9488] dark:text-[#5EEAD4]">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#0D9488]" />
          <span>Đang thu âm — đọc theo câu mẫu rồi bấm Dừng (tự giữ thêm +0.4s âm cuối).</span>
        </p>
      )}

      {/* Friendly Error (Amber only, never bright red) */}
      {errorMessage && (
        <div
          role="status"
          className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#D97706]/50 bg-[#FFFBEB] px-3 py-2 text-xs font-medium text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Inline Speaking Score & 1–2 Line Feedback */}
      {feedback && (
        <div
          role="status"
          className={`mt-3 space-y-2 rounded-lg border p-3 ${
            feedback.passed
              ? 'border-[#0D9488]/45 bg-[#F0FDFA] dark:bg-[#0D9488]/15'
              : 'border-[#D97706]/45 bg-[#FFFBEB] dark:bg-[#2A2212]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Kết quả bài nói
            </span>
            <span
              className={`font-mono-tabular text-sm font-bold ${
                feedback.passed
                  ? 'text-[#0D9488] dark:text-[#5EEAD4]'
                  : 'text-[#D97706] dark:text-[#FCD34D]'
              }`}
            >
              {feedback.score}/100
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-black/30">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                feedback.passed ? 'bg-[#0D9488]' : 'bg-[#D97706]'
              }`}
              style={{ width: `${feedback.score}%` }}
            />
          </div>

          <div className="space-y-1 text-xs leading-relaxed text-[#0F294A] dark:text-[#FAF8F5]/90">
            {feedback.lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>

          {userAudioUrl && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                Giọng vừa thu:
              </span>
              <audio
                controls
                src={userAudioUrl}
                className="h-8 w-full max-w-[260px]"
                aria-label="Nghe lại giọng nói vừa thu"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
