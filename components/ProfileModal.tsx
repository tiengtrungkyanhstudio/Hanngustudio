'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  Lock,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { sanitizeMediaUrl } from '@/lib/types';
import {
  getPublicDisplayName,
  isAdminUser,
  validateDisplayName,
} from '@/lib/validation';

const USER_LOCAL_STORAGE_KEYS = [
  'hanngu_chat_display_name_v1',
  'hanngu_liked_posts_v1',
  'hanngu_playback_speed_v1',
] as const;

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const router = useRouter();
  const { user, profile, signOut, refreshProfile } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameNotice, setNameNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [failedAvatar, setFailedAvatar] = useState(false);

  const isAdmin = isAdminUser(profile, user);
  const avatarUrl = sanitizeMediaUrl(profile?.avatar_url);
  const displayName = getPublicDisplayName(profile, user);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setNameInput(profile?.full_name || '');
    setNameNotice(null);
    setConfirmDelete(false);
    setDeleteError(null);
    setFailedAvatar(false);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, profile?.full_name, onClose]);

  if (!open || !user || !mounted) return null;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameNotice(null);

    const check = validateDisplayName(nameInput, { isAdmin });
    if (!check.valid) {
      setNameNotice({
        type: 'error',
        text: check.error || 'Tên hiển thị không hợp lệ.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSavingName(true);
    try {
      // Check duplicate display name against other members in profiles
      const { data: existingRows, error: dupErr } = await supabase
        .from('profiles')
        .select('id, full_name')
        .ilike('full_name', check.normalized)
        .neq('id', user.id)
        .limit(1);

      if (!dupErr && Array.isArray(existingRows) && existingRows.length > 0) {
        setNameNotice({
          type: 'error',
          text: 'Tên hiển thị này đã có thành viên khác sử dụng. Vui lòng chọn biệt danh khác.',
        });
        return;
      }

      const [authRes, profileRes] = await Promise.all([
        supabase.auth.updateUser({ data: { full_name: check.normalized } }),
        supabase
          .from('profiles')
          .upsert(
            {
              id: user.id,
              email: user.email ?? null,
              full_name: check.normalized,
              role: isAdmin ? 'admin' : 'student',
            },
            { onConflict: 'id' }
          ),
      ]);

      if (authRes.error || profileRes.error) {
        setNameNotice({
          type: 'error',
          text:
            authRes.error?.message ||
            profileRes.error?.message ||
            'Không thể lưu tên hiển thị lúc này.',
        });
        return;
      }

      setNameInput(check.normalized);
      await refreshProfile();
      setNameNotice({
        type: 'success',
        text: 'Đã cập nhật tên hiển thị thành công.',
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    onClose();
    router.push('/');
    router.refresh();
  };

  const handleDeleteAccountAndData = async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setDeleting(true);
    setDeleteError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        setDeleteError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại trước khi xóa.');
        return;
      }

      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        deletedAuthUser?: boolean;
      };

      if (!res.ok || !payload.ok) {
        setDeleteError(payload.error || 'Không thể xóa tài khoản lúc này.');
        return;
      }

      try {
        for (const key of USER_LOCAL_STORAGE_KEYS) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore storage restrictions
      }

      await signOut();
      onClose();
      if (!payload.deletedAuthUser) {
        router.push('/xoa-du-lieu');
      } else {
        router.push('/');
      }
      router.refresh();
    } catch {
      setDeleteError('Lỗi kết nối khi xử lý xóa tài khoản.');
    } finally {
      setDeleting(false);
    }
  };

  const initialChar = displayName.trim().charAt(0).toUpperCase() || 'H';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      style={{ zIndex: 10000 }}
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-3 min-w-0">
            {avatarUrl && !failedAvatar ? (
              <img
                src={avatarUrl}
                alt={`Ảnh đại diện ${displayName}`}
                referrerPolicy="no-referrer"
                onError={() => setFailedAvatar(true)}
                className="h-12 w-12 rounded-full border-2 border-[#D4AF37]/60 object-cover shrink-0"
              />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#D4AF37]/60 bg-[#0F294A] font-display text-lg font-bold text-[#D4AF37] shrink-0">
                {initialChar || <UserIcon className="h-5 w-5" />}
              </span>
            )}
            <div className="min-w-0">
              <h2
                id="profile-modal-title"
                className="font-display text-lg font-bold text-[var(--text-ink)] truncate"
              >
                {displayName}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {isAdmin ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#D4AF37]/60 bg-[#0F294A] px-2 py-0.5 text-[11px] font-semibold text-[#D4AF37]">
                    <ShieldCheck className="h-3 w-3" />
                    <span>Quản trị viên</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#D4AF37]/40 bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                    Học viên HSK
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng hồ sơ cá nhân"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-ink)] shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Full Registered Gmail (Read-only, owner only) */}
        <div className="mt-4 space-y-1.5">
          <label
            htmlFor="profile-readonly-email"
            className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-ink)]"
          >
            <Mail className="h-3.5 w-3.5 text-[#B45309] dark:text-[#D4AF37]" />
            <span>Gmail đăng ký (chỉ đọc · bảo mật riêng tư)</span>
          </label>
          <div className="relative">
            <input
              id="profile-readonly-email"
              type="text"
              readOnly
              aria-readonly="true"
              value={user.email || user.phone || 'Tài khoản học viên'}
              className="min-h-[40px] w-full cursor-not-allowed rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-3 pr-9 font-mono text-xs text-[var(--text-muted)]"
            />
            <Lock className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Gmail của bạn chỉ hiển thị đầy đủ tại đây. Khi tham gia Thảo luận, Cộng đồng hay Đánh
            giá, hệ thống chỉ hiển thị Tên hiển thị (hoặc che dạng <code className="font-mono">hoc***@gmail.com</code>).
          </p>
        </div>

        {/* Update Display Name */}
        <form onSubmit={handleSaveName} className="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-4">
          <label
            htmlFor="profile-display-name"
            className="block text-xs font-semibold text-[var(--text-ink)]"
          >
            Tên hiển thị / Biệt danh (2–30 ký tự)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="profile-display-name"
              type="text"
              required
              minLength={2}
              maxLength={30}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Ví dụ: Minh Anh hoặc 明英"
              className="min-h-[40px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-ink)]"
            />
            <button
              type="submit"
              disabled={savingName || !nameInput.trim()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#0F294A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-50 shrink-0 cursor-pointer"
            >
              {savingName ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              <span>{savingName ? 'Đang lưu...' : 'Lưu tên'}</span>
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            Chỉ chấp nhận chữ cái tiếng Việt, tiếng Anh, chữ Hán và dấu cách. Không dùng chữ số,
            ký tự đặc biệt, emoji hoặc tên trùng/giả mạo quản trị.
          </p>
          {nameNotice && (
            <p
              role="status"
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                nameNotice.type === 'success'
                  ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                  : 'border-rose-500/35 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
              }`}
            >
              {nameNotice.text}
            </p>
          )}
        </form>

        {/* Actions */}
        <div className="mt-5 space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
          {isAdmin && (
            <Link
              href="/admin"
              onClick={onClose}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-[#0F294A] px-4 text-xs font-semibold text-[#D4AF37] transition-colors hover:bg-[#1E3A8A]"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Mở trang Quản trị (/admin)</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Đăng xuất</span>
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-50/70 px-4 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100/70 dark:border-rose-500/35 dark:bg-rose-950/25 dark:text-rose-200 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Xóa tài khoản &amp; dữ liệu của tôi</span>
            </button>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-rose-500/40 bg-rose-50 p-3.5 text-xs dark:bg-rose-950/30">
              <div className="flex items-start gap-2 text-rose-800 dark:text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="leading-relaxed">
                  Hành động này sẽ xóa hồ sơ, tin nhắn chat, bài đăng cộng đồng, đánh giá cá nhân
                  và đăng xuất vĩnh viễn. Bạn chắc chắn muốn tiếp tục?
                </p>
              </div>
              {deleteError && (
                <p className="font-semibold text-rose-700 dark:text-rose-300">{deleteError}</p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-ink)] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDeleteAccountAndData()}
                  className="min-h-[36px] rounded-lg bg-rose-700 px-3.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                >
                  {deleting ? 'Đang xóa...' : 'Xác nhận xóa vĩnh viễn'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
