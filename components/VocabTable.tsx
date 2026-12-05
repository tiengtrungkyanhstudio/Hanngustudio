'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Eye, EyeOff } from 'lucide-react';
import { sanitizeMediaUrl, type VocabItem } from '@/lib/types';

interface VocabTableProps {
  vocabList: VocabItem[];
  compact?: boolean;
}

export function VocabTable({ vocabList, compact = false }: VocabTableProps) {
  const [hidePinyin, setHidePinyin] = useState(false);
  const [hideMeaning, setHideMeaning] = useState(false);
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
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

  const speakWithSynthesis = (text: string, idx: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
      setPlayingIdx(null);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.85;
    utterance.onend = () => setPlayingIdx((curr) => (curr === idx ? null : curr));
    utterance.onerror = () => setPlayingIdx((curr) => (curr === idx ? null : curr));
    setPlayingIdx(idx);
    window.speechSynthesis.speak(utterance);
  };

  const playTtsEndpoint = (text: string, idx: number) => {
    if (!text.trim()) {
      setPlayingIdx(null);
      return;
    }
    const ttsAudio = new Audio(`/api/tts?text=${encodeURIComponent(text)}`);
    audioRef.current = ttsAudio;
    setPlayingIdx(idx);
    ttsAudio.onended = () => {
      setPlayingIdx((curr) => (curr === idx ? null : curr));
    };
    ttsAudio.onerror = () => {
      speakWithSynthesis(text, idx);
    };
    void ttsAudio.play().catch(() => {
      speakWithSynthesis(text, idx);
    });
  };

  const handlePlayVocab = (item: VocabItem, idx: number) => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const safeAudioUrl = sanitizeMediaUrl(item.audio_url);
    if (safeAudioUrl) {
      const audio = new Audio(safeAudioUrl);
      audioRef.current = audio;
      setPlayingIdx(idx);
      audio.onended = () => {
        setPlayingIdx((curr) => (curr === idx ? null : curr));
      };
      audio.onerror = () => {
        playTtsEndpoint(item.hanzi, idx);
      };
      void audio.play().catch(() => {
        playTtsEndpoint(item.hanzi, idx);
      });
      return;
    }

    playTtsEndpoint(item.hanzi, idx);
  };

  if (vocabList.length === 0) {
    return (
      <div className="rounded-xl border border-[#E5E0D8] bg-white p-6 text-sm text-[#57534E]">
        Bài học này chưa có danh sách từ vựng.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#E5E0D8] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] px-4 py-3 sm:px-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#1C1917]">
            Bảng từ vựng ({vocabList.length})
          </h2>
          <p className="text-xs text-[#57534E]">
            Bấm biểu tượng loa để nghe phát âm chuẩn tiếng phổ thông
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHidePinyin((prev) => !prev)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hidePinyin
                ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                : 'border-[#E5E0D8] bg-[#FAF9F6] text-[#1C1917] hover:bg-[#F3F1EC]'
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
                ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                : 'border-[#E5E0D8] bg-[#FAF9F6] text-[#1C1917] hover:bg-[#F3F1EC]'
            }`}
          >
            {hideMeaning ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>{hideMeaning ? 'Hiện nghĩa' : 'Ẩn nghĩa'}</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E5E0D8] bg-[#FAF9F6] text-xs font-semibold text-[#57534E]">
              <th className="w-10 px-3 py-2.5 text-center">#</th>
              <th className="px-3 py-2.5">Chữ Hán</th>
              <th className="px-3 py-2.5">Pinyin</th>
              <th className="px-3 py-2.5">Nghĩa tiếng Việt</th>
              <th className="w-14 px-3 py-2.5 text-right">Nghe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8] text-sm">
            {vocabList.map((item, idx) => {
              const safeImageUrl = sanitizeMediaUrl(item.image_url);
              const showImage = Boolean(safeImageUrl && !failedImages[idx]);
              const isPlaying = playingIdx === idx;

              return (
                <tr
                  key={`${item.hanzi}-${idx}`}
                  className="transition-colors hover:bg-[#FAF9F6]"
                >
                  <td className="px-3 py-3 text-center font-mono-tabular text-xs text-[#57534E]">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2.5">
                      {showImage && (
                        <img
                          src={safeImageUrl}
                          alt={`Minh họa ${item.hanzi}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [idx]: true }))
                          }
                          className={`rounded-lg border border-[#E5E0D8] object-cover shrink-0 ${
                            compact ? 'h-9 w-9' : 'h-11 w-11'
                          }`}
                        />
                      )}
                      <span
                        className={`font-hanzi font-semibold text-[#1C1917] ${
                          compact ? 'text-lg' : 'text-xl'
                        }`}
                      >
                        {item.hanzi}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 font-medium text-[#991B1B]">
                    {hidePinyin ? (
                      <span className="select-none text-xs text-[#57534E]/60">•••••</span>
                    ) : (
                      item.pinyin
                    )}
                  </td>
                  <td className="px-3 py-3 text-[#1C1917]/90">
                    {hideMeaning ? (
                      <span className="select-none text-xs text-[#57534E]/60">•••••</span>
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
                        isPlaying
                          ? 'bg-[#B91C1C] text-white'
                          : 'text-[#57534E] hover:bg-[#F3F1EC] hover:text-[#B91C1C]'
                      }`}
                    >
                      <Volume2 className="h-4 w-4" />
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
