'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, FileAudio, FileText, Lock, Play } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  HSK_LEVELS,
  formatHskLabel,
  formatHskOptionLabel,
  normalizeHskLevel,
  type StudyDocument,
} from '@/lib/types';

export default function DocumentsPage() {
  const { user, loading: authLoading, configured } = useAuth();
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedHsk, setSelectedHsk] = useState<number | 'all'>('all');
  const [selectedType, setSelectedType] = useState<'all' | 'pdf' | 'mp3'>('all');
  const [activeDoc, setActiveDoc] = useState<StudyDocument | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [signingId, setSigningId] = useState<string | null>(null);
  const [signError, setSignError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    let mounted = true;
    const fetchDocuments = async () => {
      setLoadingDocs(true);
      setErrorMsg(null);
      const { data, error } = await supabase
        .from('documents')
        .select('id, title, description, hsk_level, file_path, file_type, requires_login')
        .order('hsk_level', { ascending: true })
        .order('title', { ascending: true });

      if (!mounted) return;
      if (error) {
        setErrorMsg(error.message);
      } else if (data) {
        setDocuments(data as StudyDocument[]);
      }
      setLoadingDocs(false);
    };

    void fetchDocuments();
    return () => {
      mounted = false;
    };
  }, [authLoading, user]);

  const filteredDocs = useMemo(() => {
    return documents.filter((doc) => {
      const lvl = normalizeHskLevel(doc.hsk_level);
      if (selectedHsk !== 'all' && lvl !== selectedHsk) return false;
      const typeLower = (doc.file_type || '').toLowerCase();
      if (selectedType === 'pdf' && !typeLower.includes('pdf')) return false;
      if (selectedType === 'mp3' && !typeLower.includes('mp3') && !typeLower.includes('audio')) {
        return false;
      }
      return true;
    });
  }, [documents, selectedHsk, selectedType]);

  const handleOpenDocument = useCallback(async (doc: StudyDocument) => {
    setActiveDoc(doc);
    setSignedUrl(null);
    setSignError(null);
    setSigningId(doc.id);

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setSigningId(null);
      setSignError('Chưa kết nối được Supabase.');
      return;
    }

    const { data, error } = await supabase.storage
      .from('tai-lieu')
      .createSignedUrl(doc.file_path, 3600);

    setSigningId(null);
    if (error || !data?.signedUrl) {
      setSignError(
        error?.message || 'Không thể tạo liên kết tải tạm thời từ bucket tai-lieu.'
      );
      return;
    }

    setSignedUrl(data.signedUrl);
  }, []);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-muted)]">
          Đang kiểm tra phiên đăng nhập...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--accent-seal)]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-[var(--text-ink)]">
            Kho tài liệu dành riêng cho học viên
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
            Khách chưa đăng nhập chỉ có thể xem các bài học công khai trên trang chủ. Vui lòng
            đăng nhập hoặc tạo tài khoản học viên để xem và tải giáo trình PDF cùng file nghe MP3.
          </p>

          {!configured && (
            <p className="mt-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-muted)]">
              Lưu ý: Cần thiết lập NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dang-nhap"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-seal-hover)]"
            >
              Đăng nhập ngay
            </Link>
            <Link
              href="/dang-ky"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Đăng ký miễn phí
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center px-4 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)]"
            >
              Xem bài học công khai
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isMp3Active = activeDoc
    ? activeDoc.file_type.toLowerCase().includes('mp3') ||
      activeDoc.file_type.toLowerCase().includes('audio')
    : false;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-6 flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Tài liệu nội bộ · Bucket tai-lieu (Signed URL bảo mật)
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[var(--text-ink)] sm:text-3xl">
            Kho tài liệu PDF & Audio MP3
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo cấp độ HSK"
            value={selectedHsk === 'all' ? 'all' : String(selectedHsk)}
            onChange={(e) =>
              setSelectedHsk(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="min-h-[44px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-base font-medium text-[var(--text-ink)]"
          >
            <option value="all">Tất cả HSK (1–9)</option>
            {HSK_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {formatHskOptionLabel(lvl)}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
            {(['all', 'pdf', 'mp3'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedType(t)}
                className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedType === t
                    ? 'bg-[var(--bg-surface)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                {t === 'all' ? 'Tất cả' : t.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]"
        >
          Không thể tải danh sách tài liệu: {errorMsg}
        </div>
      )}

      {loadingDocs ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-muted)]">
          Đang tải danh sách tài liệu...
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
          Chưa có tài liệu nào phù hợp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="split-view-grid">
          {/* Left Column: Documents List */}
          <div className="space-y-3">
            {filteredDocs.map((doc) => {
              const isAudio =
                doc.file_type.toLowerCase().includes('mp3') ||
                doc.file_type.toLowerCase().includes('audio');
              const isSelected = activeDoc?.id === doc.id;
              const isSigning = signingId === doc.id;

              return (
                <article
                  key={doc.id}
                  className={`rounded-xl border bg-[var(--bg-surface)] p-5 transition-colors ${
                    isSelected
                      ? 'border-[var(--accent-seal)] ring-1 ring-[var(--accent-seal)]/25'
                      : 'border-[var(--border-hairline)]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--accent-seal)]">
                      {formatHskLabel(doc.hsk_level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase">{doc.file_type}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.requires_login ? 'Học viên' : 'Tự do'}</span>
                  </div>

                  <h2 className="font-display mt-2 text-lg font-semibold text-[var(--text-ink)]">
                    {doc.title}
                  </h2>

                  {doc.description && (
                    <p className="mt-1 text-sm text-[var(--text-muted)]">{doc.description}</p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--border-hairline)] pt-3">
                    <button
                      type="button"
                      onClick={() => void handleOpenDocument(doc)}
                      disabled={isSigning}
                      data-track-type="document"
                      data-track-key={`doc:${doc.id}`}
                      data-track-label={`Tài liệu: ${doc.title}`}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent-seal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:opacity-50 cursor-pointer"
                    >
                      {isAudio ? (
                        <Play className="h-3.5 w-3.5" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isSigning
                          ? 'Đang tạo liên kết...'
                          : isAudio
                          ? 'Nghe MP3 & Tải về'
                          : 'Xem PDF & Tải về'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Right Column: Signed URL Viewer / Audio Player */}
          <aside className="split-view-sticky rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            {!activeDoc ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
                <FileAudio className="h-8 w-8 text-[var(--text-muted)]" />
                <h2 className="font-display mt-3 text-lg font-semibold text-[var(--text-ink)]">
                  Chọn một tài liệu để mở
                </h2>
                <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)]">
                  Hệ thống sẽ cấp liên kết ký bảo mật (Signed URL) từ bucket{' '}
                  <code className="font-mono">tai-lieu</code> để bạn nghe trực tiếp hoặc tải xuống.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border-b border-[var(--border-hairline)] pb-4">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--accent-seal)]">
                      {formatHskLabel(activeDoc.hsk_level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase">{activeDoc.file_type}</span>
                  </div>
                  <h2 className="font-display mt-1 text-xl font-bold text-[var(--text-ink)]">
                    {activeDoc.title}
                  </h2>
                  {activeDoc.description && (
                    <p className="mt-1 text-sm text-[var(--text-muted)]">{activeDoc.description}</p>
                  )}
                </div>

                {signingId === activeDoc.id && (
                  <p className="text-sm text-[var(--text-muted)]">Đang tạo liên kết tải an toàn...</p>
                )}

                {signError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]"
                  >
                    {signError}
                  </div>
                )}

                {signedUrl && (
                  <div className="space-y-4">
                    {isMp3Active ? (
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                        <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">
                          Trình phát Audio luyện nghe
                        </p>
                        <audio controls src={signedUrl} className="w-full">
                          Trình duyệt không hỗ trợ phát audio trực tiếp.
                        </audio>
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                        <iframe
                          src={signedUrl}
                          title={activeDoc.title}
                          className="h-[460px] w-full"
                        />
                      </div>
                    )}

                    <a
                      href={signedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      data-track-type="document"
                      data-track-key={`download:${activeDoc.id}`}
                      data-track-label={`Tải tài liệu: ${activeDoc.title}`}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1C1917] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1C1917]/90 dark:bg-[#F3F4F6] dark:text-[#0F1115] dark:hover:bg-[#E5E7EB]"
                    >
                      <Download className="h-4 w-4" />
                      <span>Tải xuống tài liệu ({activeDoc.file_type.toUpperCase()})</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
