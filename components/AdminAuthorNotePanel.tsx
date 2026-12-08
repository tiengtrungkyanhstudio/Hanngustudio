'use client';

import React, { useEffect, useState } from 'react';
import { Feather, Save } from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { DEFAULT_SITE_SETTINGS } from '@/lib/types';

export function AdminAuthorNotePanel() {
  const { user, profile } = useAuth();
  const { settings, saveAuthorNote } = useSiteSettings();

  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [visible, setVisible] = useState<boolean>(settings.author_note_visible);
  const [title, setTitle] = useState<string>(
    settings.author_note_title || DEFAULT_SITE_SETTINGS.author_note_title
  );
  const [content, setContent] = useState<string>(settings.author_note_content || '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(
    null
  );

  useEffect(() => {
    setVisible(Boolean(settings.author_note_visible));
    setTitle(settings.author_note_title || DEFAULT_SITE_SETTINGS.author_note_title);
    setContent(settings.author_note_content || '');
  }, [
    settings.author_note_visible,
    settings.author_note_title,
    settings.author_note_content,
  ]);

  if (!isAdmin) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    if (visible && !content.trim()) {
      setNotice({
        type: 'warning',
        text: 'Vui lòng nhập nội dung lời nhắn trước khi bật hiển thị ở cuối trang.',
      });
      return;
    }

    setSaving(true);
    try {
      const result = await saveAuthorNote({
        author_note_title: title.trim() || DEFAULT_SITE_SETTINGS.author_note_title,
        author_note_content: content,
        author_note_visible: visible,
      });

      if (!result.usedLocalFallback) {
        setNotice({
          type: 'success',
          text: 'Đã cập nhật lời nói của tác giả thành công!',
        });
      } else {
        setNotice({
          type: 'success',
          text: `Đã cập nhật lời nói của tác giả thành công! (${
            result.supabaseError
              ? `Ghi chú đồng bộ: ${result.supabaseError}`
              : 'Đã lưu cục bộ trên trình duyệt'
          })`,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby="admin-author-note-heading"
      className="rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9A7B16] dark:text-[#D4AF37]">
            <Feather className="h-4 w-4" />
            <span>Tùy chỉnh cuối trang (site_settings · id = 1)</span>
          </div>
          <h2
            id="admin-author-note-heading"
            className="font-display mt-1 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]"
          >
            Lời nói của tác giả (Cuối trang)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            Soạn lời nhắn gửi học viên hiển thị trang trọng ngay phía trên chân trang bản quyền.
            Hỗ trợ xuống dòng tự nhiên theo từng đoạn văn.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={visible}
          onClick={() => setVisible((prev) => !prev)}
          className={`inline-flex min-h-[44px] items-center gap-3 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            visible
              ? 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              visible ? 'bg-[#D4AF37]' : 'bg-[#CBD5E1] dark:bg-[#475569]'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                visible ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </span>
          <span>Hiển thị mục này ở cuối trang</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="author-note-title-input"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
          >
            Tiêu đề mục
          </label>
          <input
            id="author-note-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="Lời nói của tác giả"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm font-medium text-[var(--text-ink)] placeholder:text-[var(--text-muted)]/60"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="author-note-content-input"
              className="block text-xs font-semibold text-[var(--text-ink)]"
            >
              Nội dung lời nhắn gửi học viên
            </label>
            <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
              {content.length} ký tự
            </span>
          </div>
          <textarea
            id="author-note-content-input"
            rows={6}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Chào các bạn học viên thân mến,&#10;&#10;Chúc các bạn có những giờ học tiếng Trung thật hiệu quả và nhiều niềm vui cùng Hán Ngữ Studio..."
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-3 text-sm leading-relaxed text-[var(--text-ink)] placeholder:text-[var(--text-muted)]/60"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[var(--text-muted)]">
            Trạng thái hiện tại:{' '}
            <strong className="text-[var(--text-ink)]">
              {visible && content.trim()
                ? 'Đang hiển thị ở cuối trang'
                : visible
                ? 'Chưa có nội dung nên tạm ẩn'
                : 'Đang ẩn khỏi cuối trang'}
            </strong>
          </p>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D4AF37]/80 bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-4 w-4 text-[#D4AF37]" />
            <span>{saving ? 'Đang lưu...' : 'Lưu lời nói của tác giả'}</span>
          </button>
        </div>

        {notice && (
          <p
            role="status"
            className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              notice.type === 'success'
                ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                : 'border-[#B45309]/35 bg-[#FFFBEB] text-[#92400E] dark:border-[#F59E0B]/40 dark:bg-[#92400E]/20 dark:text-[#FDE68A]'
            }`}
          >
            {notice.text}
          </p>
        )}
      </form>
    </section>
  );
}
