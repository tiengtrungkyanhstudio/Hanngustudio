'use client';

import React from 'react';
import { Gauge } from 'lucide-react';
import { PLAYBACK_SPEED_OPTIONS } from '@/lib/types';
import { useSiteSettings } from '@/components/SiteSettingsProvider';

interface PlaybackSpeedControlProps {
  compact?: boolean;
}

export function PlaybackSpeedControl({ compact = false }: PlaybackSpeedControlProps) {
  const { playbackSpeed, setPlaybackSpeed } = useSiteSettings();

  return (
    <div
      role="group"
      aria-label="Chọn tốc độ đọc tiếng Trung"
      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
    >
      <span
        className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap shrink-0"
        title="Tốc độ phát âm đồng bộ toàn trang"
      >
        <Gauge className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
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
            title={`${opt.shortLabel} (${opt.label})`}
            className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
            }`}
          >
            <span className="font-mono-tabular">{opt.shortLabel}</span>
            {!compact && <span className="ml-1 font-normal opacity-90">({opt.label})</span>}
          </button>
        );
      })}
    </div>
  );
}
