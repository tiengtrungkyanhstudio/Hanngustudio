'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  LogOut,
  Save,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { sanitizeMediaUrl } from '@/lib/types';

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
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameNotice, setNameNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [failedAvatar, setFailedAvatar] = useState(false);

  const isAdmin = profile?.role === 'admin';
  const avatarUrl = sanitizeMediaUrl(profile?.avatar_url);
  const displayName = profile?.full_name || user?.email || 'Học viên';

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

  if (!open || !user) return null;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSavingName(true);
    setNameNotice(null);
    try {
      await Promise.all([
        supabase.auth.updateUser({ data: { full_name: trimmed } }),
        supabase
          .from('profiles')
          .upsert(
            {
              id: user.id,
              email: user.email ?? null,
              full_name: trimmed,
              role: isAdmin ? 'admin' : 'student',
            },
            { onConflict: 'id' }
          ),
      ]);
      await refreshProfile();
      setNameNotice('Đã cập nhật tên hiển thị.');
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-2xl"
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
                className="h-12 w-12 rounded-full border border-[var(--border-hairline)] object-cover shrink-0"
              />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-display text-lg font-bold text-[var(--accent-seal)] shrink-0">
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
              <p className="text-xs text-[var(--text-muted)] truncate">
                {user.email || user.phone || 'Tài khoản học viên'}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-seal)]">
                {isAdmin && <ShieldCheck className="h-3 w-3" />}
                <span>{isAdmin ? 'Quản trị viên' : 'Học viên HSK'}</span>
              </p>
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

        {/* Update Display Name */}
        <form onSubmit={handleSaveName} className="mt-4 space-y-2">
          <label
            htmlFor="profile-display-name"
            className="block text-xs font-semibold text-[var(--text-ink)]"
          >
            Tên hiển thị trong Chat, Cộng đồng &amp; Đánh giá
          </label>
          <div className="flex items-center gap-2">
            <input
              id="profile-display-name"
              type="text"
              required
              maxLength={60}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Nhập tên hiển thị..."
              className="min-h-[40px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-ink)]"
            />
            <button
              type="submit"
              disabled={savingName || !nameInput.trim()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 shrink-0 cursor-pointer"
            >
              {savingName ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              <span>{savingName ? 'Đang lưu...' : 'Lưu tên'}</span>
            </button>
          </div>
          {nameNotice && (
            <p className="text-xs font-medium text-[var(--accent-jade)]">{nameNotice}</p>
          )}
        </form>

        {/* Actions */}
        <div className="mt-5 space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
          {isAdmin && (
            <Link
              href="/admin"
              onClick={onClose}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--accent-seal)] hover:bg-[var(--bg-subtle)]"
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
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2]/60 px-4 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#FEF2F2] dark:border-[#EF4444]/35 dark:bg-[#991B1B]/15 dark:text-[#FCA5A5] dark:hover:bg-[#991B1B]/25 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Xóa tài khoản &amp; dữ liệu của tôi</span>
            </button>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-[#B91C1C]/40 bg-[#FEF2F2] p-3.5 text-xs dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20">
              <div className="flex items-start gap-2 text-[#991B1B] dark:text-[#FCA5A5]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="leading-relaxed">
                  Hành động này sẽ xóa hồ sơ, tin nhắn chat, bài đăng cộng đồng, đánh giá cá nhân
                  và đăng xuất vĩnh viễn. Bạn chắc chắn muốn tiếp tục?
                </p>
              </div>
              {deleteError && (
                <p className="font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">{deleteError}</p>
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
                  className="min-h-[36px] rounded-lg bg-[#B91C1C] px-3.5 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                >
                  {deleting ? 'Đang xóa...' : 'Xác nhận xóa vĩnh viễn'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
