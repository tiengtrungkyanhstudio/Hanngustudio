'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Camera,
  Check,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import {
  formatPublicDisplayName,
  validateDisplayName,
} from '@/lib/contentFilter';
import { ProfileCoverBackdrop } from '@/components/ProfileCoverBackdrop';
import {
  PROFILE_COVER_PRESETS,
  blobToDataUrl,
  compressImageUnderLimit,
  getLocalCoverStorageKey,
  normalizeProfileCoverId,
  type ProfileCoverId,
} from '@/lib/profileCovers';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { sanitizeAvatarUrl } from '@/lib/types';

const USER_LOCAL_STORAGE_KEYS = [
  'hanngu_chat_display_name_v1',
  'hanngu_liked_posts_v1',
  'hanngu_playback_speed_v1',
] as const;

interface ProfileAccountPanelProps {
  mode: 'modal' | 'page';
  onCloseModal?: () => void;
}

export function ProfileAccountPanel({ mode, onCloseModal }: ProfileAccountPanelProps) {
  const router = useRouter();
  const { user, profile, signOut, refreshProfile } = useAuth();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [selectedCover, setSelectedCover] = useState<ProfileCoverId>('ink-mountain');
  const [savingCover, setSavingCover] = useState(false);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarNotice, setAvatarNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [failedAvatar, setFailedAvatar] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );
  const avatarUrl = sanitizeAvatarUrl(profile?.avatar_url);
  const publicName = formatPublicDisplayName(profile?.full_name, user?.email);

  const userMeta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const googlePictureUrl =
    sanitizeAvatarUrl(userMeta.picture) ?? sanitizeAvatarUrl(userMeta.photo_url) ?? null;

  useEffect(() => {
    if (!user) return;
    setNameInput(profile?.full_name || '');
    setSelectedCover(normalizeProfileCoverId(profile?.cover_id));
    setNameFeedback(null);
    setCoverNotice(null);
    setAvatarNotice(null);
    setConfirmDelete(false);
    setDeleteError(null);
    setFailedAvatar(false);
  }, [user, profile?.full_name, profile?.cover_id]);

  if (!user) return null;

  const liveNameValidation = validateDisplayName(nameInput, { isAdmin });
  const hasNameTyped = nameInput.trim().length > 0;
  const nameHasError = hasNameTyped && !liveNameValidation.ok;
  const initialChar = publicName.trim().charAt(0).toUpperCase() || 'H';

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameFeedback(null);

    const check = validateDisplayName(nameInput, { isAdmin });
    if (!check.ok) {
      setNameFeedback({
        type: 'err',
        text: check.reason || 'Tên hiển thị không hợp lệ.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSavingName(true);
    try {
      // Check uniqueness across members (case-insensitive)
      const { data: existingDup, error: dupErr } = await supabase
        .from('profiles')
        .select('id, full_name')
        .ilike('full_name', check.normalized)
        .neq('id', user.id)
        .limit(1);

      if (!dupErr && existingDup && existingDup.length > 0) {
        setNameFeedback({
          type: 'err',
          text: `Tên hiển thị "${check.normalized}" đã có thành viên khác sử dụng. Vui lòng chọn tên khác.`,
        });
        return;
      }

      const [authRes, profileRes] = await Promise.all([
        supabase.auth.updateUser({ data: { full_name: check.normalized } }),
        supabase.from('profiles').upsert(
          {
            id: user.id,
            email: user.email ?? null,
            full_name: check.normalized,
            role: isAdmin ? 'admin' : 'student',
          },
          { onConflict: 'id' }
        ),
      ]);

      if (authRes.error) {
        setNameFeedback({ type: 'err', text: authRes.error.message });
        return;
      }
      if (profileRes.error && !profileRes.error.message.toLowerCase().includes('row-level')) {
        setNameFeedback({ type: 'err', text: profileRes.error.message });
        return;
      }

      await refreshProfile();
      setNameInput(check.normalized);
      setNameFeedback({
        type: 'ok',
        text: `Đã lưu tên hiển thị mới: "${check.normalized}".`,
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleSelectCover = async (coverId: ProfileCoverId) => {
    setSelectedCover(coverId);
    setCoverNotice(null);
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSavingCover(true);
    try {
      try {
        window.localStorage.setItem(getLocalCoverStorageKey(user.id), coverId);
      } catch {
        // Ignore storage errors
      }
      await supabase.auth.updateUser({ data: { cover_id: coverId } });
      await refreshProfile();
      setCoverNotice('Đã cập nhật ảnh bìa Hán Ngữ.');
    } finally {
      setSavingCover(false);
    }
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setAvatarNotice({
        type: 'err',
        text: 'Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP).',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setUploadingAvatar(true);
    setAvatarNotice(null);
    try {
      const compressed = await compressImageUnderLimit(file, 300 * 1024);
      const sizeKb = Math.max(1, Math.round(compressed.blob.size / 1024));

      const filePath = `avatars/${user.id}-${Date.now()}.${compressed.ext}`;
      let nextAvatarUrl: string | null = null;

      const { error: uploadErr } = await supabase.storage
        .from('vocab-media')
        .upload(filePath, compressed.blob, {
          contentType: compressed.contentType,
          upsert: true,
        });

      if (!uploadErr) {
        const { data: pubData } = supabase.storage.from('vocab-media').getPublicUrl(filePath);
        if (pubData?.publicUrl) {
          nextAvatarUrl = pubData.publicUrl;
        }
      }

      if (!nextAvatarUrl) {
        // Safe fallback using <300KB compressed data URL in user_metadata
        nextAvatarUrl = await blobToDataUrl(compressed.blob);
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        data: {
          custom_avatar_url: nextAvatarUrl,
          avatar_url: nextAvatarUrl,
        },
      });

      if (updateErr) {
        setAvatarNotice({ type: 'err', text: updateErr.message });
        return;
      }

      setFailedAvatar(false);
      await refreshProfile();
      setAvatarNotice({
        type: 'ok',
        text: `Đã nén ảnh còn ${sizeKb}KB (<300KB) và cập nhật ảnh đại diện.`,
      });
    } catch (err) {
      setAvatarNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể xử lý ảnh đại diện.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRestoreGoogleAvatar = async () => {
    if (!googlePictureUrl) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setUploadingAvatar(true);
    setAvatarNotice(null);
    try {
      const { error } = await supabase.auth.updateUser({
        data: {
          custom_avatar_url: googlePictureUrl,
          avatar_url: googlePictureUrl,
        },
      });
      if (error) {
        setAvatarNotice({ type: 'err', text: error.message });
        return;
      }
      setFailedAvatar(false);
      await refreshProfile();
      setAvatarNotice({
        type: 'ok',
        text: 'Đã đồng bộ ảnh đại diện từ tài khoản Google.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    onCloseModal?.();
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
        window.localStorage.removeItem(getLocalCoverStorageKey(user.id));
      } catch {
        // Ignore storage restrictions
      }

      await signOut();
      onCloseModal?.();
      router.push(payload.deletedAuthUser ? '/' : '/xoa-du-lieu');
      router.refresh();
    } catch {
      setDeleteError('Lỗi kết nối khi xử lý xóa tài khoản.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Artistic Cover Header + Avatar */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        <ProfileCoverBackdrop
          coverId={selectedCover}
          className={mode === 'page' ? 'h-36 sm:h-44' : 'h-28 sm:h-32'}
        />

        <div className="relative px-4 pb-4 sm:px-5">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-end gap-3 min-w-0">
              <div className="relative shrink-0">
                {avatarUrl && !failedAvatar ? (
                  <img
                    src={avatarUrl}
                    alt={`Ảnh đại diện ${publicName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedAvatar(true)}
                    className="h-20 w-20 rounded-full border-4 border-[var(--bg-canvas)] bg-[var(--bg-surface)] object-cover shadow-md"
                  />
                ) : (
                  <span className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-[var(--bg-canvas)] bg-[var(--bg-subtle)] font-display text-2xl font-bold text-[var(--accent-seal)] shadow-md">
                    {initialChar || <UserIcon className="h-7 w-7" />}
                  </span>
                )}

                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  title="Đổi ảnh đại diện (<300KB)"
                  aria-label="Đổi ảnh đại diện (tự động nén dưới 300KB)"
                  className="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] shadow-sm transition-colors hover:bg-[var(--accent-seal)] hover:text-white cursor-pointer disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-[var(--text-ink)] truncate sm:text-xl">
                    {publicName}
                  </h2>
                  {isAdmin && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-seal)]/35 bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-seal)] dark:bg-[#991B1B]/25">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Quản trị viên</span>
                    </span>
                  )}
                </div>
                {!isAdmin && (
                  <p className="text-xs font-medium text-[var(--text-muted)]">Học viên HSK</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => void handleAvatarFileChange(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                <span>{uploadingAvatar ? 'Đang nén & tải...' : 'Đổi ảnh (<300KB)'}</span>
              </button>

              {googlePictureUrl && googlePictureUrl !== avatarUrl && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => void handleRestoreGoogleAvatar()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Dùng ảnh Google</span>
                </button>
              )}
            </div>
          </div>

          {avatarNotice && (
            <p
              className={`mt-2.5 text-xs font-medium ${
                avatarNotice.type === 'ok'
                  ? 'text-[var(--accent-jade)]'
                  : 'text-[#B91C1C] dark:text-[#FCA5A5]'
              }`}
            >
              {avatarNotice.text}
            </p>
          )}
        </div>
      </div>

      {/* Private Read-only Gmail Box */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-ink)]">
            <Lock className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
            <span>Gmail đăng ký (chỉ mình bạn nhìn thấy)</span>
          </span>
          <span className="text-[11px] font-medium text-[var(--accent-jade)]">Đã ẩn công khai</span>
        </div>
        <p className="font-mono-tabular mt-1.5 select-all break-all rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-ink)]">
          {user.email || user.phone || 'Chưa liên kết Gmail'}
        </p>
      </div>

      {/* Strict Display Name Form */}
      <form
        onSubmit={handleSaveName}
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`profile-display-name-${mode}`}
            className="text-xs font-semibold text-[var(--text-ink)]"
          >
            Tên hiển thị / Biệt danh (2–30 ký tự)
          </label>
          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
            {nameInput.trim().length}/30
          </span>
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
          Chỉ dùng chữ cái tiếng Việt, tiếng Anh hoặc chữ Hán và khoảng trắng. Không dùng số, ký tự
          đặc biệt, emoji, tên trùng thành viên khác hoặc giả mạo Quản trị viên.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            id={`profile-display-name-${mode}`}
            type="text"
            required
            maxLength={30}
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
              setNameFeedback(null);
            }}
            placeholder="Ví dụ: Minh Anh hoặc 李明"
            aria-invalid={nameHasError}
            className={`min-h-[44px] flex-1 rounded-lg border bg-[var(--bg-surface)] px-3 text-base text-[var(--text-ink)] ${
              nameHasError
                ? 'border-[#B91C1C] dark:border-[#EF4444]'
                : 'border-[var(--border-hairline)]'
            }`}
          />
          <button
            type="submit"
            disabled={savingName || !liveNameValidation.ok}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-seal)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:cursor-not-allowed disabled:opacity-45 shrink-0 cursor-pointer"
          >
            {savingName ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            <span>{savingName ? 'Đang kiểm tra...' : 'Lưu tên'}</span>
          </button>
        </div>

        {nameHasError && (
          <p role="alert" className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
            {liveNameValidation.reason}
          </p>
        )}

        {nameFeedback && (
          <p
            role="status"
            className={`text-xs font-medium ${
              nameFeedback.type === 'ok'
                ? 'text-[var(--accent-jade)]'
                : 'text-[#B91C1C] dark:text-[#FCA5A5]'
            }`}
          >
            {nameFeedback.text}
          </p>
        )}
      </form>

      {/* 6 Artistic Hán Ngữ Covers Selector */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-ink)]">
            <ImageIcon className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
            <span>Chọn ảnh bìa nghệ thuật Hán Ngữ (6 mẫu)</span>
          </span>
          {savingCover && (
            <span className="text-[11px] text-[var(--text-muted)]">Đang lưu ảnh bìa...</span>
          )}
          {!savingCover && coverNotice && (
            <span className="text-[11px] font-medium text-[var(--accent-jade)]">{coverNotice}</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {PROFILE_COVER_PRESETS.map((preset) => {
            const active = selectedCover === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={savingCover}
                onClick={() => void handleSelectCover(preset.id)}
                aria-pressed={active}
                className={`group overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--accent-seal)] ring-2 ring-[var(--accent-seal)]/25'
                    : 'border-[var(--border-hairline)] hover:border-[var(--text-muted)]'
                }`}
              >
                <ProfileCoverBackdrop
                  coverId={preset.id}
                  className="h-14 w-full"
                  showHanziWatermark={true}
                />
                <div className="flex items-center justify-between gap-1 bg-[var(--bg-surface)] px-2.5 py-1.5">
                  <span className="truncate text-[11px] font-semibold text-[var(--text-ink)]">
                    {preset.name}
                  </span>
                  {active && <Check className="h-3 w-3 text-[var(--accent-seal)] shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
        {mode === 'modal' && (
          <Link
            href="/ho-so"
            onClick={onCloseModal}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
            <span>Mở Trang cá nhân đầy đủ (/ho-so)</span>
          </Link>
        )}

        {isAdmin && (
          <Link
            href="/admin"
            onClick={onCloseModal}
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
                Hành động này sẽ xóa hồ sơ, tin nhắn chat, bài đăng cộng đồng, đánh giá cá nhân và
                đăng xuất vĩnh viễn. Bạn chắc chắn muốn tiếp tục?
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
  );
}
