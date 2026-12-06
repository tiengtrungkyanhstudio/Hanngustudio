'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Copy, Check, Trash2, UserX } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';

const LOCAL_DATA_KEYS = [
  'hanngu_chat_display_name_v1',
  'hanngu_liked_posts_v1',
  'hanngu_playback_speed_v1',
  'hanngu_site_settings_v1',
  'hanngu_session_view_counted',
  'hanngu_session_view_value',
] as const;

export function DataDeletionTool({ siteName }: { siteName: string }) {
  const { user, profile, signOut } = useAuth();
  const [confirmClearLocal, setConfirmClearLocal] = useState(false);
  const [localCleared, setLocalCleared] = useState(false);

  const [confirmClearProfile, setConfirmClearProfile] = useState(false);
  const [clearingProfile, setClearingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);

  const [copiedTicket, setCopiedTicket] = useState(false);

  const handleClearBrowserData = () => {
    try {
      for (const key of LOCAL_DATA_KEYS) {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access errors in restricted modes
    }
    setConfirmClearLocal(false);
    setLocalCleared(true);
  };

  const handleClearProfileAndSignOut = async () => {
    if (!user) return;
    setClearingProfile(true);
    setProfileStatus(null);
    try {
      const supabase = getBrowserSupabaseClient();
      if (supabase) {
        await supabase
          .from('profiles')
          .update({ full_name: 'Người dùng đã xóa tên' })
          .eq('id', user.id);
      }
      await signOut();
      handleClearBrowserData();
      setConfirmClearProfile(false);
      setProfileStatus(
        'Đã gỡ thông tin hiển thị trong hồ sơ và đăng xuất khỏi thiết bị. Để xóa vĩnh viễn email xác thực trên máy chủ, vui lòng gửi mã yêu cầu bên dưới tới Quản trị viên.'
      );
    } finally {
      setClearingProfile(false);
    }
  };

  const deletionRequestTemplate = [
    `YÊU CẦU XÓA VĨNH VIỄN DỮ LIỆU NGƯỜI DÙNG - ${siteName}`,
    `Chủ sở hữu hệ thống: Trương Đức Kỳ Anh (张德棋英)`,
    `Email tài khoản cần xóa: ${user?.email ?? '[Nhập email đã đăng ký]'}`,
    `ID tài khoản (nếu có): ${user?.id ?? '[Không có / Khách]'}`,
    `Phạm vi yêu cầu: Xóa vĩnh viễn thông tin cá nhân, lịch sử học tập, kết quả thi thử, bài đăng cộng đồng và tin nhắn liên quan.`,
  ].join('\n');

  const handleCopyTicket = async () => {
    try {
      await navigator.clipboard.writeText(deletionRequestTemplate);
      setCopiedTicket(true);
      setTimeout(() => setCopiedTicket(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
      <div className="border-b border-[var(--border-hairline)] pb-3">
        <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
          Công cụ tự xóa dữ liệu nhanh trên trình duyệt &amp; hồ sơ
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
          Thực hiện trực tiếp ngay tại đây không cần chờ xét duyệt đối với dữ liệu lưu trên thiết
          bị và thông tin hồ sơ đang đăng nhập.
        </p>
      </div>

      {/* Action 1: Clear browser storage */}
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[var(--text-ink)]">
            1. Xóa dữ liệu lưu cục bộ trên trình duyệt
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Xóa tên hiển thị chat, danh sách bài đã thích, tốc độ phát âm và phiên truy cập.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {confirmClearLocal ? (
            <>
              <button
                type="button"
                onClick={handleClearBrowserData}
                className="min-h-[40px] rounded-lg border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-seal-hover)] cursor-pointer"
              >
                Xác nhận xóa
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearLocal(false)}
                className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-ink)] cursor-pointer"
              >
                Hủy
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearLocal(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:border-[var(--accent-gold)] hover:text-[var(--accent-seal)] whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa dữ liệu trình duyệt</span>
            </button>
          )}
        </div>
      </div>

      {localCleared && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[#166534]/30 bg-[#DCFCE7]/50 px-3.5 py-2.5 text-xs font-medium text-[#166534] dark:border-[#4ADE80]/30 dark:bg-[#14532D]/30 dark:text-[#86EFAC]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Đã xóa toàn bộ dữ liệu học tập và tên hiển thị cục bộ trên trình duyệt này.</span>
        </div>
      )}

      {/* Action 2: Logged-in Account Profile cleanup */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--text-ink)]">
              2. Gỡ thông tin Hồ sơ cá nhân đang đăng nhập
            </p>
            {user ? (
              <p className="text-xs text-[var(--text-muted)]">
                Đang đăng nhập:{' '}
                <strong className="text-[var(--text-ink)]">
                  {profile?.full_name || user.email}
                </strong>{' '}
                ({user.email})
              </p>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Bạn chưa đăng nhập. Vui lòng{' '}
                <Link
                  href="/dang-nhap"
                  className="font-semibold text-[var(--accent-seal)] hover:underline"
                >
                  đăng nhập tài khoản
                </Link>{' '}
                nếu muốn tự gỡ thông tin hồ sơ.
              </p>
            )}
          </div>

          {user && (
            <div className="flex shrink-0 items-center gap-2">
              {confirmClearProfile ? (
                <>
                  <button
                    type="button"
                    disabled={clearingProfile}
                    onClick={() => void handleClearProfileAndSignOut()}
                    className="min-h-[40px] rounded-lg border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-seal-hover)] cursor-pointer disabled:opacity-50"
                  >
                    {clearingProfile ? 'Đang xử lý...' : 'Xác nhận gỡ & đăng xuất'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearProfile(false)}
                    className="min-h-[40px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-ink)] cursor-pointer"
                  >
                    Hủy
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearProfile(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent-seal)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] whitespace-nowrap cursor-pointer"
                >
                  <UserX className="h-3.5 w-3.5" />
                  <span>Gỡ tên hồ sơ &amp; đăng xuất</span>
                </button>
              )}
            </div>
          )}
        </div>

        {profileStatus && (
          <p className="mt-3 text-xs font-medium text-[var(--accent-jade)]">{profileStatus}</p>
        )}
      </div>

      {/* Action 3: Copyable Request Template for Admin Permanent Deletion */}
      <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[var(--text-ink)]">
            3. Mẫu yêu cầu xóa vĩnh viễn dữ liệu gửi Quản trị viên
          </p>
          <button
            type="button"
            onClick={() => void handleCopyTicket()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            {copiedTicket ? (
              <Check className="h-3.5 w-3.5 text-[var(--accent-jade)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedTicket ? 'Đã sao chép mẫu' : 'Sao chép mẫu yêu cầu'}</span>
          </button>
        </div>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-xs leading-relaxed text-[var(--text-muted)]">
          {deletionRequestTemplate}
        </pre>
      </div>
    </div>
  );
}
