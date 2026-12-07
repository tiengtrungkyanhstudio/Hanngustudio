'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ClipboardCheck,
  Copy,
  Plus,
  RefreshCw,
  Trash2,
  Volume2,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { HSK_QUESTIONS_SETUP_SQL } from '@/lib/learningSql';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  HSK_LEVELS,
  formatHskOptionLabel,
  normalizeHskQuestionRecord,
  type HskQuestionRecord,
  type HskQuestionType,
} from '@/lib/types';
import { speakBeijingMandarin } from '@/lib/vocabAudio';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function questionTypeLabel(type: HskQuestionType): string {
  if (type === 'listening') return 'Nghe hiểu';
  if (type === 'grammar') return 'Ngữ pháp & Sắp xếp';
  return 'Từ vựng';
}

export function AdminHskQuestionsPanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [questions, setQuestions] = useState<HskQuestionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [hskLevel, setHskLevel] = useState<number>(1);
  const [questionType, setQuestionType] = useState<HskQuestionType>('vocab');
  const [questionText, setQuestionText] = useState('');
  const [audioText, setAudioText] = useState('');
  const [options, setOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [correctIndex, setCorrectIndex] = useState<number>(0);
  const [explanation, setExplanation] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadQuestions = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('hsk_questions')
        .select(
          'id, hsk_level, question_type, question_text, audio_text, options, correct_answer, explanation, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(400);

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('hsk_questions')
        ) {
          setMissingTable(true);
        } else {
          setNotice({ type: 'error', text: error.message });
        }
        return;
      }

      setMissingTable(false);
      const parsed = (data ?? [])
        .map((row) => normalizeHskQuestionRecord(row as Record<string, unknown>))
        .filter((item): item is HskQuestionRecord => Boolean(item));
      setQuestions(parsed);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(HSK_QUESTIONS_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleOptionChange = (idx: number, val: string) => {
    setOptions((prev) => {
      const next: [string, string, string, string] = [...prev] as [
        string,
        string,
        string,
        string
      ];
      next[idx] = val;
      return next;
    });
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin) return;

    const cleanQuestion = questionText.trim();
    const cleanOptions = options.map((opt) => opt.trim()) as [
      string,
      string,
      string,
      string
    ];
    if (!cleanQuestion) {
      setNotice({ type: 'error', text: 'Vui lòng nhập nội dung câu hỏi.' });
      return;
    }
    if (cleanOptions.some((opt) => !opt)) {
      setNotice({
        type: 'error',
        text: 'Vui lòng điền đầy đủ cả 4 phương án A, B, C, D.',
      });
      return;
    }

    const correctAnswer = cleanOptions[correctIndex] ?? cleanOptions[0];
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('hsk_questions')
        .insert({
          hsk_level: hskLevel,
          question_type: questionType,
          question_text: cleanQuestion,
          audio_text: audioText.trim() || null,
          options: cleanOptions,
          correct_answer: correctAnswer,
          explanation: explanation.trim(),
        })
        .select(
          'id, hsk_level, question_type, question_text, audio_text, options, correct_answer, explanation, created_at'
        )
        .single();

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('hsk_questions')
        ) {
          setMissingTable(true);
        }
        setNotice({ type: 'error', text: error.message });
        return;
      }

      const normalized = normalizeHskQuestionRecord(data as Record<string, unknown>);
      if (normalized) {
        setQuestions((prev) => [normalized, ...prev]);
      }

      setQuestionText('');
      setAudioText('');
      setOptions(['', '', '', '']);
      setCorrectIndex(0);
      setExplanation('');
      setNotice({
        type: 'success',
        text: 'Đã lưu câu hỏi HSK mới và đồng bộ vào trang /luyen-tap.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setDeletingId(id);
    setNotice(null);
    try {
      const { error } = await supabase.from('hsk_questions').delete().eq('id', id);
      if (error) {
        setNotice({ type: 'error', text: error.message });
        return;
      }
      setQuestions((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      setNotice({ type: 'success', text: 'Đã xóa câu hỏi HSK khỏi cơ sở dữ liệu.' });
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
              Bảng <code className="font-mono">hsk_questions</code> chưa tồn tại trên Supabase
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
            Chạy đoạn SQL dưới đây trong Supabase SQL Editor rồi bấm Làm mới để bổ sung câu hỏi
            HSK từ Admin (trang /luyen-tap đã có sẵn 36 câu HSK 1–4).
          </p>
          <pre className="mt-3 max-h-44 overflow-auto rounded-lg bg-[#0F294A] p-3 font-mono text-[11px] text-[#FAF8F5]">
            {HSK_QUESTIONS_SETUP_SQL}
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
        {/* Left: Add HSK Question Form */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
            Thêm câu hỏi luyện thi HSK
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Lưu vào bảng <code className="font-mono">hsk_questions</code> và tự động xáo trộn khi
            học viên làm bài tại{' '}
            <Link href="/luyen-tap" className="font-semibold text-[#0F294A] underline dark:text-[#D4AF37]">
              /luyen-tap
            </Link>
            .
          </p>

          <form onSubmit={handleAddQuestion} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="hq-level" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Cấp độ HSK
                </label>
                <select
                  id="hq-level"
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

              <div>
                <label htmlFor="hq-type" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Dạng câu hỏi
                </label>
                <select
                  id="hq-type"
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value as HskQuestionType)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-base text-[var(--text-ink)]"
                >
                  <option value="listening">Nghe hiểu</option>
                  <option value="vocab">Từ vựng</option>
                  <option value="grammar">Ngữ pháp &amp; Sắp xếp câu</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="hq-text" className="block text-xs font-semibold text-[var(--text-ink)]">
                Nội dung câu hỏi
              </label>
              <textarea
                id="hq-text"
                rows={2}
                required
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="VD: Chọn từ thích hợp điền vào chỗ trống: “他___去北京出差。”"
                className="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-base text-[var(--text-ink)]"
              />
            </div>

            <div>
              <label htmlFor="hq-audio" className="block text-xs font-semibold text-[var(--text-ink)]">
                Văn bản phát âm tiếng Trung (tùy chọn · dùng cho câu Nghe hiểu)
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="hq-audio"
                  type="text"
                  value={audioText}
                  onChange={(e) => setAudioText(e.target.value)}
                  placeholder="他明天坐飞机去北京出差。"
                  className="min-h-[44px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 font-hanzi text-base text-[var(--text-ink)]"
                />
                {audioText.trim() && (
                  <button
                    type="button"
                    onClick={() => speakBeijingMandarin(audioText, 1.0)}
                    title="Nghe thử phát âm Bắc Kinh"
                    className="flex min-h-[44px] w-11 items-center justify-center rounded-lg border border-[#D4AF37]/60 bg-[#0F294A] text-[#D4AF37] cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-xs font-semibold text-[var(--text-ink)]">
                4 đáp án A / B / C / D (chọn chấm tròn bên trái để đánh dấu đáp án đúng)
              </p>
              {OPTION_LETTERS.map((letter, idx) => (
                <div key={letter} className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="correct-option"
                    checked={correctIndex === idx}
                    onChange={() => setCorrectIndex(idx)}
                    aria-label={`Chọn ${letter} làm đáp án đúng`}
                    className="h-4 w-4 accent-[#0F294A]"
                  />
                  <span className="w-5 text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                    {letter}.
                  </span>
                  <input
                    type="text"
                    required
                    value={options[idx]}
                    onChange={(e) => handleOptionChange(idx, e.target.value)}
                    placeholder={`Nội dung đáp án ${letter}`}
                    className="min-h-[42px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-ink)]"
                  />
                </div>
              ))}
            </div>

            <div>
              <label htmlFor="hq-explain" className="block text-xs font-semibold text-[var(--text-ink)]">
                Giải thích đáp án
              </label>
              <textarea
                id="hq-explain"
                rows={2}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Giải thích ngữ pháp, từ vựng hoặc mẹo làm bài..."
                className="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-base text-[var(--text-ink)]"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#D4AF37]" />
              <span>{saving ? 'Đang lưu câu hỏi...' : 'Thêm câu hỏi HSK'}</span>
            </button>
          </form>
        </section>

        {/* Right: Existing Supabase Questions */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-ink)]">
                Câu hỏi HSK trên Supabase ({questions.length})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Tự động gộp cùng 36 câu HSK 1–4 mặc định
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadQuestions()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>

          <div className="mt-4 max-h-[580px] divide-y divide-[var(--border-hairline)] overflow-y-auto">
            {questions.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                <ClipboardCheck className="mx-auto mb-2 h-6 w-6 opacity-60" />
                Chưa có câu hỏi tùy chỉnh nào trong bảng <code className="font-mono">hsk_questions</code>.
              </div>
            ) : (
              questions.map((item) => {
                const confirming = confirmDeleteId === item.id;
                return (
                  <div key={item.id} className="flex items-start justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        HSK {item.hsk_level} · {questionTypeLabel(item.question_type)}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[var(--text-ink)]">
                        {item.question_text}
                      </p>
                      <p className="mt-1 text-xs text-[#0F766E] dark:text-[#5EEAD4]">
                        Đáp án đúng: <strong>{item.correct_answer}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.audio_text && (
                        <button
                          type="button"
                          onClick={() => speakBeijingMandarin(item.audio_text ?? '', 1.0)}
                          title="Nghe audio"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      )}

                      {confirming ? (
                        <>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => void handleDeleteQuestion(item.id)}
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
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label="Xóa câu hỏi HSK"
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
