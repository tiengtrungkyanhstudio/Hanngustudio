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
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-8 text-sm text-[#57534E]">
          Đang kiểm tra phiên đăng nhập...
        </div>
      </div>
    );
  }

  // Guests cannot view or download documents in bucket 'tai-lieu'
  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3F1EC] text-[#B91C1C]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-[#1C1917]">
            Kho tài liệu dành riêng cho học viên
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
            Khách chưa đăng nhập chỉ có thể xem các bài học công khai trên trang chủ. Vui lòng
            đăng nhập hoặc tạo tài khoản học viên để xem và tải giáo trình PDF cùng file nghe MP3.
          </p>

          {!configured && (
            <p className="mt-4 rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] p-3 text-xs text-[#57534E]">
              Lưu ý: Cần thiết lập NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dang-nhap"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#991B1B]"
            >
              Đăng nhập ngay
            </Link>
            <Link
              href="/dang-ky"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-5 py-2.5 text-sm font-semibold text-[#1C1917] hover:bg-[#F3F1EC]"
            >
              Đăng ký miễn phí
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917]"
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
      <header className="mb-6 flex flex-col gap-3 border-b border-[#E5E0D8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#57534E]">
            Tài liệu nội bộ · Bucket tai-lieu (Signed URL bảo mật)
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#1C1917] sm:text-3xl">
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
            className="min-h-[40px] rounded-lg border border-[#E5E0D8] bg-white px-3 text-xs font-semibold text-[#1C1917]"
          >
            <option value="all">Tất cả HSK (1–9)</option>
            {HSK_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {formatHskOptionLabel(lvl)}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg border border-[#E5E0D8] bg-[#F3F1EC] p-1">
            {(['all', 'pdf', 'mp3'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedType(t)}
                className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedType === t
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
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
          className="mb-6 rounded-xl border border-[#B91C1C]/30 bg-white p-4 text-sm text-[#991B1B]"
        >
          Không thể tải danh sách tài liệu: {errorMsg}
        </div>
      )}

      {loadingDocs ? (
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-8 text-sm text-[#57534E]">
          Đang tải danh sách tài liệu...
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-10 text-center text-sm text-[#57534E]">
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
                  className={`rounded-xl border bg-white p-5 transition-colors ${
                    isSelected
                      ? 'border-[#B91C1C] ring-1 ring-[#B91C1C]/20'
                      : 'border-[#E5E0D8]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-[#57534E]">
                    <span className="font-semibold text-[#B91C1C]">
                      {formatHskLabel(doc.hsk_level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase">{doc.file_type}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.requires_login ? 'Học viên' : 'Tự do'}</span>
                  </div>

                  <h2 className="font-display mt-2 text-lg font-semibold text-[#1C1917]">
                    {doc.title}
                  </h2>

                  {doc.description && (
                    <p className="mt-1 text-sm text-[#57534E]">{doc.description}</p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#E5E0D8] pt-3">
                    <button
                      type="button"
                      onClick={() => void handleOpenDocument(doc)}
                      disabled={isSigning}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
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
          <aside className="split-view-sticky rounded-2xl border border-[#E5E0D8] bg-white p-6">
            {!activeDoc ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
                <FileAudio className="h-8 w-8 text-[#57534E]" />
                <h2 className="font-display mt-3 text-lg font-semibold text-[#1C1917]">
                  Chọn một tài liệu để mở
                </h2>
                <p className="mt-1 max-w-sm text-xs text-[#57534E]">
                  Hệ thống sẽ cấp liên kết ký bảo mật (Signed URL) từ bucket{' '}
                  <code className="font-mono">tai-lieu</code> để bạn nghe trực tiếp hoặc tải xuống.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border-b border-[#E5E0D8] pb-4">
                  <div className="flex items-center gap-2 text-xs text-[#57534E]">
                    <span className="font-semibold text-[#B91C1C]">
                      {formatHskLabel(activeDoc.hsk_level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase">{activeDoc.file_type}</span>
                  </div>
                  <h2 className="font-display mt-1 text-xl font-bold text-[#1C1917]">
                    {activeDoc.title}
                  </h2>
                  {activeDoc.description && (
                    <p className="mt-1 text-sm text-[#57534E]">{activeDoc.description}</p>
                  )}
                </div>

                {signingId === activeDoc.id && (
                  <p className="text-sm text-[#57534E]">Đang tạo liên kết tải an toàn...</p>
                )}

                {signError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]"
                  >
                    {signError}
                  </div>
                )}

                {signedUrl && (
                  <div className="space-y-4">
                    {isMp3Active ? (
                      <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F6] p-4">
                        <p className="mb-2 text-xs font-semibold text-[#57534E]">
                          Trình phát Audio luyện nghe
                        </p>
                        <audio controls src={signedUrl} className="w-full">
                          Trình duyệt không hỗ trợ phát audio trực tiếp.
                        </audio>
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-xl border border-[#E5E0D8] bg-[#FAF9F6]">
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
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1C1917] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1C1917]/90"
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
