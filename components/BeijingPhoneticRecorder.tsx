'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Mic,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import { PhoneticAnalysisCard } from '@/components/PhoneticAnalysisCard';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import {
  RECORD_TAIL_BUFFER_MS,
  evaluateAudioCaptureQuality,
  type PhoneticAnalysisResult,
} from '@/lib/phoneticAnalysisTypes';
import {
  getNumberedTonePinyin,
  getToneMarkedPinyin,
} from '@/lib/pronunciationGrader';

export interface BeijingPhoneticRecorderProps {
  targetSentence: string;
  targetPinyin?: string;
  meaning?: string;
  compact?: boolean;
  autoFocus?: boolean;
  onEvaluated?: (result: PhoneticAnalysisResult) => void;
}

const PREFERRED_AUDIO_MIME_TYPES = [
  'audio/mp4',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
] as const;

const MAX_RECORD_SECONDS = 30;
const API_TIMEOUT_MS = 18000;
const WAVEFORM_BARS_COUNT = 28;
const PITCH_POINTS_COUNT = 28;

const INITIAL_BARS = Array.from({ length: WAVEFORM_BARS_COUNT }, () => 3);
const INITIAL_PITCH = Array.from({ length: PITCH_POINTS_COUNT }, () => 48);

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
      // Check next candidate
    }
  }
  return '';
}

function createMediaRecorderSafe(stream: MediaStream, preferredMime: string): MediaRecorder {
  const options: MediaRecorderOptions = { audioBitsPerSecond: 32000 };
  if (preferredMime) {
    options.mimeType = preferredMime;
  }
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
    if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
      throw err;
    }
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
        // Ignore track stop errors
      }
    });
  } catch {
    // Ignore stream track errors
  }
}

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

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function BeijingPhoneticRecorder({
  targetSentence,
  targetPinyin,
  meaning,
  compact = false,
  autoFocus = false,
  onEvaluated,
}: BeijingPhoneticRecorderProps) {
  const {
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    activeTag,
    speak,
    stop: stopTTS,
  } = useBeijingTTS();

  const cleanTarget = targetSentence.trim();
  const displayPinyin = useMemo(
    () => (targetPinyin?.trim() ? targetPinyin.trim() : getToneMarkedPinyin(cleanTarget)),
    [cleanTarget, targetPinyin]
  );
  const numberedPinyin = useMemo(
    () => getNumberedTonePinyin(cleanTarget),
    [cleanTarget]
  );

  const [isRecording, setIsRecording] = useState(false);
  const [isFinalizingTail, setIsFinalizingTail] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [waveformBars, setWaveformBars] = useState<number[]>(INITIAL_BARS);
  const [pitchContour, setPitchContour] = useState<number[]>(INITIAL_PITCH);
  const [userAudioUrl, setUserAudioUrl] = useState<string | null>(null);
  const [gradeResult, setGradeResult] = useState<PhoneticAnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recordBtnRef = useRef<HTMLButtonElement | null>(null);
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

  // Telemetry Web Audio API kiểm tra chất lượng thu âm (không gửi lên AI nếu <0.45s hoặc im lặng)
  const recordStartMsRef = useRef<number>(0);
  const activeDurationMsRef = useRef<number>(0);
  const maxPeakRef = useRef<number>(0);
  const sumRmsRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);
  const voicedFramesRef = useRef<number>(0);
  const hasAnalyserRef = useRef<boolean>(false);

  const revokeAudioUrl = useCallback(() => {
    if (userAudioUrlRef.current) {
      try {
        URL.revokeObjectURL(userAudioUrlRef.current);
      } catch {
        // Ignore revoke failure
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
    setWaveformBars(INITIAL_BARS);
    setPitchContour(INITIAL_PITCH);
  }, [clearTimers, stopAnalyser]);

  useEffect(() => {
    cleanupSession();
    revokeAudioUrl();
    setGradeResult(null);
    setErrorMessage(null);
    setRecordingSeconds(0);
    if (autoFocus && recordBtnRef.current) {
      recordBtnRef.current.focus();
    }
  }, [autoFocus, cleanTarget, cleanupSession, revokeAudioUrl]);

  useEffect(() => {
    return () => {
      cleanupSession();
      revokeAudioUrl();
      stopTTS();
    };
  }, [cleanupSession, revokeAudioUrl, stopTTS]);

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

    // Đệm thu âm cuối +400ms để tuyệt đối không cắt mất âm mũi cuối -n, -ng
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
    if (isGrading || isFinalizingTail) return;
    if (!cleanTarget) {
      setErrorMessage('Chưa có câu chữ Hán để luyện đọc.');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMessage(
        'Trình duyệt hiện tại chưa hỗ trợ thu âm trực tiếp. Vui lòng mở bằng Safari (iPad/iPhone) hoặc Chrome phiên bản mới.'
      );
      return;
    }

    stopTTS();
    cleanupSession();
    revokeAudioUrl();

    const currentSessionId = sessionIdRef.current;
    setErrorMessage(null);
    setGradeResult(null);
    setRecordingSeconds(0);
    setWaveformBars(INITIAL_BARS);
    setPitchContour(INITIAL_PITCH);

    maxPeakRef.current = 0;
    sumRmsRef.current = 0;
    frameCountRef.current = 0;
    voicedFramesRef.current = 0;
    hasAnalyserRef.current = false;
    activeDurationMsRef.current = 0;

    // Synchronous AudioContext unlock inside user click gesture (iPadOS Safari requirement)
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
        const freqData = new Uint8Array(analyser.frequencyBinCount);
        let lastFrameMs = 0;

        const drawFrame = (now: number) => {
          if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') return;
          if (now - lastFrameMs >= 45) {
            lastFrameMs = now;
            analyser.getByteTimeDomainData(timeData);
            analyser.getByteFrequencyData(freqData);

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
            if (rms > 0.015 || peakFrame > 0.03) {
              voicedFramesRef.current += 1;
            }

            const step = Math.max(1, Math.floor(timeData.length / WAVEFORM_BARS_COUNT));
            const nextBars: number[] = [];
            for (let b = 0; b < WAVEFORM_BARS_COUNT; b += 1) {
              const amp = Math.abs((timeData[b * step] ?? 128) - 128) / 128;
              nextBars.push(Math.max(3, Math.min(30, Math.round(amp * 76) + 3)));
            }
            setWaveformBars(nextBars);

            let weightedFreq = 0;
            let totalMag = 0;
            for (let k = 2; k < Math.min(30, freqData.length); k += 1) {
              const mag = freqData[k];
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
            setPitchContour((prev) => [...prev.slice(1), yPitch]);
          }
          rafRef.current = window.requestAnimationFrame(drawFrame);
        };
        if (typeof window !== 'undefined') {
          rafRef.current = window.requestAnimationFrame(drawFrame);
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
        if (streamRef.current === stream) {
          streamRef.current = null;
        }
        if (recorderRef.current === recorder) {
          recorderRef.current = null;
        }
        setIsRecording(false);
        setIsFinalizingTail(false);
        setWaveformBars(INITIAL_BARS);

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
            // Ignore objectURL error
          }
        }

        const avgRms =
          frameCountRef.current > 0 ? sumRmsRef.current / frameCountRef.current : 0;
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
              'Âm thanh quá ngắn hoặc hơi nhỏ — hãy giữ nút và đọc trọn âm cuối rồi thử lại.'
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
          const response = await fetch('/api/grade-pronunciation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              mode: 'grade',
              audioBase64,
              mimeType: actualMime,
              targetSentence: cleanTarget,
              targetPinyin: displayPinyin || numberedPinyin,
            }),
          });

          const payload = (await response.json()) as Partial<PhoneticAnalysisResult> & {
            error?: string;
          };
          if (sessionIdRef.current !== currentSessionId) return;

          if (!response.ok) {
            setErrorMessage(
              payload.error ||
                'Máy chủ AI đang bận, bạn đợi 3 giây rồi bấm "Thu âm lại ngay" nhé.'
            );
            return;
          }

          if (!payload.heard_raw_pinyin || !payload.heard_raw_pinyin.trim()) {
            setErrorMessage(
              payload.mode_feedback ||
                'Đã thu âm nhưng chưa nghe rõ tiếng Trung. Bạn hãy bấm nghe lại giọng của bạn hoặc thử thu âm gần micro hơn.'
            );
            return;
          }

          const normalizedResult: PhoneticAnalysisResult = {
            heard_raw_pinyin: payload.heard_raw_pinyin.trim(),
            heard_hanzi_note: payload.heard_hanzi_note?.trim() || '',
            final_nasal_check: payload.final_nasal_check || 'không áp dụng',
            overall_score: Math.max(0, Math.min(100, Math.round(Number(payload.overall_score) || 0))),
            mode_feedback: payload.mode_feedback?.trim() || '',
            syllables: Array.isArray(payload.syllables) ? payload.syllables : [],
            mouth_tongue_tip:
              payload.mouth_tongue_tip?.trim() ||
              'Giữ hơi ổn định và phát âm trọn vẹn âm cuối trước khi ngừng hơi.',
            confused_pair: payload.confused_pair ?? null,
            analysis_mode: payload.analysis_mode ?? 'word',
            spokenText: payload.spokenText?.trim() || payload.heard_raw_pinyin.trim(),
            score: Math.max(0, Math.min(100, Math.round(Number(payload.overall_score) || 0))),
            charResults: Array.isArray(payload.charResults) ? payload.charResults : [],
            feedback: payload.mouth_tongue_tip?.trim() || '',
          };
          setGradeResult(normalizedResult);
          onEvaluated?.(normalizedResult);
        } catch (err) {
          const isTimeout =
            controller.signal.aborted ||
            (err instanceof DOMException && err.name === 'AbortError');
          setErrorMessage(
            isTimeout
              ? 'Kết nối phân tích hơi chậm, bạn hãy bấm "Thu âm lại ngay" để thử lại nhé.'
              : 'Không thể kết nối máy chủ phân tích ngữ âm lúc này.'
          );
        } finally {
          if (timeoutId !== null && typeof window !== 'undefined') {
            window.clearTimeout(timeoutId);
          }
          if (abortRef.current === controller) {
            abortRef.current = null;
          }
          setIsGrading(false);
        }
      };

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };
      recorder.onerror = () => {
        void finalizeAudio();
      };
      recorder.onstop = () => {
        void finalizeAudio();
      };

      finalizeFnRef.current = finalizeAudio;
      recorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      setIsRecording(true);
      recorder.start(200);

      if (typeof window !== 'undefined') {
        timerRef.current = window.setInterval(() => {
          setRecordingSeconds((prev) => {
            const next = prev + 1;
            if (next >= MAX_RECORD_SECONDS) {
              stopRecording();
            }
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
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorMessage(
          'Quyền truy cập Micro bị từ chối. Vui lòng bật quyền Micro cho trình duyệt trong Cài đặt.'
        );
      } else {
        setErrorMessage(
          `Không thể khởi động Micro (${err instanceof Error ? err.message : 'lỗi phần cứng'}).`
        );
      }
    }
  }, [
    cleanTarget,
    cleanupSession,
    displayPinyin,
    isFinalizingTail,
    isGrading,
    numberedPinyin,
    revokeAudioUrl,
    stopAnalyser,
    stopRecording,
    stopTTS,
  ]);

  const pitchPolylinePoints = useMemo(() => {
    const stepX = 320 / (PITCH_POINTS_COUNT - 1);
    return pitchContour.map((y, idx) => `${(idx * stepX).toFixed(1)},${y}`).join(' ');
  }, [pitchContour]);

  return (
    <div
      className={`space-y-4 rounded-2xl border border-[#D4AF37]/65 bg-[#FAF8F5] dark:bg-[#171A21] ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      {/* Header + Target Phrase */}
      <div className="flex flex-col gap-3 border-b border-[#D4AF37]/30 pb-3.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
            AI Phân Tích Luyện Đọc &amp; Chấm Ngữ Âm Chuẩn Bắc Kinh
          </p>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-hanzi text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
              {cleanTarget}
            </span>
            {displayPinyin && (
              <span className="text-sm font-bold text-[#B45309] dark:text-[#D4AF37] sm:text-base">
                {displayPinyin}
              </span>
            )}
          </div>
          {meaning && (
            <p className="text-xs text-[var(--text-muted)]">{meaning}</p>
          )}
        </div>

        {/* Sample Audio 1.0x & 0.75x */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => speak(cleanTarget, { tag: 'phonetic-sample-1x', rate: 1.0 })}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
              (ttsPlaying || ttsLoading) && activeTag === 'phonetic-sample-1x'
                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                : 'border-[#D4AF37]/75 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
            }`}
          >
            <SpeakerWaveIcon
              active={ttsPlaying && activeTag === 'phonetic-sample-1x'}
              loading={ttsLoading && activeTag === 'phonetic-sample-1x'}
              className="h-4 w-4 text-[#D4AF37]"
            />
            <span>Nghe mẫu 1.0x</span>
          </button>

          <button
            type="button"
            onClick={() => speak(cleanTarget, { tag: 'phonetic-sample-075', rate: 0.75 })}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
              (ttsPlaying || ttsLoading) && activeTag === 'phonetic-sample-075'
                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                : 'border-[#D4AF37]/75 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
            }`}
          >
            <Volume2 className="h-4 w-4 text-[#D4AF37]" />
            <span>Chậm 0.75x</span>
          </button>
        </div>
      </div>

      {/* Primary Recording Action + Side-by-Side Playback */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          ref={recordBtnRef}
          type="button"
          disabled={isGrading || isFinalizingTail}
          onClick={() => {
            if (isRecording) {
              stopRecording();
            } else {
              void startRecording();
            }
          }}
          className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
            isRecording
              ? 'border-[#D97706] bg-[#D97706] text-white hover:bg-[#B45309]'
              : 'border-[#D4AF37] bg-[#0F294A] text-white hover:bg-[#0A1D36]'
          }`}
        >
          {isFinalizingTail ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-white" />
              <span>Đang thu trọn âm cuối (+0.4s)...</span>
            </>
          ) : isGrading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
              <span>AI đang nghe &amp; chấm ngữ âm 2 bước...</span>
            </>
          ) : isRecording ? (
            <>
              <Square className="h-4 w-4 fill-current" />
              <span>Dừng &amp; Chấm ngay ({formatClock(recordingSeconds)})</span>
            </>
          ) : gradeResult ? (
            <>
              <RotateCcw className="h-4 w-4 text-[#D4AF37]" />
              <span>Thu âm lại ngay</span>
            </>
          ) : (
            <>
              <Mic className="h-4 w-4 text-[#D4AF37]" />
              <span>Bấm để đọc &amp; Chấm ngữ âm</span>
            </>
          )}
        </button>

        {userAudioUrl && (
          <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-surface)] px-3 py-1.5">
            <span className="shrink-0 text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
              Nghe lại giọng của bạn:
            </span>
            <audio
              controls
              src={userAudioUrl}
              className="h-9 w-full min-w-[160px]"
              aria-label="Nghe lại giọng thu âm của bạn để đối chiếu với giọng mẫu Bắc Kinh"
            />
          </div>
        )}
      </div>

      {/* Live Waveform & Tone Pitch Contour Visualizer while recording */}
      {isRecording && (
        <div
          role="status"
          className="space-y-2 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] p-3.5"
        >
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-2 text-[#0D9488] dark:text-[#5EEAD4]">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#0D9488]" />
              <span>Đang thu âm — giữ nhịp đọc hết âm cuối (-n, -ng)</span>
            </span>
            <span className="font-mono-tabular font-bold text-[#0F294A] dark:text-[#D4AF37]">
              {formatClock(recordingSeconds)} / {formatClock(MAX_RECORD_SECONDS)}
            </span>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#D4AF37]/35 bg-[#FAF8F5] px-2 py-1.5 dark:bg-[#0F1115]">
            <svg
              viewBox="0 0 320 64"
              className="h-16 w-full"
              role="img"
              aria-label="Biểu đồ sóng âm và đường thanh điệu giọng nói trực tiếp"
            >
              <line x1="0" y1="16" x2="320" y2="16" stroke="#D4AF37" strokeOpacity="0.22" strokeDasharray="3 3" />
              <line x1="0" y1="32" x2="320" y2="32" stroke="#D4AF37" strokeOpacity="0.22" strokeDasharray="3 3" />
              <line x1="0" y1="48" x2="320" y2="48" stroke="#D4AF37" strokeOpacity="0.22" strokeDasharray="3 3" />

              {waveformBars.map((h, i) => {
                const x = i * (320 / WAVEFORM_BARS_COUNT) + 3;
                const y = 32 - h;
                return (
                  <rect
                    key={i}
                    x={x}
                    y={y}
                    width="6"
                    height={h * 2}
                    rx="3"
                    fill="#0F294A"
                    fillOpacity="0.78"
                  />
                );
              })}

              <polyline
                fill="none"
                stroke="#D4AF37"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={pitchPolylinePoints}
              />
            </svg>
          </div>
        </div>
      )}

      {/* Friendly Error Message (Amber - ZERO bright red) */}
      {errorMessage && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-[#D97706]/50 bg-[#FFFBEB] p-3.5 text-xs font-medium text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Upgraded 2-Step Phonetic Analysis Card */}
      {gradeResult && (
        <PhoneticAnalysisCard
          targetSentence={cleanTarget}
          targetPinyin={displayPinyin}
          result={gradeResult}
          speak={speak}
          ttsLoading={ttsLoading}
          ttsPlaying={ttsPlaying}
          activeTag={activeTag}
          onRetryRecord={() => void startRecording()}
          disableRetry={isGrading || isRecording || isFinalizingTail}
        />
      )}
    </div>
  );
}
