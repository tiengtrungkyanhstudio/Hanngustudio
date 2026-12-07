'use client';

import React from 'react';
import { Gauge, Square, User } from 'lucide-react';
import { PLAYBACK_SPEED_OPTIONS, VOICE_GENDER_OPTIONS } from '@/lib/types';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';

interface PlaybackSpeedControlProps {
  compact?: boolean;
  variant?: 'default' | 'header';
}

export function PlaybackSpeedControl({
  compact = false,
  variant = 'default',
}: PlaybackSpeedControlProps) {
  const {
    voiceGender,
    setVoiceGender,
    playbackSpeed,
    setPlaybackSpeed,
    isLoading,
    isPlaying,
    isActive,
    stop,
  } = useBeijingTTS();

  if (variant === 'header') {
    return (
      <div
        role="region"
        aria-label="Thanh điều khiển Giọng đọc Bắc Kinh toàn trang"
        className="border-t border-[#D4AF37]/35 bg-[#0F294A] text-[#FAF8F5]"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 overflow-x-auto px-4 py-1.5 sm:px-6 lg:px-8 no-scrollbar">
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#D4AF37] whitespace-nowrap">
              <SpeakerWaveIcon active={isActive} loading={isLoading} className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Giọng đọc Bắc Kinh:</span>
              <span className="sm:hidden">Bắc Kinh:</span>
            </span>

            {/* Male / Female Beijing Toggle */}
            <div
              role="group"
              aria-label="Chọn giọng đọc Nam hoặc Nữ Bắc Kinh"
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/45 bg-[#0A1D36] p-0.5"
            >
              {VOICE_GENDER_OPTIONS.map((v) => {
                const active = voiceGender === v.value;
                return (
                  <button
                    key={v.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setVoiceGender(v.value)}
                    className={`inline-flex min-h-[28px] items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#D4AF37] text-[#0F294A] shadow-2xs'
                        : 'text-[#FAF8F5]/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* 4 Speed Options */}
            <div
              role="group"
              aria-label="Chọn tốc độ đọc tiếng Trung"
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/35 bg-[#0A1D36] p-0.5"
            >
              {PLAYBACK_SPEED_OPTIONS.map((opt) => {
                const active = playbackSpeed === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPlaybackSpeed(opt.value)}
                    className={`min-h-[28px] rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#FAF8F5] text-[#0F294A] shadow-2xs'
                        : 'text-[#FAF8F5]/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="font-mono-tabular">{opt.shortLabel}</span>
                    <span className="ml-1 hidden md:inline font-normal opacity-85">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {isActive && (
              <button
                type="button"
                onClick={stop}
                aria-label="Dừng phát âm thanh"
                className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-[#D4AF37] bg-[#D4AF37] px-2.5 py-0.5 text-[11px] font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] whitespace-nowrap cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>{isLoading ? 'Đang tải… Dừng' : 'Dừng đọc'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Chọn giọng đọc và tốc độ tiếng Trung chuẩn Bắc Kinh"
      className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-1.5 dark:bg-[#171A21]"
    >
      {/* Gender Selector */}
      <div
        role="group"
        aria-label="Giọng đọc Bắc Kinh"
        className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[var(--bg-surface)] p-0.5"
      >
        <span className="inline-flex items-center gap-1 px-2 text-[11px] font-semibold text-[#0F294A] dark:text-[#D4AF37] whitespace-nowrap">
          <User className="h-3.5 w-3.5 text-[#D4AF37]" />
          <span className={compact ? 'hidden sm:inline' : 'inline'}>Giọng:</span>
        </span>
        {VOICE_GENDER_OPTIONS.map((v) => {
          const active = voiceGender === v.value;
          return (
            <button
              key={v.value}
              type="button"
              aria-pressed={active}
              onClick={() => setVoiceGender(v.value)}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border border-[#D4AF37]/80 bg-[#0F294A] text-white shadow-xs'
                  : 'border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]'
              }`}
            >
              {compact ? v.shortLabel : v.label}
            </button>
          );
        })}
      </div>

      {/* 4 Speed Options */}
      <div
        role="group"
        aria-label="Tốc độ đọc tiếng Trung"
        className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[var(--bg-surface)] p-0.5"
      >
        <span
          className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap shrink-0"
          title="Tốc độ phát âm Bắc Kinh đồng bộ toàn trang"
        >
          <Gauge className="h-3.5 w-3.5 text-[#D4AF37]" />
          <span className={compact ? 'hidden sm:inline' : 'inline'}>Tốc độ:</span>
        </span>

        {PLAYBACK_SPEED_OPTIONS.map((opt) => {
          const active = playbackSpeed === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => setPlaybackSpeed(opt.value)}
              title={`${opt.shortLabel} ${opt.label}`}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border border-[#D4AF37]/80 bg-[#0F294A] text-white shadow-xs'
                  : 'border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]'
              }`}
            >
              <span className="font-mono-tabular">{opt.shortLabel}</span>
              <span
                className={
                  compact
                    ? 'ml-1 hidden sm:inline font-normal opacity-90'
                    : 'ml-1 font-normal opacity-90'
                }
              >
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Playback Wave + Stop Button */}
      {isActive && (
        <button
          type="button"
          onClick={stop}
          aria-label="Dừng đọc âm thanh"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <SpeakerWaveIcon
            active={isPlaying || isLoading}
            loading={isLoading}
            className="h-3.5 w-3.5 text-[#D4AF37]"
          />
          <Square className="h-3 w-3 fill-current text-[#D4AF37]" />
          <span>{isLoading ? 'Đang tải… Dừng' : 'Dừng đọc'}</span>
        </button>
      )}
    </div>
  );
}

export const BeijingVoiceControl = PlaybackSpeedControl;
