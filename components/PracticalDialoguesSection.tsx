'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { MessageSquareQuote, Mic } from 'lucide-react';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { DEFAULT_PRACTICAL_DIALOGUES } from '@/lib/practicalDialoguesData';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  PRACTICAL_DIALOGUE_TOPICS,
  normalizePracticalDialogueRecord,
  type PlaybackSpeed,
  type PracticalDialogueRecord,
  type PracticalDialogueTopic,
  type VoiceGender,
} from '@/lib/types';

type TopicFilter = 'all' | PracticalDialogueTopic;

interface PracticalDialoguesSectionProps {
  onPracticeDialogue: (dialogue: PracticalDialogueRecord) => void;
  speak: (text: string, options?: { tag?: string; rate?: PlaybackSpeed }) => void;
  voiceGender: VoiceGender;
  playbackSpeed: PlaybackSpeed;
  ttsLoading: boolean;
  ttsPlaying: boolean;
  activeTag: string | null;
}

export function PracticalDialoguesSection({
  onPracticeDialogue,
  speak,
  voiceGender,
  playbackSpeed,
  ttsLoading,
  ttsPlaying,
  activeTag,
}: PracticalDialoguesSectionProps) {
  const [remoteDialogues, setRemoteDialogues] = useState<PracticalDialogueRecord[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState<TopicFilter>('all');

  useEffect(() => {
    let active = true;
    const loadDialogues = async () => {
      const supabase = getBrowserSupabaseClient();
      if (!supabase) {
        if (active) setLoadingRemote(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('practical_dialogues')
          .select('*')
          .order('created_at', { ascending: false });

        if (!active) return;
        if (!error && Array.isArray(data)) {
          const parsed = data
            .map((row) => normalizePracticalDialogueRecord(row as Record<string, unknown>))
            .filter((item): item is PracticalDialogueRecord => Boolean(item));
          setRemoteDialogues(parsed);
        }
      } finally {
        if (active) setLoadingRemote(false);
      }
    };

    void loadDialogues();
    return () => {
      active = false;
    };
  }, []);

  const mergedDialogues = useMemo(() => {
    const seenHanzi = new Set<string>();
    const combined: PracticalDialogueRecord[] = [];

    for (const item of remoteDialogues) {
      const key = item.hanzi.trim();
      if (!key || seenHanzi.has(key)) continue;
      seenHanzi.add(key);
      combined.push(item);
    }

    for (const item of DEFAULT_PRACTICAL_DIALOGUES) {
      const key = item.hanzi.trim();
      if (!key || seenHanzi.has(key)) continue;
      seenHanzi.add(key);
      combined.push(item);
    }

    return combined;
  }, [remoteDialogues]);

  const filteredDialogues = useMemo(() => {
    if (selectedTopic === 'all') return mergedDialogues;
    return mergedDialogues.filter((item) => item.topic === selectedTopic);
  }, [mergedDialogues, selectedTopic]);

  return (
    <section
      id="giao-tiep-thuc-te"
      aria-label="Hội thoại giao tiếp thực tế theo 5 chủ đề"
      className="mt-10 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7"
    >
      <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
            <MessageSquareQuote className="h-4 w-4" />
            <span>Giao tiếp thực tế · 5 chủ đề đời sống &amp; công việc</span>
          </div>
          <h2 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
            Hội thoại giao tiếp thực tế theo chủ đề
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            Chọn tình huống thực tế, nghe giọng mẫu Bắc Kinh ({voiceGender === 'male' ? 'Nam' : 'Nữ'}) hoặc đẩy ngay lên khung AI phía trên để đọc thử và chấm điểm từng chữ Hán.
          </p>
        </div>

        <span className="font-mono-tabular text-xs font-medium text-[var(--text-muted)] shrink-0">
          {loadingRemote
            ? 'Đang đồng bộ...'
            : `${filteredDialogues.length} mẫu câu (${mergedDialogues.length} tổng)`}
        </span>
      </div>

      {/* 5-Topic Filter Controls */}
      <div
        role="tablist"
        aria-label="Lọc chủ đề giao tiếp thực tế"
        className="mt-5 flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedTopic === 'all'}
          onClick={() => setSelectedTopic('all')}
          className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            selectedTopic === 'all'
              ? 'border-[#D4AF37] bg-[#0F294A] text-white'
              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
          }`}
        >
          Tất cả
        </button>

        {PRACTICAL_DIALOGUE_TOPICS.map((topic) => {
          const active = selectedTopic === topic;
          return (
            <button
              key={topic}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedTopic(topic)}
              className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
              }`}
            >
              {topic}
            </button>
          );
        })}
      </div>

      {/* Dialogues Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filteredDialogues.map((item) => {
          const audioTag = `dialogue-${item.id}`;
          const isThisPlaying = ttsPlaying && activeTag === audioTag;
          const isThisLoading = ttsLoading && activeTag === audioTag;

          return (
            <article
              key={item.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-5 dark:bg-[#171A21]"
            >
              <div className="space-y-2.5">
                {/* Clean unboxed topic metadata */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    {item.topic}
                  </span>
                </div>

                {/* Hanzi + Pinyin */}
                <div className="space-y-1">
                  <p className="font-hanzi text-xl font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
                    {item.hanzi}
                  </p>
                  {item.pinyin && (
                    <p className="text-sm font-semibold text-[#B45309] dark:text-[#D4AF37]">
                      {item.pinyin}
                    </p>
                  )}
                </div>

                {/* Han-Viet, Vietnamese Meaning & Context Note */}
                <div className="space-y-1.5 border-t border-[#D4AF37]/25 pt-2.5 text-xs leading-relaxed sm:text-sm">
                  {item.han_viet && (
                    <p className="text-[var(--text-muted)]">
                      <strong className="text-[#0F294A] dark:text-[#FAF8F5]">Âm Hán Việt: </strong>
                      {item.han_viet}
                    </p>
                  )}
                  <p className="text-[var(--text-ink)]">
                    <strong className="text-[#0F294A] dark:text-[#FAF8F5]">Nghĩa tiếng Việt: </strong>
                    {item.meaning}
                  </p>
                  {item.context_note && (
                    <p className="text-xs text-[var(--text-muted)]">
                      <strong className="text-[#9A7B16] dark:text-[#D4AF37]">Ngữ cảnh sử dụng: </strong>
                      {item.context_note}
                    </p>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--border-hairline)] pt-3.5">
                <button
                  type="button"
                  onClick={() =>
                    speak(item.hanzi, {
                      tag: audioTag,
                      rate: playbackSpeed,
                    })
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/75 bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] whitespace-nowrap cursor-pointer"
                >
                  <SpeakerWaveIcon
                    active={isThisPlaying}
                    loading={isThisLoading}
                    className="h-4 w-4 text-[#D4AF37]"
                  />
                  <span>Nghe mẫu Bắc Kinh</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPracticeDialogue(item)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
                >
                  <Mic className="h-4 w-4 text-[#D4AF37]" />
                  <span>Luyện nói &amp; Chấm điểm AI</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
