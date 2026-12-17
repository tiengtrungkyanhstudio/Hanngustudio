'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Edit3,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { PERSONAL_VOCAB_NOTEBOOK_SQL } from '@/lib/learningSql';
import {
  DEFAULT_CONTEXTUAL_TEMPLATES,
  groupTemplatesIntoPacks,
  type ContextualVocabTemplate,
} from '@/lib/personalVocabData';
import { slugifyVietnamese } from '@/lib/types';

export function AdminContextualTemplatesPanel() {
  const [rows, setRows] = useState<ContextualVocabTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string>('all');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create / edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [contextTitle, setContextTitle] = useState('Đầu bếp & Nấu ăn');
  const [contextSlug, setContextSlug] = useState('dau-bep-nau-an');
  const [contextDescription, setContextDescription] = useState('');
  const [hanzi, setHanzi] = useState('');
  const [pinyin, setPinyin] = useState('');
  const [hanViet, setHanViet] = useState('');
  const [meaning, setMeaning] = useState('');
  const [hsk1Anchor, setHsk1Anchor] = useState('');
  const [contextSentence, setContextSentence] = useState('');
  const [contextPinyin, setContextPinyin] = useState('');
  const [contextMeaning, setContextMeaning] = useState('');
  const [memoryTip, setMemoryTip] = useState('');
  const [isPremium, setIsPremium] = useState(true);
  const [sortOrder, setSortOrder] = useState(1);
  const [saving, setSaving] = useState(false);

  const loadRows = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('contextual_vocab_templates')
        .select('*')
        .order('context_slug', { ascending: true })
        .order('sort_order', { ascending: true });

      if (error) {
        const text = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          text.includes('does not exist') ||
          text.includes('schema cache')
        ) {
          setMissingTable(true);
        } else {
          setNotice({ type: 'err', text: error.message });
        }
        setRows([]);
        return;
      }

      setMissingTable(false);
      const parsed: ContextualVocabTemplate[] = ((data ?? []) as Record<string, unknown>[]).map(
        (r, idx) => ({
          id: String(r.id ?? `db-${idx}`),
          context_slug: String(r.context_slug ?? ''),
          context_title: String(r.context_title ?? ''),
          context_description: String(r.context_description ?? ''),
          hanzi: String(r.hanzi ?? ''),
          pinyin: String(r.pinyin ?? ''),
          han_viet: String(r.han_viet ?? ''),
          meaning: String(r.meaning ?? ''),
          hsk1_anchor: String(r.hsk1_anchor ?? ''),
          context_sentence: String(r.context_sentence ?? ''),
          context_pinyin: String(r.context_pinyin ?? ''),
          context_meaning: String(r.context_meaning ?? ''),
          memory_tip: String(r.memory_tip ?? ''),
          is_premium: typeof r.is_premium === 'boolean' ? r.is_premium : true,
          sort_order: Number(r.sort_order ?? idx + 1) || idx + 1,
        })
      );
      setRows(parsed);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const packs = useMemo(
    () => groupTemplatesIntoPacks(rows.length > 0 ? rows : DEFAULT_CONTEXTUAL_TEMPLATES),
    [rows]
  );

  const visibleRows = useMemo(() => {
    if (selectedSlug === 'all') return rows;
    return rows.filter((r) => r.context_slug === selectedSlug);
  }, [rows, selectedSlug]);

  const resetForm = () => {
    setEditingId(null);
    setHanzi('');
    setPinyin('');
    setHanViet('');
    setMeaning('');
    setHsk1Anchor('');
    setContextSentence('');
    setContextPinyin('');
    setContextMeaning('');
    setMemoryTip('');
    setIsPremium(true);
    setSortOrder(rows.length + 1);
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(PERSONAL_VOCAB_NOTEBOOK_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setNotice({
        type: 'err',
        text: 'Không thể sao chép tự động, vui lòng bôi đen đoạn SQL bên dưới.',
      });
    }
  };

  const handleSeedDefaults = async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    setSeeding(true);
    setNotice(null);
    try {
      const payload = DEFAULT_CONTEXTUAL_TEMPLATES.map((tpl) => ({
        context_slug: tpl.context_slug,
        context_title: tpl.context_title,
        context_description: tpl.context_description,
        hanzi: tpl.hanzi,
        pinyin: tpl.pinyin,
        han_viet: tpl.han_viet,
        meaning: tpl.meaning,
        hsk1_anchor: tpl.hsk1_anchor,
        context_sentence: tpl.context_sentence,
        context_pinyin: tpl.context_pinyin,
        context_meaning: tpl.context_meaning,
        memory_tip: tpl.memory_tip,
        is_premium: tpl.is_premium,
        sort_order: tpl.sort_order,
      }));

      const { error } = await supabase
        .from('contextual_vocab_templates')
        .upsert(payload, { onConflict: 'context_slug,hanzi' });

      if (error) {
        setNotice({ type: 'err', text: error.message });
        return;
      }

      setNotice({
        type: 'ok',
        text: `Đã nạp đồng bộ trọn bộ ${payload.length} từ mẫu thuộc 6 bối cảnh vào Supabase.`,
      });
      await loadRows();
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveRow = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const cleanSlug =
      contextSlug.trim() || slugifyVietnamese(contextTitle) || 'boi-canh-moi';
    if (!contextTitle.trim() || !hanzi.trim() || !meaning.trim()) {
      setNotice({
        type: 'err',
        text: 'Vui lòng nhập Tên bối cảnh, Chữ Hán và Nghĩa tiếng Việt.',
      });
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const record = {
        context_slug: cleanSlug,
        context_title: contextTitle.trim(),
        context_description: contextDescription.trim(),
        hanzi: hanzi.trim(),
        pinyin: pinyin.trim(),
        han_viet: hanViet.trim(),
        meaning: meaning.trim(),
        hsk1_anchor: hsk1Anchor.trim(),
        context_sentence: contextSentence.trim(),
        context_pinyin: contextPinyin.trim(),
        context_meaning: contextMeaning.trim(),
        memory_tip: memoryTip.trim(),
        is_premium: isPremium,
        sort_order: Math.max(0, Number(sortOrder) || 0),
        updated_at: new Date().toISOString(),
      };

      const { error } = editingId
        ? await supabase
            .from('contextual_vocab_templates')
            .update(record)
            .eq('id', editingId)
        : await supabase
            .from('contextual_vocab_templates')
            .upsert(record, { onConflict: 'context_slug,hanzi' });

      if (error) {
        setNotice({ type: 'err', text: error.message });
        return;
      }

      setNotice({
        type: 'ok',
        text: editingId
          ? `Đã cập nhật mẫu "${record.hanzi}".`
          : `Đã lưu mẫu "${record.hanzi}" vào bối cảnh "${record.context_title}".`,
      });
      resetForm();
      await loadRows();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRow = async (id: string) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { error } = await supabase
      .from('contextual_vocab_templates')
      .delete()
      .eq('id', id);
    if (error) {
      setNotice({ type: 'err', text: error.message });
      return;
    }
    setConfirmDeleteId(null);
    setNotice({ type: 'ok', text: 'Đã xóa mục mẫu khỏi Supabase.' });
    await loadRows();
  };

  const startEditRow = (row: ContextualVocabTemplate) => {
    setEditingId(row.id);
    setContextSlug(row.context_slug);
    setContextTitle(row.context_title);
    setContextDescription(row.context_description);
    setHanzi(row.hanzi);
    setPinyin(row.pinyin);
    setHanViet(row.han_viet);
    setMeaning(row.meaning);
    setHsk1Anchor(row.hsk1_anchor);
    setContextSentence(row.context_sentence);
    setContextPinyin(row.context_pinyin);
    setContextMeaning(row.context_meaning);
    setMemoryTip(row.memory_tip);
    setIsPremium(row.is_premium);
    setSortOrder(row.sort_order);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#D4AF37]/50 bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
              Quản trị Kho Bối Cảnh Mẫu · Không cần SQL Editor
            </p>
            <h2 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Kho Bối Cảnh Mẫu (Biến Tấu HSK 1+)
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Biên tập, phân loại Miễn phí/VIP và thêm bối cảnh thực chiến mới hiển thị tại trang
              Tài liệu cá nhân (/tai-lieu-cua-toi).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-xs font-semibold cursor-pointer hover:border-[#D4AF37]"
            >
              {copiedSql ? (
                <Check className="h-3.5 w-3.5 text-[#0D9488]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
              )}
              <span>{copiedSql ? 'Đã chép SQL' : 'Sao chép SQL tạo bảng'}</span>
            </button>

            <button
              type="button"
              disabled={seeding || missingTable}
              onClick={() => void handleSeedDefaults()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer"
            >
              <Database className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>{seeding ? 'Đang nạp...' : 'Nạp sẵn 54 mẫu (6 bối cảnh)'}</span>
            </button>

            <button
              type="button"
              onClick={() => void loadRows()}
              className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer hover:border-[#D4AF37]"
              title="Tải lại"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {missingTable && (
          <div className="mt-4 space-y-2 rounded-xl border border-[#D97706]/50 bg-[#FFFBEB] p-4 text-xs text-[#92400E] dark:bg-[#78350F]/25 dark:text-[#FCD34D]">
            <p className="font-bold">
              Bảng contextual_vocab_templates chưa được tạo trong Supabase (học viên vẫn dùng được 54
              mẫu mặc định tích hợp sẵn).
            </p>
            <p>
              Nhấn &ldquo;Sao chép SQL tạo bảng&rdquo; phía trên rồi chạy 1 lần trong Supabase SQL
              Editor để bật quản lý động từ iPad.
            </p>
          </div>
        )}

        {notice && (
          <div
            className={`mt-4 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              notice.type === 'ok'
                ? 'border-[#0D9488]/50 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]'
                : 'border-[#D97706]/50 bg-[#FFFBEB] text-[#92400E] dark:bg-[#78350F]/25 dark:text-[#FCD34D]'
            }`}
          >
            {notice.text}
          </div>
        )}
      </section>

      {/* Split View: Form + Inventory Table */}
      <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        <form
          onSubmit={(e) => void handleSaveRow(e)}
          className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              {editingId ? 'Chỉnh sửa mục mẫu' : 'Thêm từ vào Bối cảnh mẫu'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Hủy sửa</span>
              </button>
            )}
          </div>

          <div className="grid gap-2.5">
            <input
              type="text"
              required
              value={contextTitle}
              onChange={(e) => {
                setContextTitle(e.target.value);
                if (!editingId) setContextSlug(slugifyVietnamese(e.target.value));
              }}
              placeholder="Tên bối cảnh (vd: Đầu bếp & Nấu ăn)"
              className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={contextSlug}
                onChange={(e) => setContextSlug(e.target.value)}
                placeholder="Slug (dau-bep-nau-an)"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <input
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                placeholder="Thứ tự"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
            </div>

            <input
              type="text"
              value={contextDescription}
              onChange={(e) => setContextDescription(e.target.value)}
              placeholder="Mô tả ngắn của bối cảnh"
              className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={hanzi}
                onChange={(e) => setHanzi(e.target.value)}
                placeholder="Chữ Hán *"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <input
                type="text"
                value={pinyin}
                onChange={(e) => setPinyin(e.target.value)}
                placeholder="Pinyin có dấu"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={hanViet}
                onChange={(e) => setHanViet(e.target.value)}
                placeholder="Hán Việt"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <input
                type="text"
                required
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
                placeholder="Nghĩa tiếng Việt *"
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
            </div>

            <input
              type="text"
              value={hsk1Anchor}
              onChange={(e) => setHsk1Anchor(e.target.value)}
              placeholder="Câu neo gốc HSK 1"
              className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
            />

            <input
              type="text"
              value={contextSentence}
              onChange={(e) => setContextSentence(e.target.value)}
              placeholder="Câu biến tấu HSK 1+ (chữ Hán)"
              className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
            />

            <input
              type="text"
              value={contextPinyin}
              onChange={(e) => setContextPinyin(e.target.value)}
              placeholder="Pinyin câu biến tấu"
              className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
            />

            <input
              type="text"
              value={contextMeaning}
              onChange={(e) => setContextMeaning(e.target.value)}
              placeholder="Nghĩa câu biến tấu"
              className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
            />

            <input
              type="text"
              value={memoryTip}
              onChange={(e) => setMemoryTip(e.target.value)}
              placeholder="Mẹo nhớ nhanh 1 dòng"
              className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs"
            />

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={isPremium}
                onChange={(e) => setIsPremium(e.target.checked)}
                className="h-4 w-4 accent-[#0F294A]"
              />
              <span>Thuộc gói VIP (Bỏ tích để cho phép Học thử Miễn phí)</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving || missingTable}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{saving ? 'Đang lưu...' : editingId ? 'Cập nhật mẫu' : 'Lưu mẫu mới'}</span>
          </button>
        </form>

        {/* List / Filter */}
        <section className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Danh sách từ mẫu trên Supabase ({visibleRows.length})
            </h3>
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              aria-label="Lọc theo bối cảnh"
              className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold"
            >
              <option value="all">Tất cả bối cảnh ({rows.length})</option>
              {packs.map((p) => (
                <option key={p.context_slug} value={p.context_slug}>
                  {p.context_title}
                </option>
              ))}
            </select>
          </div>

          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-xs text-[var(--text-muted)]">
              Bảng trên Supabase chưa có dòng nào. Hãy nhấn &ldquo;Nạp sẵn 54 mẫu (6 bối cảnh)&rdquo;
              ở trên để đồng bộ danh sách khởi tạo và chỉnh sửa trực tiếp từ iPad.
            </p>
          ) : (
            <div className="max-h-[580px] space-y-2.5 overflow-y-auto pr-1">
              {visibleRows.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-hanzi text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {row.hanzi}
                      </span>
                      <span className="font-semibold text-[#D4AF37]">{row.pinyin}</span>
                      <span className="font-bold text-[#0D9488]">{row.meaning}</span>
                      {row.is_premium ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#B45309] dark:text-[#D4AF37]">
                          <Lock className="h-2.5 w-2.5" /> VIP
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-[#0D9488]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#0D9488]">
                          <Unlock className="h-2.5 w-2.5" /> Miễn phí
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      <strong>{row.context_title}</strong> · Gốc: {row.hsk1_anchor || '—'} → Biến tấu:{' '}
                      {row.context_sentence || '—'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditRow(row)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer hover:border-[#D4AF37]"
                      title="Sửa"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    {confirmDeleteId === row.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteRow(row.id)}
                          className="rounded bg-[#D97706] px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                        >
                          Xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded border px-2 py-1 text-[10px] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(row.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer hover:border-[#D97706]"
                        title="Xóa"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
