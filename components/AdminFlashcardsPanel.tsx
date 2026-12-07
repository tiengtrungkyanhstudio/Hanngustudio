'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Layers, Plus, RefreshCw, Trash2, Volume2 } from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { FLASHCARDS_SETUP_SQL } from '@/lib/learningSql';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  HSK_LEVELS,
  formatHskOptionLabel,
  normalizeFlashcardRecord,
  type FlashcardRecord,
} from '@/lib/types';
import { speakBeijingMandarin } from '@/lib/vocabAudio';

export function AdminFlashcardsPanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [cards, setCards] = useState<FlashcardRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [hanzi, setHanzi] = useState('');
  const [pinyin, setPinyin] = useState('');
  const [hanViet, setHanViet] = useState('');
  const [meaning, setMeaning] = useState('');
  const [exampleSentence, setExampleSentence] = useState('');
  const [examplePinyin, setExamplePinyin] = useState('');
  const [exampleMeaning, setExampleMeaning] = useState('');
  const [hskLevel, setHskLevel] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadCards = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('flashcards')
        .select(
          'id, hanzi, pinyin, han_viet, meaning, example_sentence, example_pinyin, example_meaning, hsk_level, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(300);

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('flashcards')
        ) {
          setMissingTable(true);
        } else {
          setNotice({ type: 'error', text: error.message });
        }
        return;
      }

      setMissingTable(false);
      const parsed = (data ?? [])
        .map((row) => normalizeFlashcardRecord(row as Record<string, unknown>))
        .filter((item): item is FlashcardRecord => Boolean(item));
      setCards(parsed);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(FLASHCARDS_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin) return;

    const cleanHanzi = hanzi.trim();
    const cleanMeaning = meaning.trim();
    if (!cleanHanzi || !cleanMeaning) {
      setNotice({
        type: 'error',
        text: 'Vui lòng nhập đầy đủ Chữ Hán và Nghĩa tiếng Việt.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('flashcards')
        .insert({
          hanzi: cleanHanzi,
          pinyin: pinyin.trim(),
          han_viet: hanViet.trim(),
          meaning: cleanMeaning,
          example_sentence: exampleSentence.trim(),
          example_pinyin: examplePinyin.trim(),
          example_meaning: exampleMeaning.trim(),
          hsk_level: hskLevel,
        })
        .select(
          'id, hanzi, pinyin, han_viet, meaning, example_sentence, example_pinyin, example_meaning, hsk_level, created_at'
        )
        .single();

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('flashcards')
        ) {
          setMissingTable(true);
        }
        setNotice({ type: 'error', text: error.message });
        return;
      }

      const normalized = normalizeFlashcardRecord(data as Record<string, unknown>);
      if (normalized) {
        setCards((prev) => [normalized, ...prev]);
      }

      setHanzi('');
      setPinyin('');
      setHanViet('');
      setMeaning('');
      setExampleSentence('');
      setExamplePinyin('');
      setExampleMeaning('');
      setNotice({
        type: 'success',
        text: 'Đã thêm thẻ Flashcard mới và đồng bộ sang trang /flashcard.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCard = async (id: string) => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setDeletingId(id);
    setNotice(null);
    try {
      const { error } = await supabase.from('flashcards').delete().eq('id', id);
      if (error) {
        setNotice({ type: 'error', text: error.message });
        return;
      }
      setCards((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      setNotice({ type: 'success', text: 'Đã xóa thẻ Flashcard khỏi cơ sở dữ liệu.' });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {missingTable && (
        <div className="rounded-2xl border border-[#D4AF37]/70 bg-[#FFFBEB] p-5 text-xs text-[#92400E] dark:bg-[#B45309]/15 dark:text-[#FCD34D]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold">
              Bảng <code className="font-mono">flashcards</code> chưa tồn tại trên Supabase
            </p>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
            >
              {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedSql ? 'Đã chép SQL' : 'Chép SQL tạo bảng'}</span>
            </button>
          </div>
          <p className="mt-1 opacity-90">
            Chạy đoạn SQL dưới đây trong Supabase SQL Editor rồi bấm Làm mới để bổ sung thẻ từ vựng
            từ Admin (trang /flashcard đang có sẵn 45 thẻ HSK 1–3).
          </p>
          <pre className="mt-3 max-h-44 overflow-auto rounded-lg bg-[#0F294A] p-3 font-mono text-[11px] text-[#FAF8F5]">
            {FLASHCARDS_SETUP_SQL}
          </pre>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`rounded-xl border p-3.5 text-xs font-medium ${
            notice.type === 'success'
              ? 'border-[#0F766E]/40 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              : 'border-[#B45309]/45 bg-[#FFFBEB] text-[#92400E] dark:bg-[#B45309]/20 dark:text-[#FCD34D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="split-view-grid">
        {/* Left: Add Card Form */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
            Thêm thẻ Flashcard mới
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Thẻ lưu vào bảng <code className="font-mono">flashcards</code> và tự động gộp với bộ
            thẻ có sẵn tại{' '}
            <Link href="/flashcard" className="font-semibold text-[#0F294A] underline dark:text-[#D4AF37]">
              /flashcard
            </Link>
            .
          </p>

          <form onSubmit={handleAddCard} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="fc-hanzi" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Chữ Hán
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="fc-hanzi"
                    type="text"
                    required
                    value={hanzi}
                    onChange={(e) => setHanzi(e.target.value)}
                    placeholder="书法"
                    className="min-h-[44px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-hanzi text-base text-[var(--text-ink)]"
                  />
                  {hanzi.trim() && (
                    <button
                      type="button"
                      onClick={() => speakBeijingMandarin(hanzi, 1.0)}
                      title="Nghe thử phát âm Bắc Kinh"
                      className="flex min-h-[44px] w-11 items-center justify-center rounded-lg border border-[#D4AF37]/60 bg-[#0F294A] text-[#D4AF37] cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="fc-pinyin" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Pinyin (có thanh điệu)
                </label>
                <input
                  id="fc-pinyin"
                  type="text"
                  required
                  value={pinyin}
                  onChange={(e) => setPinyin(e.target.value)}
                  placeholder="shūfǎ"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="fc-hv" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Âm Hán Việt
                </label>
                <input
                  id="fc-hv"
                  type="text"
                  value={hanViet}
                  onChange={(e) => setHanViet(e.target.value)}
                  placeholder="Thư pháp"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
                />
              </div>

              <div>
                <label htmlFor="fc-meaning" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Nghĩa tiếng Việt
                </label>
                <input
                  id="fc-meaning"
                  type="text"
                  required
                  value={meaning}
                  onChange={(e) => setMeaning(e.target.value)}
                  placeholder="Thư pháp, nghệ thuật viết chữ"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
                />
              </div>

              <div>
                <label htmlFor="fc-level" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Cấp độ HSK
                </label>
                <select
                  id="fc-level"
                  value={hskLevel}
                  onChange={(e) => setHskLevel(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-base text-[var(--text-ink)]"
                >
                  {HSK_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {formatHskOptionLabel(lvl)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-xs font-semibold text-[var(--text-ink)]">Câu ví dụ minh họa</p>
              <input
                type="text"
                value={exampleSentence}
                onChange={(e) => setExampleSentence(e.target.value)}
                placeholder="Câu chữ Hán: 他每天练习中国书法。"
                aria-label="Câu ví dụ chữ Hán"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 font-hanzi text-base text-[var(--text-ink)]"
              />
              <input
                type="text"
                value={examplePinyin}
                onChange={(e) => setExamplePinyin(e.target.value)}
                placeholder="Pinyin ví dụ: Tā měitiān liànxí Zhōngguó shūfǎ."
                aria-label="Pinyin câu ví dụ"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-base text-[var(--text-ink)]"
              />
              <input
                type="text"
                value={exampleMeaning}
                onChange={(e) => setExampleMeaning(e.target.value)}
                placeholder="Nghĩa câu ví dụ: Anh ấy luyện thư pháp Trung Quốc mỗi ngày."
                aria-label="Nghĩa tiếng Việt câu ví dụ"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-base text-[var(--text-ink)]"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#D4AF37]" />
              <span>{saving ? 'Đang lưu thẻ...' : 'Thêm thẻ Flashcard'}</span>
            </button>
          </form>
        </section>

        {/* Right: Existing Supabase Flashcards */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-ink)]">
                Flashcard trên Supabase ({cards.length})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Tự động gộp cùng 45 thẻ HSK 1–3 mặc định
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadCards()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>

          <div className="mt-4 max-h-[540px] divide-y divide-[var(--border-hairline)] overflow-y-auto">
            {cards.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                <Layers className="mx-auto mb-2 h-6 w-6 opacity-60" />
                Chưa có thẻ Flashcard tùy chỉnh nào trong bảng <code className="font-mono">flashcards</code>.
              </div>
            ) : (
              cards.map((card) => {
                const confirming = confirmDeleteId === card.id;
                return (
                  <div key={card.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-hanzi text-xl font-bold text-[var(--text-ink)]">
                          {card.hanzi}
                        </span>
                        <span className="text-xs font-medium text-[#0F294A] dark:text-[#D4AF37]">
                          {card.pinyin}
                        </span>
                        {card.han_viet && (
                          <span className="text-xs text-[var(--text-muted)]">
                            [{card.han_viet}]
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-[#B45309] dark:text-[#FCD34D]">
                          · HSK {card.hsk_level}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-ink)]">{card.meaning}</p>
                      {card.example_sentence && (
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          VD: {card.example_sentence}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakBeijingMandarin(card.hanzi, 1.0)}
                        title="Nghe phát âm"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>

                      {confirming ? (
                        <>
                          <button
                            type="button"
                            disabled={deletingId === card.id}
                            onClick={() => void handleDeleteCard(card.id)}
                            className="min-h-[34px] rounded-lg bg-[#B45309] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Xác nhận
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[34px] rounded-lg border border-[var(--border-hairline)] px-2 py-1 text-xs text-[var(--text-muted)] cursor-pointer"
                          >
                            Hủy
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(card.id)}
                          aria-label={`Xóa thẻ ${card.hanzi}`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-semibold text-[#B45309] hover:bg-[#FFFBEB] dark:text-[#FCD34D] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Xóa</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
