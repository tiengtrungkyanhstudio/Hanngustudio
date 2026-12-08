'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  Link2,
  Lock,
  Unlock,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { QuickSignInModal } from '@/components/QuickSignInModal';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  STUDY_MATERIAL_CATEGORIES,
  normalizeStudyMaterialRecord,
  type StudyMaterialCategory,
  type StudyMaterialFormat,
  type StudyMaterialRecord,
} from '@/lib/types';

type CategoryFilter = 'all' | StudyMaterialCategory;
const HSK_FILTER_LEVELS = [1, 2, 3, 4, 5, 6] as const;

function FormatIcon({ format }: { format: StudyMaterialFormat }) {
  if (format === 'mp3') {
    return <Headphones className="h-5 w-5 text-[#D4AF37]" />;
  }
  if (format === 'link') {
    return <Link2 className="h-5 w-5 text-[#D4AF37]" />;
  }
  return <FileText className="h-5 w-5 text-[#D4AF37]" />;
}

function getFormatLabel(format: StudyMaterialFormat): string {
  if (format === 'mp3') return 'MP3';
  if (format === 'link') return 'Link';
  return 'PDF';
}

export function StudyMaterialsHub() {
  const { user } = useAuth();
  const [materials, setMaterials] = useState<StudyMaterialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [selectedHsk, setSelectedHsk] = useState<number | 'all'>('all');
  const [signInModalOpen, setSignInModalOpen] = useState(false);

  const loadMaterials = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('study_materials')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('study_materials') ||
          msg.includes('does not exist')
        ) {
          setMaterials([]);
          return;
        }
        setErrorMsg(error.message);
        return;
      }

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

  const filteredMaterials = useMemo(() => {
    return materials.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (selectedHsk !== 'all' && item.hsk_level !== selectedHsk) {
        return false;
      }
      return true;
    });
  }, [materials, selectedCategory, selectedHsk]);

  const handleTrackDownload = useCallback(async (item: StudyMaterialRecord) => {
    setMaterials((prev) =>
      prev.map((m) =>
        m.id === item.id ? { ...m, download_count: m.download_count + 1 } : m
      )
    );

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    try {
      const { error } = await supabase.rpc('increment_material_download', {
        material_id: item.id,
      });
      if (error) {
        await supabase.rpc('increment_material_download', {
          p_material_id: item.id,
        });
      }
    } catch {
      // Ignore RPC failures if database function is still being provisioned
    }
  }, []);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
          <span>Quay lại trang chủ</span>
        </Link>

        <span className="font-mono-tabular text-xs font-medium text-[var(--text-muted)]">
          Tổng số {materials.length} tài liệu học tập
        </span>
      </div>

      {/* Header */}
      <header className="mb-6 rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-1.5">
            <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
              Kho học liệu chuẩn HSK · Giáo trình PDF, Audio MP3 &amp; Đề thi tuyển chọn
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
              Kho Tài Liệu Học Viên
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              Tải xuống giáo trình PDF, nghe thử trực tiếp file Audio MP3 luyện nghe và tham khảo
              đề thi HSK phân cấp từ HSK 1 đến HSK 6.
            </p>
          </div>

          {!user && (
            <button
              type="button"
              onClick={() => setSignInModalOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Đăng nhập Gmail mở khóa tài liệu Thành viên</span>
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="mt-5 space-y-3 border-t border-[var(--border-hairline)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-[var(--text-muted)]">
              Loại tài liệu:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === 'all'
                  ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
              }`}
            >
              Tất cả
            </button>
            {STUDY_MATERIAL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-[var(--text-muted)]">
              Cấp độ HSK:
            </span>
            <button
              type="button"
              onClick={() => setSelectedHsk('all')}
              className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedHsk === 'all'
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
              }`}
            >
              Tất cả
            </button>
            {HSK_FILTER_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedHsk(lvl)}
                className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedHsk === lvl
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                HSK {lvl}
              </button>
            ))}
          </div>
        </div>
      </header>

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] p-4 text-sm font-medium text-[#92400E] dark:border-[#F59E0B]/40 dark:bg-[#2A2212] dark:text-[#FCD34D]"
        >
          Không thể tải danh sách tài liệu: {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
            />
          ))}
        </div>
      ) : materials.length === 0 ? (
        <div className="rounded-2xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-10 text-center dark:bg-[#171A21]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] text-[#D4AF37]">
            <BookOpen className="h-5 w-5" />
          </div>
          <h2 className="font-display mt-4 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Kho tài liệu đang được cập nhật thêm giáo trình mới
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-muted)]">
            Giáo trình PDF, file luyện nghe MP3 và bộ đề thi HSK chọn lọc sẽ sớm được đăng tải
            tại đây.
          </p>
        </div>
      ) : filteredMaterials.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center">
          <p className="text-sm font-medium text-[var(--text-muted)]">
            Chưa có tài liệu nào phù hợp với bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSelectedHsk('all');
            }}
            className="mt-4 inline-flex min-h-[42px] items-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
          >
            Xem tất cả tài liệu
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredMaterials.map((item) => {
            const isLocked = item.require_login && !user;
            const isMp3 = item.file_format === 'mp3';

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5 shadow-2xs transition-colors hover:border-[#D4AF37]"
              >
                <div className="space-y-3">
                  {/* Top icon & Access badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/70 bg-[#0F294A]">
                        <FormatIcon format={item.file_format} />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {getFormatLabel(item.file_format)}
                        </p>
                        <p className="text-[11px] font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          HSK {item.hsk_level}
                        </p>
                      </div>
                    </div>

                    {item.require_login ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#D4AF37]/70 bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-semibold text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
                        <Lock className="h-3 w-3" />
                        <span>Thành viên</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#0F766E]/40 bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]">
                        <Unlock className="h-3 w-3" />
                        <span>Miễn phí</span>
                      </span>
                    )}
                  </div>

                  {/* Clean unboxed metadata */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {item.download_count.toLocaleString('vi-VN')} lượt tải
                    </span>
                  </div>

                  {/* Title & Short Description */}
                  <div>
                    <h2 className="font-display text-lg font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5]">
                      {item.title}
                    </h2>
                    {item.description && (
                      <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-[var(--text-muted)]">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Compact Inline Audio Player for MP3 */}
                  {isMp3 && (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                      {isLocked ? (
                        <p className="text-xs text-[var(--text-muted)]">
                          Đăng nhập bằng Gmail để nghe thử file Audio MP3 và tải về.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                            Nghe thử trực tiếp (MP3)
                          </p>
                          <audio controls preload="none" src={item.file_url} className="h-9 w-full">
                            Trình duyệt không hỗ trợ phát audio trực tiếp.
                          </audio>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="border-t border-[var(--border-hairline)] pt-3.5">
                  {isLocked ? (
                    <button
                      type="button"
                      onClick={() => setSignInModalOpen(true)}
                      data-track-type="document"
                      data-track-key={`material:${item.id}`}
                      data-track-label={`Mở khóa tài liệu: ${item.title}`}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Xem &amp; Tải tài liệu</span>
                    </button>
                  ) : (
                    <a
                      href={item.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void handleTrackDownload(item)}
                      data-track-type="document"
                      data-track-key={`material:${item.id}`}
                      data-track-label={`Tải tài liệu: ${item.title}`}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36]"
                    >
                      {item.file_format === 'link' ? (
                        <ExternalLink className="h-3.5 w-3.5 text-[#D4AF37]" />
                      ) : (
                        <Download className="h-3.5 w-3.5 text-[#D4AF37]" />
                      )}
                      <span>Xem &amp; Tải tài liệu</span>
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <QuickSignInModal
        open={signInModalOpen}
        onClose={() => setSignInModalOpen(false)}
        title="Đăng nhập Gmail để mở khóa tài liệu"
        subtitle="Tài liệu dành riêng cho học viên thành viên"
        description="Tài liệu này yêu cầu tài khoản học viên để mở khóa link tải về và đồng bộ lịch sử học tập. Vui lòng đăng nhập nhanh bằng Gmail để tiếp tục."
      />
    </main>
  );
}
