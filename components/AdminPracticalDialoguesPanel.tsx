'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  ExternalLink,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  Trash2,
  Volume2,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { PRACTICAL_DIALOGUES_SETUP_SQL } from '@/lib/learningSql';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  PRACTICAL_DIALOGUE_TOPICS,
  normalizePracticalDialogueRecord,
  type PracticalDialogueRecord,
  type PracticalDialogueTopic,
} from '@/lib/types';
import { speakBeijingMandarin } from '@/lib/vocabAudio';

export function AdminPracticalDialoguesPanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [dialogues, setDialogues] = useState<PracticalDialogueRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [topicFilter, setTopicFilter] = useState<'all' | PracticalDialogueTopic>('all');

  const [topic, setTopic] = useState<PracticalDialogueTopic>('Sân bay & Hải quan');
  const [hanzi, setHanzi] = useState('');
  const [pinyin, setPinyin] = useState('');
  const [hanViet, setHanViet] = useState('');
  const [meaning, setMeaning] = useState('');
  const [contextNote, setContextNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadDialogues = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('practical_dialogues')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('practical_dialogues')
        ) {
          setMissingTable(true);
        } else {
          setNotice({ type: 'error', text: error.message });
        }
        return;
      }

      setMissingTable(false);
      const parsed = (data ?? [])
        .map((row) => normalizePracticalDialogueRecord(row as Record<string, unknown>))
        .filter((item): item is PracticalDialogueRecord => Boolean(item));
      setDialogues(parsed);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDialogues();
  }, [loadDialogues]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(PRACTICAL_DIALOGUES_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleAddDialogue = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin) return;

    const cleanHanzi = hanzi.trim();
    const cleanMeaning = meaning.trim();
    if (!cleanHanzi || !cleanMeaning) {
      setNotice({
        type: 'error',
        text: 'Vui lòng nhập Chữ Hán và Nghĩa tiếng Việt cho mẫu câu giao tiếp.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('practical_dialogues')
        .insert({
          topic,
          hanzi: cleanHanzi,
          pinyin: pinyin.trim(),
          han_viet: hanViet.trim(),
          meaning: cleanMeaning,
          context_note: contextNote.trim(),
        })
        .select('*')
        .single();

      if (error) {
        setNotice({ type: 'error', text: `Lỗi lưu practical_dialogues: ${error.message}` });
        return;
      }

      const normalized = data
        ? normalizePracticalDialogueRecord(data as Record<string, unknown>)
        : null;
      if (normalized) {
        setDialogues((prev) => [normalized, ...prev]);
      } else {
        await loadDialogues();
      }

      setHanzi('');
      setPinyin('');
      setHanViet('');
      setMeaning('');
      setContextNote('');
      setNotice({
        type: 'success',
        text: `Đã thêm mẫu câu mới vào chủ đề "${topic}" trên Supabase.`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDialogue = async (id: string) => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setDeletingId(id);
    setNotice(null);
    try {
      const { error } = await supabase.from('practical_dialogues').delete().eq('id', id);
      if (error) {
        setNotice({ type: 'error', text: `Không thể xóa mẫu câu: ${error.message}` });
        return;
      }
      setDialogues((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      setNotice({ type: 'success', text: 'Đã xóa mẫu câu khỏi bảng practical_dialogues.' });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredDialogues = useMemo(() => {
    if (topicFilter === 'all') return dialogues;
    return dialogues.filter((d) => d.topic === topicFilter);
  }, [dialogues, topicFilter]);

  if (!isAdmin) return null;

  return (
    <section
      aria-labelledby="admin-practical-dialogues-heading"
      className="rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
            <MessageSquareQuote className="h-4 w-4" />
            <span>Bảng Supabase: practical_dialogues</span>
          </div>
          <h2
            id="admin-practical-dialogues-heading"
            className="font-display mt-1 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]"
          >
            Quản lý Hội Thoại Giao Tiếp
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Thêm nhanh mẫu câu giao tiếp thực tế theo 5 chủ đề để hiển thị tại trang AI Luyện Phát
            Âm (/luyen-phat-am).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/luyen-phat-am#giao-tiep-thuc-te"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
          >
            <span>Xem mục Hội thoại</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => void loadDialogues()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {missingTable && (
        <div className="mt-4 rounded-xl border border-[#D4AF37]/60 bg-[#FFFBEB] p-4 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FDE68A]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              Chưa có bảng practical_dialogues trên Supabase. Sao chép SQL chạy trong Supabase SQL
              Editor để kích hoạt.
            </p>
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-white px-3 py-1 text-xs font-semibold text-[#0F294A] cursor-pointer"
            >
              {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedSql ? 'Đã sao chép SQL' : 'Sao chép SQL'}</span>
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            notice.type === 'success'
              ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              : 'border-[#B45309]/40 bg-[#FFFBEB] text-[#92400E] dark:border-[#F59E0B]/40 dark:bg-[#2A2212] dark:text-[#FCD34D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Quick Add Form */}
      <form onSubmit={handleAddDialogue} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pd-topic"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Chủ đề giao tiếp
            </label>
            <select
              id="pd-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value as PracticalDialogueTopic)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-ink)]"
            >
              {PRACTICAL_DIALOGUE_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="pd-hanzi"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Câu tiếng Trung (Chữ Hán)
            </label>
            <input
              id="pd-hanzi"
              type="text"
              required
              value={hanzi}
              onChange={(e) => setHanzi(e.target.value)}
              placeholder="请问附近有地铁站吗？"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-hanzi text-base text-[var(--text-ink)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pd-pinyin"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Pinyin
            </label>
            <input
              id="pd-pinyin"
              type="text"
              value={pinyin}
              onChange={(e) => setPinyin(e.target.value)}
              placeholder="Qǐngwèn fùjìn yǒu dìtiězhàn ma?"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
            />
          </div>

          <div>
            <label
              htmlFor="pd-hanviet"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Âm Hán Việt
            </label>
            <input
              id="pd-hanviet"
              type="text"
              value={hanViet}
              onChange={(e) => setHanViet(e.target.value)}
              placeholder="Thỉnh vấn phụ cận hữu địa thiết trạm ma?"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pd-meaning"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Nghĩa tiếng Việt
            </label>
            <input
              id="pd-meaning"
              type="text"
              required
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
              placeholder="Xin hỏi gần đây có trạm tàu điện ngầm không ạ?"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
            />
          </div>

          <div>
            <label
              htmlFor="pd-context"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Ghi chú ngữ cảnh sử dụng
            </label>
            <input
              id="pd-context"
              type="text"
              value={contextNote}
              onChange={(e) => setContextNote(e.target.value)}
              placeholder="Hỏi người đi đường khi cần tìm ga tàu điện ngầm gần nhất."
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-55 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4 text-[#D4AF37]" />
            <span>{saving ? 'Đang lưu...' : 'Thêm mẫu câu giao tiếp'}</span>
          </button>
        </div>
      </form>

      {/* Existing List */}
      <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--text-ink)]">
            Mẫu câu đã lưu trong practical_dialogues ({filteredDialogues.length})
          </h3>

          <select
            aria-label="Lọc danh sách hội thoại theo chủ đề"
            value={topicFilter}
            onChange={(e) =>
              setTopicFilter(e.target.value as 'all' | PracticalDialogueTopic)
            }
            className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-ink)]"
          >
            <option value="all">Tất cả chủ đề</option>
            {PRACTICAL_DIALOGUE_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="py-4 text-xs text-[var(--text-muted)]">Đang tải danh sách...</p>
        ) : filteredDialogues.length === 0 ? (
          <p className="py-4 text-xs text-[var(--text-muted)]">
            Chưa có mẫu câu tùy chỉnh nào trong bảng practical_dialogues (trang /luyen-phat-am hiện
            vẫn hiển thị bộ 15 mẫu câu chuẩn mặc định).
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            {filteredDialogues.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    {item.topic}
                  </p>
                  <p className="font-hanzi text-base font-bold text-[var(--text-ink)]">
                    {item.hanzi}
                  </p>
                  {item.pinyin && (
                    <p className="text-xs font-medium text-[var(--text-muted)]">{item.pinyin}</p>
                  )}
                  <p className="text-xs text-[var(--text-ink)]">{item.meaning}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => speakBeijingMandarin(item.hanzi)}
                    aria-label={`Nghe mẫu ${item.hanzi}`}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Nghe</span>
                  </button>

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => void handleDeleteDialogue(item.id)}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-[#B45309] bg-[#B45309] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                      >
                        {deletingId === item.id ? 'Đang xóa...' : 'Xác nhận xóa'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#B45309]/40 bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[#92400E] hover:bg-[#FFFBEB] dark:text-[#FCD34D] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
