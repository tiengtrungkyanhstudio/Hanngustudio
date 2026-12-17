'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Mic, Volume2 } from 'lucide-react';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import type {
  HeardToneDirection,
  PhoneticAnalysisResult,
  SyllablePhoneticAnalysis,
} from '@/lib/phoneticAnalysisTypes';

interface SpeakFnOptions {
  rate?: number;
  tag?: string;
}

interface PhoneticAnalysisCardProps {
  targetSentence: string;
  targetPinyin: string;
  result: PhoneticAnalysisResult;
  speak: (text: string, options?: SpeakFnOptions) => void;
  ttsLoading: boolean;
  ttsPlaying: boolean;
  activeTag: string | null;
  onRetryRecord?: () => void;
  disableRetry?: boolean;
}

function getTargetToneSvgPath(tone: 1 | 2 | 3 | 4 | 5): string {
  switch (tone) {
    case 1:
      return 'M6 8 L58 8';
    case 2:
      return 'M6 22 Q30 18 58 6';
    case 3:
      return 'M6 16 Q26 27 58 12';
    case 4:
      return 'M6 6 L58 25';
    default:
      return 'M18 16 L46 18';
  }
}

function getHeardDirectionSvgPath(dir: HeardToneDirection): string {
  switch (dir) {
    case 'ngang':
      return 'M6 11 L58 11';
    case 'đi lên':
      return 'M6 24 Q32 20 58 9';
    case 'trầm xuống':
      return 'M6 18 Q30 27 58 23';
    case 'rơi mạnh':
      return 'M6 8 L58 26';
    default:
      return 'M12 18 L52 18';
  }
}

function MiniToneContourSvg({
  targetTone,
  heardDirection,
}: {
  targetTone: 1 | 2 | 3 | 4 | 5;
  heardDirection: HeardToneDirection;
}) {
  const targetPath = getTargetToneSvgPath(targetTone);
  const heardPath = getHeardDirectionSvgPath(heardDirection);
  const isUnknown = heardDirection === 'không rõ';

  return (
    <svg
      viewBox="0 0 64 30"
      className="h-7 w-16 rounded-md border border-[#D4AF37]/30 bg-[#FAF8F5]"
      role="img"
      aria-label={`Đường cao độ thanh ${targetTone === 5 ? 'nhẹ' : targetTone}, giọng đọc ${heardDirection}`}
    >
      <line x1="2" y1="15" x2="62" y2="15" stroke="#0F294A" strokeOpacity="0.12" strokeDasharray="2 2" />
      <path
        d={targetPath}
        fill="none"
        stroke="#0F294A"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={heardPath}
        fill="none"
        stroke="#D97706"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={isUnknown ? '3 3' : undefined}
      />
    </svg>
  );
}

function miniLabelClass(status: 'ok' | 'warn'): string {
  return status === 'ok'
    ? 'text-[#0F766E] dark:text-[#5EEAD4]'
    : 'text-[#B45309] dark:text-[#FCD34D]';
}

export function PhoneticAnalysisCard({
  targetSentence,
  targetPinyin,
  result,
  speak,
  ttsLoading,
  ttsPlaying,
  activeTag,
  onRetryRecord,
  disableRetry = false,
}: PhoneticAnalysisCardProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    const firstIssue = result.syllables.findIndex(
      (s) => s.initial_status === 'warn' || s.final_status === 'warn' || s.tone_status === 'warn'
    );
    setSelectedIdx(firstIssue >= 0 ? firstIssue : result.syllables.length > 0 ? 0 : null);
  }, [result]);

  const selectedSyllable: SyllablePhoneticAnalysis | null =
    selectedIdx !== null ? result.syllables[selectedIdx] ?? null : null;

  const isGoodScore = result.overall_score >= 80;
  const nasalIsWarning =
    result.final_nasal_check !== 'không áp dụng' && result.final_nasal_check !== 'đạt';

  return (
    <div className="space-y-4 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-4 sm:p-5">
      {/* 1. So sánh trực diện + Điểm số */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 font-mono-tabular ${
              isGoodScore
                ? 'border-[#0D9488] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]'
                : 'border-[#D97706] bg-[#FFFBEB] text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]'
            }`}
          >
            <span className="text-xl font-bold leading-none">{result.overall_score}</span>
            <span className="mt-0.5 text-[10px] font-bold">/ 100</span>
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <span className="text-[var(--text-muted)]">
                Mục tiêu:{' '}
                <strong className="font-hanzi text-base text-[#0F294A] dark:text-[#FAF8F5]">
                  {targetSentence}
                </strong>{' '}
                {targetPinyin && (
                  <strong className="text-[#0F294A] dark:text-[#D4AF37]">({targetPinyin})</strong>
                )}
              </span>

              <span className="text-[var(--text-muted)]" aria-hidden="true">
                ·
              </span>

              <span className="text-[var(--text-muted)]">
                Máy nghe được:{' '}
                <strong
                  className={
                    isGoodScore
                      ? 'text-[#0D9488] dark:text-[#5EEAD4]'
                      : 'text-[#D97706] dark:text-[#FCD34D]'
                  }
                >
                  {result.heard_raw_pinyin}
                </strong>
              </span>
            </div>

            {result.heard_hanzi_note && (
              <p className="text-xs font-medium text-[var(--text-ink)]">
                {result.heard_hanzi_note}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              {result.final_nasal_check !== 'không áp dụng' && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 ${
                    nasalIsWarning
                      ? 'border-[#D97706]/55 bg-[#FFFBEB] text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]'
                      : 'border-[#0D9488]/45 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]'
                  }`}
                >
                  {nasalIsWarning ? (
                    <AlertTriangle className="h-3 w-3" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                  <span>Âm mũi cuối: {result.final_nasal_check}</span>
                </span>
              )}

              <span className="text-[var(--text-muted)] font-normal">{result.mode_feedback}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Từng âm tiết kèm SVG cao độ thanh điệu + 3 nhãn mini */}
      {result.syllables.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-[var(--text-muted)]">
              Chạm từng âm tiết để nghe mẫu chậm (0.75x):
            </span>
            <div className="flex flex-wrap items-center gap-3 font-semibold text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 rounded-full bg-[#0F294A]" />
                <span>Chuẩn</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 rounded-full bg-[#D97706]" />
                <span>Giọng bạn</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
            {result.syllables.map((syl, idx) => {
              const allOk =
                syl.initial_status === 'ok' &&
                syl.final_status === 'ok' &&
                syl.tone_status === 'ok';
              const isSelected = selectedIdx === idx;
              const diffPinyin =
                syl.heard_pinyin &&
                syl.heard_pinyin.toLowerCase() !== syl.target_pinyin.toLowerCase();

              return (
                <button
                  key={`${syl.char}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedIdx(idx);
                    speak(syl.char, { tag: `pa-syl-${idx}`, rate: 0.75 });
                  }}
                  className={`flex flex-col gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    allOk
                      ? 'border-[#0D9488]/45 bg-[#F0FDFA]/65 dark:bg-[#0D9488]/10'
                      : 'border-[#D97706]/55 bg-[#FFFBEB]/70 dark:bg-[#2A2212]/70'
                  } ${isSelected ? 'ring-2 ring-[#D4AF37]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="font-hanzi text-2xl font-bold leading-none text-[#0F294A] dark:text-[#FAF8F5]">
                        {syl.char}
                      </span>
                      <span className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                        {syl.target_pinyin}
                      </span>
                      {diffPinyin && (
                        <span className="truncate text-[11px] font-semibold text-[#D97706] dark:text-[#FCD34D]">
                          → {syl.heard_pinyin}
                        </span>
                      )}
                    </div>

                    <MiniToneContourSvg
                      targetTone={syl.target_tone}
                      heardDirection={syl.heard_tone_direction}
                    />
                  </div>

                  {/* 3 nhãn mini: Âm đầu · Vần/Đuôi mũi · Thanh điệu */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold">
                    <span className={miniLabelClass(syl.initial_status)}>
                      {syl.initial_status === 'ok' ? '✓' : '•'} Âm đầu
                    </span>
                    <span className={miniLabelClass(syl.final_status)}>
                      {syl.final_status === 'ok' ? '✓' : '•'} Vần/Đuôi mũi
                    </span>
                    <span className={miniLabelClass(syl.tone_status)}>
                      {syl.tone_status === 'ok' ? '✓' : '•'} Thanh điệu
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Ghi chú chi tiết của âm tiết đang chọn */}
      {selectedSyllable && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#FAF8F5] px-3.5 py-2.5 text-xs dark:bg-[#1E222B]">
          <p className="min-w-0 flex-1 text-[var(--text-ink)]">
            <strong className="font-hanzi text-sm text-[#0F294A] dark:text-[#D4AF37]">
              {selectedSyllable.char} ({selectedSyllable.target_pinyin})
            </strong>
            : <span>{selectedSyllable.issue_summary}</span>
          </p>
          <button
            type="button"
            onClick={() =>
              speak(selectedSyllable.char, { tag: 'pa-syl-focus', rate: 0.75 })
            }
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Nghe 0.75x</span>
          </button>
        </div>
      )}

      {/* 3. Mẹo đặt lưỡi / môi / giữ hơi mũi */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[#FAF8F5] p-3.5 text-xs leading-relaxed text-[var(--text-ink)] dark:bg-[#1E222B]">
        <strong className="text-[#0F294A] dark:text-[#D4AF37]">
          Mẹo đặt lưỡi / khẩu hình:
        </strong>{' '}
        <span>{result.mouth_tongue_tip}</span>
      </div>

      {/* 4. Thanh "Luyện phân biệt ngay" khi phát hiện nhầm cặp gần âm */}
      {result.confused_pair && (
        <div className="space-y-2.5 rounded-xl border border-[#D4AF37] bg-[#FAF8F5] p-4 dark:bg-[#1E222B]">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              Luyện phân biệt ngay
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-ink)]">
              {result.confused_pair.contrast_tip}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                speak(result.confused_pair!.confused_hanzi, {
                  tag: 'pair-confused-075',
                  rate: 0.75,
                })
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D97706]/60 bg-[#FFFBEB] px-3.5 py-1.5 text-xs font-bold text-[#B45309] hover:border-[#D97706] dark:bg-[#2A2212] dark:text-[#FCD34D] cursor-pointer"
            >
              <SpeakerWaveIcon
                active={ttsPlaying && activeTag === 'pair-confused-075'}
                loading={ttsLoading && activeTag === 'pair-confused-075'}
                className="h-4 w-4"
              />
              <span>
                {result.confused_pair.confused_hanzi} {result.confused_pair.confused_pinyin} (0.75x)
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                speak(result.confused_pair!.target_hanzi, {
                  tag: 'pair-target-075',
                  rate: 0.75,
                })
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0D9488]/60 bg-[#F0FDFA] px-3.5 py-1.5 text-xs font-bold text-[#0F766E] hover:border-[#0D9488] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
            >
              <SpeakerWaveIcon
                active={ttsPlaying && activeTag === 'pair-target-075'}
                loading={ttsLoading && activeTag === 'pair-target-075'}
                className="h-4 w-4"
              />
              <span>
                {result.confused_pair.target_hanzi} {result.confused_pair.target_pinyin} (0.75x)
              </span>
            </button>

            {onRetryRecord && (
              <button
                type="button"
                disabled={disableRetry}
                onClick={onRetryRecord}
                className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer"
              >
                <Mic className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Đọc lại ngay</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
