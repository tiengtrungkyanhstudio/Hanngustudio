'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { sanitizeMediaUrl, type VocabItem } from '@/lib/types';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';

interface VocabTableProps {
  vocabList: VocabItem[];
  compact?: boolean;
}

export function VocabTable({ vocabList, compact = false }: VocabTableProps) {
  const { playbackSpeed, playVocab, isActive, isLoading, isPlaying, activeTag } = useBeijingTTS();
  const [hidePinyin, setHidePinyin] = useState(false);
  const [hideMeaning, setHideMeaning] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handlePlayVocab = (item: VocabItem, idx: number) => {
    playVocab({
      hanzi: item.hanzi,
      audioUrl: item.audio_url,
      rate: playbackSpeed,
      tag: `vocab-${idx}-${item.hanzi}`,
      audioRef,
    });
  };

  if (vocabList.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-muted)]">
        Bài học này chưa có danh sách từ vựng.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
      <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-ink)]">
              Bảng từ vựng ({vocabList.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Bấm biểu tượng loa để nghe phát âm chuẩn Bắc Kinh (zh-CN)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHidePinyin((prev) => !prev)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                hidePinyin
                  ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {hidePinyin ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>{hidePinyin ? 'Hiện Pinyin' : 'Ẩn Pinyin'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHideMeaning((prev) => !prev)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                hideMeaning
                  ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {hideMeaning ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>{hideMeaning ? 'Hiện nghĩa' : 'Ẩn nghĩa'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)]/60 pt-2.5">
          <PlaybackSpeedControl compact={compact} />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-muted)]">
              <th className="w-10 px-3 py-2.5 text-center">#</th>
              <th className="px-3 py-2.5">Chữ Hán</th>
              <th className="px-3 py-2.5">Pinyin</th>
              <th className="px-3 py-2.5">Nghĩa tiếng Việt</th>
              <th className="w-14 px-3 py-2.5 text-right">Nghe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
            {vocabList.map((item, idx) => {
              const safeImageUrl = sanitizeMediaUrl(item.image_url);
              const showImage = Boolean(safeImageUrl && !failedImages[idx]);
              const rowTag = `vocab-${idx}-${item.hanzi}`;
              const isRowActive = isActive && activeTag === rowTag;

              return (
                <tr
                  key={`${item.hanzi}-${idx}`}
                  className="transition-colors hover:bg-[var(--bg-canvas)]"
                >
                  <td className="px-3 py-3 text-center font-mono-tabular text-xs text-[var(--text-muted)]">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2.5">
                      {showImage && (
                        <img
                          src={safeImageUrl}
                          alt={`Minh họa ${item.hanzi}`}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [idx]: true }))
                          }
                          className={`rounded-lg border border-[var(--border-hairline)] object-cover shrink-0 ${
                            compact ? 'h-9 w-9' : 'h-11 w-11'
                          }`}
                        />
                      )}
                      <span
                        className={`font-hanzi font-semibold text-[var(--text-ink)] ${
                          compact ? 'text-lg' : 'text-xl'
                        }`}
                      >
                        {item.hanzi}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 font-medium text-[var(--accent-seal)]">
                    {hidePinyin ? (
                      <span className="select-none text-xs text-[var(--text-muted)]/60">•••••</span>
                    ) : (
                      item.pinyin
                    )}
                  </td>
                  <td className="px-3 py-3 text-[var(--text-ink)]/90">
                    {hideMeaning ? (
                      <span className="select-none text-xs text-[var(--text-muted)]/60">•••••</span>
                    ) : (
                      item.meaning
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => handlePlayVocab(item, idx)}
                      aria-label={`Nghe phát âm ${item.hanzi}`}
                      title={
                        item.audio_url
                          ? `Nghe file âm thanh ${item.hanzi}`
                          : `Đọc phát âm ${item.hanzi}`
                      }
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        isRowActive
                          ? 'bg-[#0F294A] text-[#D4AF37]'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[#0F294A] dark:hover:text-[#D4AF37]'
                      }`}
                    >
                      <SpeakerWaveIcon
                        active={isPlaying && activeTag === rowTag}
                        loading={isLoading && activeTag === rowTag}
                        className="h-4 w-4"
                      />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
