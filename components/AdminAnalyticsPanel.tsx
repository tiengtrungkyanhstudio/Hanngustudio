'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  Clock,
  Copy,
  Database,
  Globe,
  Monitor,
  MousePointerClick,
  RefreshCw,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Users,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { AdminHeroImagesPanel } from '@/components/AdminHeroImagesPanel';
import { AdminAuthorNotePanel } from '@/components/AdminAuthorNotePanel';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { formatDurationVi } from '@/lib/tracking';
import type { TodayAnalyticsReport } from '@/lib/analyticsStore';
import { DEFAULT_SITE_SETTINGS } from '@/lib/types';

const ANALYTICS_SQL_SNIPPET = `-- 1. Bảng lưu phiên truy cập & thời gian ở lại web (visitor_sessions)
CREATE TABLE IF NOT EXISTS public.visitor_sessions (
  session_id text PRIMARY KEY,
  ip_address text NOT NULL DEFAULT '127.0.0.1',
  city text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  device_type text NOT NULL DEFAULT 'Máy tính',
  user_agent text NOT NULL DEFAULT '',
  entry_path text NOT NULL DEFAULT '/',
  duration_seconds integer NOT NULL DEFAULT 0,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visitor_sessions_created_at ON public.visitor_sessions (created_at DESC);
ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert visitor sessions" ON public.visitor_sessions;
CREATE POLICY "Public can insert visitor sessions"
  ON public.visitor_sessions FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update visitor sessions" ON public.visitor_sessions;
CREATE POLICY "Public can update visitor sessions"
  ON public.visitor_sessions FOR UPDATE USING (true) WITH CHECK (duration_seconds >= 0);

DROP POLICY IF EXISTS "Admin email can view visitor sessions" ON public.visitor_sessions;
CREATE POLICY "Admin email can view visitor sessions"
  ON public.visitor_sessions FOR SELECT
  USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com');

-- 2. Bảng lưu lượt bấm vào bài học, tài liệu, nút Thảo luận & CTA (click_events)
CREATE TABLE IF NOT EXISTS public.click_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL,
  event_type text NOT NULL DEFAULT 'button',
  item_key text NOT NULL,
  item_label text NOT NULL,
  page_path text NOT NULL DEFAULT '/',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_click_events_created_at ON public.click_events (created_at DESC);
ALTER TABLE public.click_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert click events" ON public.click_events;
CREATE POLICY "Public can insert click events"
  ON public.click_events FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Admin email can view click events" ON public.click_events;
CREATE POLICY "Admin email can view click events"
  ON public.click_events FOR SELECT
  USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com');`;

function formatVietnamTime(isoStr: string): string {
  try {
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return '--:--';
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
    }).format(dt);
  } catch {
    return '--:--';
  }
}

function formatLocationLabel(city: string, region: string, country: string): string {
  const parts = [city, region, country].map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return 'Nội bộ / Chưa rõ';
  return parts.join(', ');
}

function getEventTypeLabel(eventType: string): string {
  switch (eventType) {
    case 'lesson':
      return 'Bài học';
    case 'document':
      return 'Tài liệu';
    case 'chat':
      return 'Thảo luận';
    case 'nav':
      return 'Điều hướng';
    default:
      return 'Nút bấm';
  }
}

function DeviceIcon({ deviceType }: { deviceType: string }) {
  if (deviceType === 'iPhone' || deviceType === 'Android') {
    return <Smartphone className="h-4 w-4 shrink-0 text-[var(--accent-seal)]" />;
  }
  if (deviceType === 'iPad') {
    return <Tablet className="h-4 w-4 shrink-0 text-[var(--accent-seal)]" />;
  }
  return <Monitor className="h-4 w-4 shrink-0 text-[var(--accent-seal)]" />;
}

export function AdminAnalyticsPanel() {
  const { user, profile } = useAuth();
  const { settings, saveBrandName } = useSiteSettings();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  // Quick Brand Name form (stored in site_settings key: "brand_name")
  const [brandNameInput, setBrandNameInput] = useState(
    settings.site_name || DEFAULT_SITE_SETTINGS.site_name
  );
  const [savingBrand, setSavingBrand] = useState(false);
  const [brandNotice, setBrandNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Daily Analytics Report state
  const [report, setReport] = useState<TodayAnalyticsReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [showSql, setShowSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    setBrandNameInput(settings.site_name || DEFAULT_SITE_SETTINGS.site_name);
  }, [settings.site_name]);

  const fetchAnalyticsReport = useCallback(async () => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setReportError('Chưa kết nối được Supabase.');
      return;
    }

    setLoadingReport(true);
    setReportError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        setReportError('Vui lòng đăng nhập lại tài khoản Quản trị viên.');
        return;
      }

      const res = await fetch('/api/admin/analytics', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: 'no-store',
      });
      const json = (await res.json()) as {
        ok?: boolean;
        report?: TodayAnalyticsReport;
        error?: string;
      };

      if (!res.ok || !json.ok || !json.report) {
        setReportError(json.error || 'Không tải được báo cáo thống kê.');
        return;
      }

      setReport(json.report);
    } catch {
      setReportError('Lỗi kết nối tới máy chủ thống kê.');
    } finally {
      setLoadingReport(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void fetchAnalyticsReport();
    }
  }, [isAdmin, fetchAnalyticsReport]);

  const handleSaveBrandName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleaned = brandNameInput.trim();
    if (cleaned.length < 2) {
      setBrandNotice({
        type: 'error',
        text: 'Tên thương hiệu cần có ít nhất 2 ký tự.',
      });
      return;
    }

    setSavingBrand(true);
    setBrandNotice(null);
    try {
      const result = await saveBrandName(cleaned);
      if (!result.usedLocalFallback) {
        setBrandNotice({
          type: 'success',
          text: `Đã lưu tên thương hiệu "${cleaned}" vào site_settings (key: brand_name) và đồng bộ toàn trang.`,
        });
      } else {
        setBrandNotice({
          type: 'success',
          text: `Đã áp dụng tên thương hiệu "${cleaned}" trên toàn giao diện (${
            result.supabaseError || 'đang dùng bộ nhớ cục bộ'
          }).`,
        });
      }
    } finally {
      setSavingBrand(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(ANALYTICS_SQL_SNIPPET);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (!isAdmin) return null;

  return (
    <div className="space-y-6">
      {/* Section 1: Quick Brand Name customization (key: "brand_name" in site_settings) */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent-seal)]">
              <Sparkles className="h-4 w-4" />
              <span>Cài đặt Thương hiệu Chính (site_settings · key: brand_name)</span>
            </div>
            <h2 className="font-display mt-1 text-xl font-bold text-[var(--text-ink)]">
              Tên thương hiệu hiển thị trên Header &amp; Tiêu đề trình duyệt
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              Thay đổi trực tiếp tên website (mặc định là &quot;Hán Ngữ Studio&quot;) và đồng bộ ngay ra thanh điều hướng lẫn thẻ tiêu đề trang.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSaveBrandName}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            value={brandNameInput}
            onChange={(e) => setBrandNameInput(e.target.value)}
            maxLength={60}
            placeholder="Hán Ngữ Studio"
            aria-label="Tên thương hiệu chính"
            className="min-h-[44px] w-full flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-base font-medium text-[var(--text-ink)] placeholder:text-[var(--text-muted)]/60"
          />
          <button
            type="submit"
            disabled={savingBrand}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer border border-[#D4AF37]/70"
          >
            <Save className="h-4 w-4 text-[#D4AF37]" />
            <span>{savingBrand ? 'Đang lưu...' : 'Lưu tên thương hiệu'}</span>
          </button>
        </form>

        {brandNotice && (
          <p
            role="status"
            className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              brandNotice.type === 'success'
                ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444]/35 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]'
            }`}
          >
            {brandNotice.text}
          </p>
        )}
      </section>

      {/* Section 1B: Randomized Hero Image Pool (key: "hero_images" in site_settings) */}
      <AdminHeroImagesPanel />

      {/* Section 1C: Author Note Editor (site_settings id = 1) */}
      <AdminAuthorNotePanel />

      {/* Section 2: Daily Visitor & Click Analytics Report (UTC+7) */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent-seal)]">
              <BarChart3 className="h-4 w-4" />
              <span>Giờ Việt Nam · {report?.dateLabelVi || 'Hôm nay (UTC+7)'}</span>
            </div>
            <h2 className="font-display mt-1 text-xl font-bold text-[var(--text-ink)] sm:text-2xl">
              Báo cáo thống kê truy cập hôm nay
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Tổng hợp khách truy cập thực tế, thời gian ở lại trung bình, mục được bấm nhiều nhất và thiết bị kết nối.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSql((v) => !v)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="h-4 w-4 text-[var(--accent-seal)]" />
              <span>{showSql ? 'Ẩn SQL thống kê' : 'SQL bảng thống kê'}</span>
            </button>

            <button
              type="button"
              onClick={() => void fetchAnalyticsReport()}
              disabled={loadingReport}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--accent-seal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loadingReport ? 'animate-spin' : ''}`} />
              <span>{loadingReport ? 'Đang cập nhật...' : 'Làm mới số liệu'}</span>
            </button>
          </div>
        </div>

        {(report?.missingTables || showSql) && (
          <div className="mt-4 rounded-xl border border-[#D4AF37]/50 bg-[#FFFDF7] p-4 dark:border-[#D4AF37]/35 dark:bg-[#1E293B]/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[var(--text-ink)]">
                  {report?.missingTables
                    ? 'Chưa phát hiện bảng visitor_sessions / click_events trên Supabase (đang hiển thị dữ liệu tạm trên máy chủ)'
                    : 'Mã SQL tạo bảng visitor_sessions & click_events trên Supabase'}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  Chạy đoạn SQL dưới đây trong Supabase SQL Editor để lưu vĩnh viễn lịch sử truy cập và bảng xếp hạng.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                {copiedSql ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span>Đã sao chép SQL</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Sao chép SQL</span>
                  </>
                )}
              </button>
            </div>
            <pre className="mt-3 max-h-60 overflow-auto rounded-lg border border-[var(--border-hairline)] bg-[#0F294A] p-3 font-mono text-[11px] leading-relaxed text-[#FAF8F5]">
              {ANALYTICS_SQL_SNIPPET}
            </pre>
          </div>
        )}

        {reportError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-4 text-xs font-medium text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]"
          >
            {reportError}
          </div>
        )}

        {/* 1 & 2: Two Key Summary Cards */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                1. Tổng số người truy cập hôm nay
              </span>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F294A]/10 text-[#0F294A] dark:bg-[#D4AF37]/15 dark:text-[#D4AF37]">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="font-mono-tabular mt-3 text-3xl font-bold text-[var(--text-ink)]">
              {report ? report.totalVisitorsToday.toLocaleString('vi-VN') : '—'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Tính từ 00:00 hôm nay ({report?.dateLabelVi || 'UTC+7'})
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                2. Thời gian trung bình mỗi người ở lại web
              </span>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#D4AF37]/15 text-[#9A7B16] dark:text-[#D4AF37]">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="font-mono-tabular mt-3 text-3xl font-bold text-[var(--text-ink)]">
              {report ? formatDurationVi(report.avgDurationSeconds) : '—'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Đo tự động theo phiên hoạt động trên tab đang mở
            </p>
          </div>
        </div>

        {/* 3. Top Clicked Items Ranking Table */}
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-ink)]">
              <MousePointerClick className="h-4 w-4 text-[var(--accent-seal)]" />
              <span>3. Bảng xếp hạng mục / nút được click nhiều nhất trong ngày</span>
            </h3>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              Top {report?.topClickedItems.length ?? 0} mục
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="w-16 px-4 py-3">Hạng</th>
                  <th className="px-4 py-3">Mục / Nút bấm</th>
                  <th className="w-32 px-4 py-3">Phân loại</th>
                  <th className="w-28 px-4 py-3 text-right">Lượt click</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] bg-[var(--bg-surface)]">
                {!report || report.topClickedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-xs text-[var(--text-muted)]"
                    >
                      Chưa ghi nhận lượt bấm nào trong ngày hôm nay.
                    </td>
                  </tr>
                ) : (
                  report.topClickedItems.map((row, idx) => (
                    <tr
                      key={`${row.event_type}-${row.item_key}`}
                      className="transition-colors hover:bg-[var(--bg-canvas)]"
                    >
                      <td className="font-mono-tabular px-4 py-3 font-bold text-[var(--accent-seal)]">
                        #{idx + 1}
                      </td>
                      <td className="px-4 py-3 font-medium text-[var(--text-ink)]">
                        <span className="line-clamp-2">{row.item_label}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 font-medium">
                          {getEventTypeLabel(row.event_type)}
                        </span>
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-[var(--text-ink)]">
                        {row.clicks.toLocaleString('vi-VN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. Recent Visitor Log Table */}
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-ink)]">
              <Globe className="h-4 w-4 text-[var(--accent-seal)]" />
              <span>4. Danh sách lượt truy cập gần đây</span>
            </h3>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              {report?.recentSessions.length ?? 0} phiên gần nhất
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-4 py-3">Thời gian (UTC+7)</th>
                  <th className="px-4 py-3">Địa chỉ IP</th>
                  <th className="px-4 py-3">Vị trí khu vực</th>
                  <th className="px-4 py-3">Thiết bị</th>
                  <th className="px-4 py-3 text-right">Thời gian ở lại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] bg-[var(--bg-surface)]">
                {!report || report.recentSessions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-[var(--text-muted)]"
                    >
                      Chưa có phiên truy cập nào được ghi nhận hôm nay.
                    </td>
                  </tr>
                ) : (
                  report.recentSessions.map((sess) => (
                    <tr
                      key={sess.session_id}
                      className="transition-colors hover:bg-[var(--bg-canvas)]"
                    >
                      <td className="font-mono-tabular whitespace-nowrap px-4 py-3 text-xs text-[var(--text-ink)]">
                        {formatVietnamTime(sess.last_seen_at || sess.created_at)}
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-4 py-3 text-xs text-[var(--text-muted)]">
                        {sess.ip_address || '127.0.0.1'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-ink)]">
                        {formatLocationLabel(sess.city, sess.region, sess.country)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-[var(--text-ink)]">
                        <span className="inline-flex items-center gap-1.5">
                          <DeviceIcon deviceType={sess.device_type} />
                          <span>{sess.device_type}</span>
                        </span>
                      </td>
                      <td className="font-mono-tabular whitespace-nowrap px-4 py-3 text-right text-xs font-semibold text-[var(--text-ink)]">
                        {formatDurationVi(sess.duration_seconds)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
