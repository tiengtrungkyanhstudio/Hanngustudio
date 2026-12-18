'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Plus,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { NDDV_AND_GUIDES_SQL } from '@/lib/learningSql';
import {
  DEFAULT_NDDV_EXERCISES,
  loadNddvExercises,
  NDDV_CONTEXT_OPTIONS,
  normalizeNddvExerciseRow,
  type NddvExerciseType,
  type NddvHskLevel,
  type NddvPillar,
} from '@/lib/nddvData';

export function AdminNddvExercisesPanel() {
  const { user } = useAuth();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));

  const [open, setOpen] = useState(false);
  const [totalDbRows, setTotalDbRows] = useState(0);
  const [missingTable, setMissingTable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [mode, setMode] = useState<'form' | 'json'>('form');

  // Single exercise form
  const [hskLevel, setHskLevel] = useState<NddvHskLevel>(1);
  const [contextTag, setContextTag] = useState('doi-song');
  const [pillar, setPillar] = useState<NddvPillar>('doc');
  const [exerciseType, setExerciseType] = useState<NddvExerciseType>('reverse_pair');
  const [hanzi, setHanzi] = useState('');
  const [pinyin, setPinyin] = useState('');
  const [hanViet, setHanViet] = useState('');
  const [meaningVi, setMeaningVi] = useState('');
  const [promptVi, setPromptVi] = useState('');
  const [grammarNote, setGrammarNote] = useState('');
  const [pairHanzi, setPairHanzi] = useState('');
  const [pairPinyin, setPairPinyin] = useState('');
  const [pairMeaning, setPairMeaning] = useState('');
  const [isFreeSample, setIsFreeSample] = useState(false);

  // Bulk JSON paste
  const [jsonInput, setJsonInput] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await loadNddvExercises();
      setMissingTable(res.missingTable);
      setTotalDbRows(res.fromSupabase ? res.exercises.length : 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin || !open) return;
    void loadSummary();
  }, [isAdmin, loadSummary, open]);

  if (!isAdmin) return null;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(NDDV_AND_GUIDES_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setNotice({ type: 'err', text: 'Không thể chép SQL tự động.' });
    }
  };

  const handleSeedDefaults = async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    setSeeding(true);
    setNotice(null);
    try {
      const payload = DEFAULT_NDDV_EXERCISES.map((ex) => ({
        hsk_level: ex.hsk_level,
        context_tag: ex.context_tag,
        pillar: ex.pillar,
        exercise_type: ex.exercise_type,
        hanzi: ex.hanzi,
        pinyin: ex.pinyin,
        han_viet: ex.han_viet,
        meaning_vi: ex.meaning_vi,
        prompt_vi: ex.prompt_vi,
        keywords_vi: ex.keywords_vi,
        tile_tokens: ex.tile_tokens,
        reverse_pair_hanzi: ex.reverse_pair_hanzi,
        reverse_pair_pinyin: ex.reverse_pair_pinyin,
        reverse_pair_meaning: ex.reverse_pair_meaning,
        distractor_options: ex.distractor_options,
        grammar_note: ex.grammar_note,
        is_free_sample: ex.is_free_sample,
        sort_order: ex.sort_order,
      }));
      const { error } = await supabase.from('hsk_nddv_exercises').insert(payload);
      if (error) {
        setNotice({ type: 'err', text: error.message });
        return;
      }
      setNotice({
        type: 'ok',
        text: `Đã nạp thành công ${payload.length} bài tập NDĐV HSK 1–3 vào Supabase.`,
      });
      await loadSummary();
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabaseClient();
    if (!supabase || !hanzi.trim() || !meaningVi.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const { error } = await supabase.from('hsk_nddv_exercises').insert({
        hsk_level: hskLevel,
        context_tag: contextTag,
        pillar,
        exercise_type: exerciseType,
        hanzi: hanzi.trim(),
        pinyin: pinyin.trim(),
        han_viet: hanViet.trim(),
        meaning_vi: meaningVi.trim(),
        prompt_vi: promptVi.trim() || `Chọn đáp án đúng cho "${meaningVi.trim()}":`,
        reverse_pair_hanzi: pairHanzi.trim(),
        reverse_pair_pinyin: pairPinyin.trim(),
        reverse_pair_meaning: pairMeaning.trim(),
        grammar_note: grammarNote.trim(),
        is_free_sample: isFreeSample,
        sort_order: totalDbRows + 1,
      });
      if (error) {
        setNotice({ type: 'err', text: error.message });
        return;
      }
      setNotice({ type: 'ok', text: `Đã thêm bài tập "${hanzi.trim()}" (HSK ${hskLevel}).` });
      setHanzi('');
      setPinyin('');
      setHanViet('');
      setMeaningVi('');
      setPromptVi('');
      setGrammarNote('');
      setPairHanzi('');
      setPairPinyin('');
      setPairMeaning('');
      await loadSummary();
    } finally {
      setSaving(false);
    }
  };

  const handleBulkJsonImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    setNotice(null);
    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(jsonInput);
    } catch {
      setNotice({ type: 'err', text: 'JSON chưa đúng định dạng. Vui lòng dán một mảng [ { ... } ].' });
      return;
    }
    if (!Array.isArray(parsedRaw) || parsedRaw.length === 0) {
      setNotice({ type: 'err', text: 'Hãy dán mảng JSON chứa ít nhất 1 bài tập.' });
      return;
    }

    const validRows = parsedRaw
      .map((item, idx) =>
        item && typeof item === 'object'
          ? normalizeNddvExerciseRow(item as Record<string, unknown>, totalDbRows + idx)
          : null
      )
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .map((ex) => ({
        hsk_level: ex.hsk_level,
        context_tag: ex.context_tag,
        pillar: ex.pillar,
        exercise_type: ex.exercise_type,
        hanzi: ex.hanzi,
        pinyin: ex.pinyin,
        han_viet: ex.han_viet,
        meaning_vi: ex.meaning_vi,
        prompt_vi: ex.prompt_vi,
        keywords_vi: ex.keywords_vi,
        tile_tokens: ex.tile_tokens,
        reverse_pair_hanzi: ex.reverse_pair_hanzi,
        reverse_pair_pinyin: ex.reverse_pair_pinyin,
        reverse_pair_meaning: ex.reverse_pair_meaning,
        distractor_options: ex.distractor_options,
        grammar_note: ex.grammar_note,
        is_free_sample: ex.is_free_sample,
        sort_order: ex.sort_order,
      }));

    if (validRows.length === 0) {
      setNotice({ type: 'err', text: 'Không tìm thấy dòng hợp lệ (cần ít nhất hanzi và meaning_vi).' });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('hsk_nddv_exercises').insert(validRows);
      if (error) {
        setNotice({ type: 'err', text: error.message });
        return;
      }
      setNotice({ type: 'ok', text: `Đã nhập thành công ${validRows.length} bài tập NDĐV.` });
      setJsonInput('');
      await loadSummary();
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-[#D4AF37]" />
          <div>
            <h2 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Thêm Nhanh Bài Tập HSK 1–3 &amp; Cặp Đảo Từ (NDĐV) — Admin
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Nhập form gọn hoặc dán JSON hàng loạt vào bảng <code>hsk_nddv_exercises</code>.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex min-h-[38px] items-center rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3.5 text-xs font-bold text-[#FAF8F5] cursor-pointer"
        >
          {open ? 'Thu gọn' : 'Mở nhập bài tập'}
        </button>
      </div>

      {open && (
        <div className="mt-4 space-y-4 border-t border-[var(--border-hairline)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold cursor-pointer"
            >
              {copiedSql ? <Check className="h-3.5 w-3.5 text-[#0D9488]" /> : <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />}
              <span>{copiedSql ? 'Đã chép SQL' : 'Sao chép SQL bảng NDĐV'}</span>
            </button>
            <button
              type="button"
              disabled={seeding || missingTable}
              onClick={() => void handleSeedDefaults()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 text-xs font-bold text-[#FAF8F5] disabled:opacity-50 cursor-pointer"
            >
              <Database className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>{seeding ? 'Đang nạp...' : `Nạp sẵn ${DEFAULT_NDDV_EXERCISES.length} bài tập mẫu`}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadSummary()}
              className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <span className="text-xs text-[var(--text-muted)]">
              Đang có trên Supabase: <strong>{totalDbRows}</strong> câu
            </span>
          </div>

          {missingTable && (
            <div className="rounded-lg border border-[#D97706]/50 bg-[#FFFBEB] p-3 text-xs text-[#92400E] dark:bg-[#78350F]/25 dark:text-[#FCD34D]">
              Bảng <code>hsk_nddv_exercises</code> chưa tạo trên Supabase (web vẫn dùng sẵn 48 bài mẫu tích hợp).
            </div>
          )}

          {notice && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                notice.type === 'ok'
                  ? 'border-[#0D9488]/50 bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-[#D97706]/50 bg-[#FFFBEB] text-[#92400E]'
              }`}
            >
              {notice.text}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('form')}
              className={`min-h-[36px] rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                mode === 'form' ? 'bg-[#0F294A] text-white' : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
              }`}
            >
              Nhập từng câu
            </button>
            <button
              type="button"
              onClick={() => setMode('json')}
              className={`min-h-[36px] rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                mode === 'json' ? 'bg-[#0F294A] text-white' : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
              }`}
            >
              Dán JSON hàng loạt
            </button>
          </div>

          {mode === 'form' ? (
            <form onSubmit={(e) => void handleSaveSingle(e)} className="grid gap-2.5 sm:grid-cols-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <select
                value={hskLevel}
                onChange={(e) => setHskLevel(Number(e.target.value) as NddvHskLevel)}
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs"
              >
                <option value={1}>HSK 1 (3.0)</option>
                <option value={2}>HSK 2 (3.0)</option>
                <option value={3}>HSK 3 (3.0)</option>
              </select>
              <select
                value={pillar}
                onChange={(e) => setPillar(e.target.value as NddvPillar)}
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs"
              >
                <option value="nghe">Nghe (N)</option>
                <option value="doc">Đọc (Đ)</option>
                <option value="dich">Dịch (D)</option>
                <option value="viet">Viết (V)</option>
              </select>
              <select
                value={exerciseType}
                onChange={(e) => setExerciseType(e.target.value as NddvExerciseType)}
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs"
              >
                <option value="reverse_pair">Cặp từ đảo chữ</option>
                <option value="reverse_recall">Đảo chiều truy hồi</option>
                <option value="speaking_audio">Nói (Audio Blob)</option>
                <option value="type_pinyin">Gõ Pinyin</option>
                <option value="type_hanzi">Gõ chữ Hán</option>
                <option value="zh_to_vi">Dịch Trung → Việt</option>
                <option value="vi_to_zh">Dịch Việt → Trung</option>
              </select>

              <select
                value={contextTag}
                onChange={(e) => setContextTag(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs"
              >
                {NDDV_CONTEXT_OPTIONS.filter((c) => c.slug !== 'all').map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={hanzi}
                onChange={(e) => setHanzi(e.target.value)}
                placeholder="Chữ Hán chuẩn *"
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                value={pinyin}
                onChange={(e) => setPinyin(e.target.value)}
                placeholder="Pinyin có dấu"
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                value={hanViet}
                onChange={(e) => setHanViet(e.target.value)}
                placeholder="Hán Việt"
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                required
                value={meaningVi}
                onChange={(e) => setMeaningVi(e.target.value)}
                placeholder="Nghĩa tiếng Việt *"
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs sm:col-span-2"
              />
              <input
                type="text"
                value={promptVi}
                onChange={(e) => setPromptVi(e.target.value)}
                placeholder="Câu đề bài / ngữ cảnh ngắn"
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs sm:col-span-3"
              />
              <input
                type="text"
                value={pairHanzi}
                onChange={(e) => setPairHanzi(e.target.value)}
                placeholder="Chữ đảo dễ nhầm (vd: 奶牛)"
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                value={pairPinyin}
                onChange={(e) => setPairPinyin(e.target.value)}
                placeholder="Pinyin chữ đảo (vd: nǎiniú)"
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                value={pairMeaning}
                onChange={(e) => setPairMeaning(e.target.value)}
                placeholder="Nghĩa chữ đảo (vd: con bò sữa)"
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                value={grammarNote}
                onChange={(e) => setGrammarNote(e.target.value)}
                placeholder="Ghi chú ngữ pháp / mẹo phân biệt 1 dòng"
                className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs sm:col-span-2"
              />
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFreeSample}
                  onChange={(e) => setIsFreeSample(e.target.checked)}
                  className="h-4 w-4 accent-[#0F294A]"
                />
                <span>Cho học thử miễn phí</span>
              </label>

              <button
                type="submit"
                disabled={saving || missingTable}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 text-xs font-bold text-[#0F294A] disabled:opacity-50 cursor-pointer sm:col-span-3"
              >
                <Plus className="h-4 w-4" />
                <span>{saving ? 'Đang lưu...' : 'Thêm bài tập vào Supabase'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleBulkJsonImport(e)} className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <textarea
                rows={6}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder={`[{"hsk_level":2,"context_tag":"doi-song","pillar":"doc","exercise_type":"reverse_pair","hanzi":"牛奶","pinyin":"niúnǎi","meaning_vi":"sữa bò","reverse_pair_hanzi":"奶牛","reverse_pair_pinyin":"nǎiniú","reverse_pair_meaning":"con bò sữa","grammar_note":"Danh từ chính đứng sau.","is_free_sample":false}]`}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 font-mono text-xs"
              />
              <button
                type="submit"
                disabled={saving || missingTable}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 text-xs font-bold text-[#0F294A] disabled:opacity-50 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>{saving ? 'Đang nạp...' : 'Nhập mảng JSON vào Supabase'}</span>
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
