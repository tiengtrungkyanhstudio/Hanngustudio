'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Edit3,
  Eye,
  EyeOff,
  PlayCircle,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { NDDV_AND_GUIDES_SQL } from '@/lib/learningSql';
import {
  DEFAULT_GUIDE_VIDEOS,
  loadGuideVideos,
  type GuideVideoRecord,
} from '@/lib/nddvData';
import { slugifyVietnamese } from '@/lib/types';

export function AdminGuideVideosPanel() {
  const { user } = useAuth();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));

  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<GuideVideoRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [missingTable, setMissingTable] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [durationLabel, setDurationLabel] = useState('03:30');
  const [description, setDescription] = useState('');
  const [step1, setStep1] = useState('');
  const [step2, setStep2] = useState('');
  const [step3, setStep3] = useState('');
  const [targetRoute, setTargetRoute] = useState('/luyen-tap-nddv');
  const [orderIndex, setOrderIndex] = useState(1);
  const [isActive, setIsActive] = useState(true);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await loadGuideVideos(true);
      setMissingTable(res.missingTable);
      setRows(res.fromSupabase ? res.videos : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin || !open) return;
    void loadRows();
  }, [isAdmin, loadRows, open]);

  if (!isAdmin) return null;

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setVideoUrl('');
    setDurationLabel('03:30');
    setDescription('');
    setStep1('');
    setStep2('');
    setStep3('');
    setTargetRoute('/luyen-tap-nddv');
    setOrderIndex(rows.length + 1);
    setIsActive(true);
  };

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
      const payload = DEFAULT_GUIDE_VIDEOS.map((v) => ({
        slug: v.slug,
        title: v.title,
        description: v.description,
        video_url: v.video_url,
        duration_label: v.duration_label,
        summary_steps: v.summary_steps,
        target_route: v.target_route,
        order_index: v.order_index,
        is_active: v.is_active,
      }));
      const { error } = await supabase
        .from('guide_videos')
        .upsert(payload, { onConflict: 'slug' });
      if (error) {
        setNotice({ type: 'err', text: error.message });
        return;
      }
      setNotice({ type: 'ok', text: `Đã nạp sẵn ${payload.length} mục video hướng dẫn.` });
      await loadRows();
    } finally {
      setSeeding(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabaseClient();
    if (!supabase || !title.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const cleanSlug = slug.trim() || slugifyVietnamese(title) || `video-${Date.now()}`;
      const record = {
        slug: cleanSlug,
        title: title.trim(),
        description: description.trim(),
        video_url: videoUrl.trim(),
        duration_label: durationLabel.trim(),
        summary_steps: [step1, step2, step3].map((s) => s.trim()).filter(Boolean),
        target_route: targetRoute.trim(),
        order_index: Math.max(0, Number(orderIndex) || 0),
        is_active: isActive,
        updated_at: new Date().toISOString(),
      };
      const { error } = editingId
        ? await supabase.from('guide_videos').update(record).eq('id', editingId)
        : await supabase.from('guide_videos').upsert(record, { onConflict: 'slug' });
      if (error) {
        setNotice({ type: 'err', text: error.message });
        return;
      }
      setNotice({ type: 'ok', text: `Đã lưu hướng dẫn "${record.title}".` });
      resetForm();
      await loadRows();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (row: GuideVideoRecord) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { error } = await supabase
      .from('guide_videos')
      .update({ is_active: !row.is_active, updated_at: new Date().toISOString() })
      .eq('id', row.id);
    if (!error) {
      await loadRows();
    }
  };

  const handleDelete = async (id: string) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { error } = await supabase.from('guide_videos').delete().eq('id', id);
    if (error) {
      setNotice({ type: 'err', text: error.message });
      return;
    }
    setConfirmDeleteId(null);
    setNotice({ type: 'ok', text: 'Đã xóa mục video hướng dẫn.' });
    await loadRows();
  };

  return (
    <section className="rounded-xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <PlayCircle className="h-5 w-5 text-[#D4AF37]" />
          <div>
            <h2 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Quản Lý Video Hướng Dẫn (/huong-dan) — Admin
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Dán link YouTube Unlisted, sửa 3 bước tóm tắt và bật/tắt hiển thị ngay từ iPad.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex min-h-[38px] items-center rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3.5 text-xs font-bold text-[#FAF8F5] cursor-pointer"
        >
          {open ? 'Thu gọn' : 'Mở quản lý Video'}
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
              <span>{copiedSql ? 'Đã chép SQL' : 'Sao chép SQL bảng NDĐV & Video'}</span>
            </button>

            <button
              type="button"
              disabled={seeding || missingTable}
              onClick={() => void handleSeedDefaults()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 text-xs font-bold text-[#FAF8F5] disabled:opacity-50 cursor-pointer"
            >
              <Database className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>{seeding ? 'Đang nạp...' : 'Nạp 5 video mẫu'}</span>
            </button>

            <button
              type="button"
              onClick={() => void loadRows()}
              className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer"
              title="Tải lại"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {missingTable && (
            <div className="rounded-lg border border-[#D97706]/50 bg-[#FFFBEB] p-3 text-xs text-[#92400E] dark:bg-[#78350F]/25 dark:text-[#FCD34D]">
              Bảng <code>guide_videos</code> chưa được tạo trên Supabase. Sao chép SQL phía trên và chạy 1 lần trong SQL Editor.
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

          <div className="grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F294A] dark:text-[#D4AF37]">
                  {editingId ? 'Sửa Video hướng dẫn' : 'Thêm Video mới'}
                </h3>
                {editingId && (
                  <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-xs cursor-pointer">
                    <X className="h-3.5 w-3.5" /> Hủy
                  </button>
                )}
              </div>

              <input
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!editingId) setSlug(slugifyVietnamese(e.target.value));
                }}
                placeholder="Tiêu đề video *"
                className="min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="Slug"
                  className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
                />
                <input
                  type="text"
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  placeholder="Thời lượng (03:20)"
                  className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
                />
              </div>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="Link YouTube Unlisted (youtu.be/... hoặc youtube.com/watch?v=...)"
                className="min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả ngắn 1 dòng"
                className="min-h-[38px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                value={step1}
                onChange={(e) => setStep1(e.target.value)}
                placeholder="Bước 1 tóm tắt"
                className="min-h-[36px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                value={step2}
                onChange={(e) => setStep2(e.target.value)}
                placeholder="Bước 2 tóm tắt"
                className="min-h-[36px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="text"
                value={step3}
                onChange={(e) => setStep3(e.target.value)}
                placeholder="Bước 3 tóm tắt"
                className="min-h-[36px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={targetRoute}
                  onChange={(e) => setTargetRoute(e.target.value)}
                  placeholder="Route (/luyen-tap-nddv)"
                  className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  value={orderIndex}
                  onChange={(e) => setOrderIndex(Number(e.target.value) || 0)}
                  placeholder="Thứ tự"
                  className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#0F294A]"
                />
                <span>Hiển thị công khai trên /huong-dan</span>
              </label>

              <button
                type="submit"
                disabled={saving || missingTable}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 text-xs font-bold text-[#0F294A] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{saving ? 'Đang lưu...' : editingId ? 'Cập nhật Video' : 'Lưu Video mới'}</span>
              </button>
            </form>

            <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {rows.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-xs text-[var(--text-muted)]">
                  Chưa có dòng dữ liệu nào trên Supabase (người dùng đang xem 5 mục hướng dẫn mặc định).
                </p>
              ) : (
                rows.map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        #{row.order_index} · {row.title}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {row.video_url || 'Chưa gắn link YouTube'} · {row.duration_label || '—'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(row)}
                        title={row.is_active ? 'Đang hiện — bấm để ẩn' : 'Đang ẩn — bấm để hiện'}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
                      >
                        {row.is_active ? <Eye className="h-3.5 w-3.5 text-[#0D9488]" /> : <EyeOff className="h-3.5 w-3.5 text-[var(--text-muted)]" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(row.id);
                          setTitle(row.title);
                          setSlug(row.slug);
                          setVideoUrl(row.video_url);
                          setDurationLabel(row.duration_label);
                          setDescription(row.description);
                          setStep1(row.summary_steps[0] ?? '');
                          setStep2(row.summary_steps[1] ?? '');
                          setStep3(row.summary_steps[2] ?? '');
                          setTargetRoute(row.target_route);
                          setOrderIndex(row.order_index);
                          setIsActive(row.is_active);
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {confirmDeleteId === row.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDelete(row.id)}
                          className="rounded bg-[#D97706] px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                        >
                          Xác nhận xóa
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(row.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
