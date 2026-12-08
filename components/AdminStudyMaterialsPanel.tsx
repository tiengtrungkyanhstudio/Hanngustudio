'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  FolderOpen,
  Headphones,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { STUDY_MATERIALS_SETUP_SQL } from '@/lib/learningSql';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  STUDY_MATERIAL_CATEGORIES,
  normalizeStudyMaterialRecord,
  sanitizeMediaUrl,
  type StudyMaterialCategory,
  type StudyMaterialFormat,
  type StudyMaterialRecord,
} from '@/lib/types';

const HSK_MATERIAL_LEVELS = [1, 2, 3, 4, 5, 6] as const;

export function AdminStudyMaterialsPanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [materials, setMaterials] = useState<StudyMaterialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<StudyMaterialCategory>('Giáo trình PDF');
  const [fileFormat, setFileFormat] = useState<StudyMaterialFormat>('pdf');
  const [hskLevel, setHskLevel] = useState<number>(1);
  const [fileUrl, setFileUrl] = useState('');
  const [requireLogin, setRequireLogin] = useState<boolean>(true);

  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadMaterials = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('study_materials')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('study_materials')
        ) {
          setMissingTable(true);
        } else {
          setNotice({ type: 'error', text: error.message });
        }
        return;
      }

      setMissingTable(false);
      const parsed = (data ?? [])
        .map((row) => normalizeStudyMaterialRecord(row as Record<string, unknown>))
        .filter((item): item is StudyMaterialRecord => Boolean(item));
      setMaterials(parsed);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMaterials();
  }, [loadMaterials]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(STUDY_MATERIALS_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin) return;

    const cleanTitle = title.trim();
    const safeUrl = sanitizeMediaUrl(fileUrl);
    if (!cleanTitle || !safeUrl) {
      setNotice({
        type: 'error',
        text: 'Vui lòng nhập Tiêu đề và Đường dẫn URL hợp lệ (bắt đầu bằng https:// hoặc /).',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('study_materials')
        .insert({
          title: cleanTitle,
          description: description.trim(),
          category,
          file_format: fileFormat,
          hsk_level: hskLevel,
          file_url: safeUrl,
          require_login: requireLogin,
        })
        .select('*')
        .single();

      if (error) {
        setNotice({ type: 'error', text: `Lỗi lưu study_materials: ${error.message}` });
        return;
      }

      const normalized = data
        ? normalizeStudyMaterialRecord(data as Record<string, unknown>)
        : null;
      if (normalized) {
        setMaterials((prev) => [normalized, ...prev]);
      } else {
        await loadMaterials();
      }

      setTitle('');
      setDescription('');
      setFileUrl('');
      setNotice({
        type: 'success',
        text: 'Đã thêm tài liệu mới vào kho study_materials và đồng bộ ra trang /tai-lieu.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMaterial = async (id: string) => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setDeletingId(id);
    setNotice(null);
    try {
      const { error } = await supabase.from('study_materials').delete().eq('id', id);
      if (error) {
        setNotice({ type: 'error', text: `Không thể xóa tài liệu: ${error.message}` });
        return;
      }
      setMaterials((prev) => prev.filter((m) => m.id !== id));
      setConfirmDeleteId(null);
      setNotice({ type: 'success', text: 'Đã xóa tài liệu khỏi bảng study_materials.' });
    } finally {
      setDeletingId(null);
    }
  };

  if (!isAdmin) return null;

  return (
    <section
      aria-labelledby="admin-study-materials-heading"
      className="rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
            <FolderOpen className="h-4 w-4" />
            <span>Bảng Supabase: study_materials</span>
          </div>
          <h2
            id="admin-study-materials-heading"
            className="font-display mt-1 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]"
          >
            Quản lý Kho Tài Liệu (PDF / MP3)
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Thêm giáo trình PDF, file nghe MP3 hoặc link Google Drive để hiển thị tại trang Kho tài
            liệu học viên.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/tai-lieu"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
          >
            <span>Mở /tai-lieu</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => void loadMaterials()}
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
              Chưa có bảng study_materials trên Supabase. Sao chép SQL bên dưới chạy trong
              Supabase SQL Editor để kích hoạt.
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

      {/* Add New Material Form */}
      <form onSubmit={handleAddMaterial} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="sm-title"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Tiêu đề tài liệu
            </label>
            <input
              id="sm-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Giáo trình HSK 1 chuẩn – Bản PDF đầy đủ"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
            />
          </div>

          <div>
            <label
              htmlFor="sm-url"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Đường dẫn file URL (Google Drive / link tải trực tiếp)
            </label>
            <input
              id="sm-url"
              type="url"
              required
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/..."
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="sm-category"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Loại tài liệu
            </label>
            <select
              id="sm-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as StudyMaterialCategory)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-ink)]"
            >
              {STUDY_MATERIAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sm-format"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Định dạng
            </label>
            <select
              id="sm-format"
              value={fileFormat}
              onChange={(e) => setFileFormat(e.target.value as StudyMaterialFormat)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-ink)]"
            >
              <option value="pdf">pdf (Tài liệu PDF)</option>
              <option value="mp3">mp3 (File nghe Audio)</option>
              <option value="link">link (Google Drive / Liên kết)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="sm-hsk"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Cấp độ HSK
            </label>
            <select
              id="sm-hsk"
              value={hskLevel}
              onChange={(e) => setHskLevel(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-ink)]"
            >
              {HSK_MATERIAL_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  HSK {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="sm-desc"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
          >
            Mô tả ngắn
          </label>
          <textarea
            id="sm-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Gồm 15 bài học kèm đáp án chi tiết và từ vựng ôn tập..."
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-ink)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            role="switch"
            aria-checked={requireLogin}
            onClick={() => setRequireLogin((prev) => !prev)}
            className={`inline-flex min-h-[44px] items-center gap-3 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              requireLogin
                ? 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                requireLogin ? 'bg-[#D4AF37]' : 'bg-[#CBD5E1] dark:bg-[#475569]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                  requireLogin ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </span>
            <span>Bắt buộc đăng nhập mới được tải</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-55 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4 text-[#D4AF37]" />
            <span>{saving ? 'Đang lưu...' : 'Thêm tài liệu vào kho'}</span>
          </button>
        </div>
      </form>

      {/* Inventory List */}
      <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--text-ink)]">
            Danh sách tài liệu trong study_materials ({materials.length})
          </h3>
        </div>

        {loading ? (
          <p className="py-4 text-xs text-[var(--text-muted)]">Đang tải danh sách...</p>
        ) : materials.length === 0 ? (
          <p className="py-4 text-xs text-[var(--text-muted)]">
            Chưa có tài liệu nào trong bảng study_materials.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            {materials.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/60 bg-[#0F294A] text-[#D4AF37]">
                    {item.file_format === 'mp3' ? (
                      <Headphones className="h-4 w-4" />
                    ) : item.file_format === 'link' ? (
                      <Link2 className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </span>

                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-bold text-[var(--text-ink)]">
                      {item.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span>HSK {item.hsk_level}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{item.file_format}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {item.download_count.toLocaleString('vi-VN')} lượt tải
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        {item.require_login ? (
                          <>
                            <Lock className="h-3 w-3" />
                            <span>Thành viên</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="h-3 w-3" />
                            <span>Miễn phí</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={item.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Mở</span>
                  </a>

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => void handleDeleteMaterial(item.id)}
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
