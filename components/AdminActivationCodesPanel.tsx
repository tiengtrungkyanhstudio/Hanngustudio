'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import {
  generateRandomActivationCode,
  sanitizeActivationCodeText,
  type ActivationCodeRecord,
  type CodeRedemptionRecord,
} from '@/lib/activationCodes';
import { DIGITAL_COMMERCE_SETUP_SQL } from '@/lib/learningSql';
import { getBrowserSupabaseClient } from '@/lib/supabase';

const GROUP_PRESETS = [
  { label: '1 người', value: 1 },
  { label: 'Nhóm 2 người', value: 2 },
  { label: 'Nhóm 3 người', value: 3 },
] as const;

function toDateInputValue(isoString: string | null): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function toEndOfDayIso(dateInput: string): string | null {
  const trimmed = dateInput.trim();
  if (!trimmed) return null;
  const d = new Date(`${trimmed}T23:59:59.000Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function formatViDateTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminActivationCodesPanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [codes, setCodes] = useState<ActivationCodeRecord[]>([]);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Create form states
  const [newCode, setNewCode] = useState('');
  const [newMaxUses, setNewMaxUses] = useState<number>(2);
  const [newNote, setNewNote] = useState('');
  const [newExpiresDate, setNewExpiresDate] = useState('');
  const [creating, setCreating] = useState(false);

  // Inline edit states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editMaxUses, setEditMaxUses] = useState<number>(1);
  const [editNote, setEditNote] = useState('');
  const [editExpiresDate, setEditExpiresDate] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Row mutations (toggle / delete)
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Redemptions modal states
  const [redemptionsModalCode, setRedemptionsModalCode] =
    useState<ActivationCodeRecord | null>(null);
  const [redemptionsLoading, setRedemptionsLoading] = useState(false);
  const [redemptions, setRedemptions] = useState<CodeRedemptionRecord[]>([]);
  const [redemptionsError, setRedemptionsError] = useState<string | null>(null);

  const getToken = useCallback(async (): Promise<string | null> => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token ?? null;
  }, []);

  const loadCodes = useCallback(async () => {
    if (!isAdmin) return;
    const token = await getToken();
    if (!token) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin/activation-codes', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        missingTable?: boolean;
        codes?: ActivationCodeRecord[];
        error?: string;
      };

      if (!res.ok || !payload.ok) {
        setNotice({
          type: 'error',
          text: payload.error || 'Không thể tải danh sách mã kích hoạt.',
        });
        return;
      }

      setMissingTable(Boolean(payload.missingTable));
      setCodes(payload.codes ?? []);
    } catch {
      setNotice({
        type: 'error',
        text: 'Lỗi kết nối khi tải danh sách mã kích hoạt.',
      });
    } finally {
      setLoading(false);
    }
  }, [getToken, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadCodes();
    }
  }, [isAdmin, loadCodes]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(DIGITAL_COMMERCE_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setNotice({
        type: 'error',
        text: 'Trình duyệt không hỗ trợ tự động sao chép.',
      });
    }
  };

  const handleCopyCode = async (rec: ActivationCodeRecord) => {
    try {
      await navigator.clipboard.writeText(rec.code);
      setCopiedCodeId(rec.id);
      setTimeout(() => {
        setCopiedCodeId((prev) => (prev === rec.id ? null : prev));
      }, 2000);
    } catch {
      setNotice({
        type: 'error',
        text: 'Không thể sao chép mã tự động trên trình duyệt này.',
      });
    }
  };

  const handleGenerateRandomCode = () => {
    setNewCode(generateRandomActivationCode(newMaxUses));
    setNotice(null);
  };

  const handleCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeActivationCodeText(newCode);
    if (cleaned.length < 4) {
      setNotice({
        type: 'error',
        text: 'Vui lòng nhập tên mã tối thiểu 4 ký tự (hoặc bấm "Tạo ngẫu nhiên").',
      });
      return;
    }

    const token = await getToken();
    if (!token) return;

    setCreating(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/activation-codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: cleaned,
          max_uses: newMaxUses,
          note: newNote.trim(),
          expires_at: toEndOfDayIso(newExpiresDate),
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        missingTable?: boolean;
        code?: ActivationCodeRecord;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.code) {
        if (payload.missingTable) {
          setMissingTable(true);
        }
        setNotice({
          type: 'error',
          text: payload.error || 'Không thể tạo mã kích hoạt mới.',
        });
        return;
      }

      setCodes((prev) => [payload.code!, ...prev]);
      setNewCode('');
      setNewNote('');
      setNewExpiresDate('');
      setMissingTable(false);
      setNotice({
        type: 'success',
        text: `Đã tạo mã "${payload.code.code}" (${payload.code.max_uses} lượt kích hoạt).`,
      });
    } catch {
      setNotice({
        type: 'error',
        text: 'Lỗi kết nối khi tạo mã kích hoạt mới.',
      });
    } finally {
      setCreating(false);
    }
  };

  const startEditing = (rec: ActivationCodeRecord) => {
    setEditingId(rec.id);
    setEditCode(rec.code);
    setEditMaxUses(rec.max_uses);
    setEditNote(rec.note);
    setEditExpiresDate(toDateInputValue(rec.expires_at));
    setConfirmDeleteId(null);
    setNotice(null);
  };

  const handleSaveEdit = async (id: string) => {
    const cleaned = sanitizeActivationCodeText(editCode);
    if (cleaned.length < 4) {
      setNotice({
        type: 'error',
        text: 'Tên mã kích hoạt phải có ít nhất 4 ký tự.',
      });
      return;
    }

    const token = await getToken();
    if (!token) return;

    setSavingEdit(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/activation-codes', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id,
          code: cleaned,
          max_uses: editMaxUses,
          note: editNote.trim(),
          expires_at: toEndOfDayIso(editExpiresDate),
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        code?: ActivationCodeRecord;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.code) {
        setNotice({
          type: 'error',
          text: payload.error || 'Không thể lưu chỉnh sửa mã kích hoạt.',
        });
        return;
      }

      setCodes((prev) => prev.map((c) => (c.id === id ? payload.code! : c)));
      setEditingId(null);
      setNotice({
        type: 'success',
        text: `Đã cập nhật mã "${payload.code.code}".`,
      });
    } catch {
      setNotice({
        type: 'error',
        text: 'Lỗi kết nối khi cập nhật mã kích hoạt.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (rec: ActivationCodeRecord) => {
    const token = await getToken();
    if (!token) return;

    setTogglingId(rec.id);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/activation-codes', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: rec.id,
          is_active: !rec.is_active,
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        code?: ActivationCodeRecord;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.code) {
        setNotice({
          type: 'error',
          text: payload.error || 'Không thể đổi trạng thái mã.',
        });
        return;
      }

      setCodes((prev) => prev.map((c) => (c.id === rec.id ? payload.code! : c)));
    } catch {
      setNotice({
        type: 'error',
        text: 'Lỗi kết nối khi đổi trạng thái mã.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteCode = async (rec: ActivationCodeRecord) => {
    const token = await getToken();
    if (!token) return;

    setDeletingId(rec.id);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/activation-codes?id=${encodeURIComponent(rec.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const payload = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !payload.ok) {
        setNotice({
          type: 'error',
          text: payload.error || 'Không thể xóa mã kích hoạt.',
        });
        return;
      }

      setCodes((prev) => prev.filter((c) => c.id !== rec.id));
      setConfirmDeleteId(null);
      if (editingId === rec.id) setEditingId(null);
      setNotice({
        type: 'success',
        text: `Đã xóa mã "${rec.code}".`,
      });
    } catch {
      setNotice({
        type: 'error',
        text: 'Lỗi kết nối khi xóa mã kích hoạt.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenRedemptions = async (rec: ActivationCodeRecord) => {
    setRedemptionsModalCode(rec);
    setRedemptions([]);
    setRedemptionsError(null);
    setRedemptionsLoading(true);

    const token = await getToken();
    if (!token) {
      setRedemptionsError('Phiên đăng nhập quản trị không hợp lệ.');
      setRedemptionsLoading(false);
      return;
    }

    try {
      const res = await fetch(
        `/api/admin/activation-codes?codeId=${encodeURIComponent(rec.id)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const payload = (await res.json()) as {
        ok?: boolean;
        redemptions?: CodeRedemptionRecord[];
        error?: string;
      };

      if (!res.ok || !payload.ok) {
        setRedemptionsError(
          payload.error || 'Không thể tải danh sách người dùng đã kích hoạt mã này.'
        );
        return;
      }

      setRedemptions(payload.redemptions ?? []);
    } catch {
      setRedemptionsError('Lỗi kết nối khi tải lịch sử sử dụng mã.');
    } finally {
      setRedemptionsLoading(false);
    }
  };

  if (!isAdmin) return null;

  return (
    <section
      aria-label="Quản lý mã kích hoạt và gói học nhóm cho Admin"
      className="mt-8 rounded-2xl border-2 border-[#D4AF37]/85 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] text-[#D4AF37]">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              Quản trị viên · Gói Học Nhóm &amp; Cấp Mã Học Viên
            </p>
            <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
              Quản lý Mã Kích Hoạt &amp; Gói Học Nhóm
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopySql()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/75 bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#0F294A] hover:bg-[var(--bg-subtle)] dark:bg-[#20242D] dark:text-[#FAF8F5] cursor-pointer"
          >
            {copiedSql ? (
              <Check className="h-4 w-4 text-[#0F766E]" />
            ) : (
              <Copy className="h-4 w-4 text-[#D4AF37]" />
            )}
            <span>{copiedSql ? 'Đã sao chép SQL' : 'Sao chép SQL mã kích hoạt'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadCodes()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới ({codes.length})</span>
          </button>
        </div>
      </div>

      {/* Missing SQL Helper */}
      {missingTable && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[#B45309]/50 bg-[#FFFBEB] p-4 text-xs leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
        >
          <p className="font-bold">
            Chưa phát hiện bảng &quot;activation_codes&quot; trên Supabase:
          </p>
          <p className="mt-1">
            Bấm nút <strong>&quot;Sao chép SQL mã kích hoạt&quot;</strong> ở góc trên và dán chạy
            trong Supabase SQL Editor để tạo bảng <code>activation_codes</code>,{' '}
            <code>code_redemptions</code> và hàm RPC <code>redeem_activation_code</code>.
          </p>
        </div>
      )}

      {/* Notice Banner */}
      {notice && (
        <div
          role="status"
          className={`mt-4 rounded-xl border p-3.5 text-xs font-medium leading-relaxed ${
            notice.type === 'success'
              ? 'border-[#0F766E]/40 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              : 'border-[#B45309]/45 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Quick Create Code Form (Touch-friendly iPad) */}
      <form
        onSubmit={handleCreateCode}
        className="mt-5 rounded-xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-4 dark:bg-[#171A21] sm:p-5"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            <Plus className="h-4 w-4 text-[#D4AF37]" />
            <span>Tạo mã kích hoạt / Mã học nhóm mới</span>
          </h3>
          <span className="text-[11px] font-medium text-[var(--text-muted)]">
            Tự động viết hoa chữ cái
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Code Name + Random Generator */}
          <div className="lg:col-span-5">
            <label
              htmlFor="admin-new-code"
              className="mb-1.5 block text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]"
            >
              Tên mã kích hoạt
            </label>
            <div className="flex items-stretch gap-2">
              <input
                id="admin-new-code"
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(sanitizeActivationCodeText(e.target.value))}
                placeholder="VD: HNS-DOI-2026"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 font-mono-tabular text-base font-bold tracking-wide text-[#0F294A] uppercase outline-none focus:border-[#D4AF37] dark:text-[#FAF8F5]"
              />
              <button
                type="button"
                onClick={handleGenerateRandomCode}
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                <span>Tạo ngẫu nhiên</span>
              </button>
            </div>
          </div>

          {/* Max Uses Presets + Custom Number */}
          <div className="lg:col-span-7">
            <span className="mb-1.5 block text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
              Số lượt sử dụng tối đa (Quy mô gói nhóm)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {GROUP_PRESETS.map((preset) => {
                const selected = newMaxUses === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setNewMaxUses(preset.value)}
                    className={`min-h-[46px] rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="admin-new-max-uses"
                  className="text-xs font-medium text-[var(--text-muted)] whitespace-nowrap"
                >
                  Tùy chỉnh:
                </label>
                <input
                  id="admin-new-max-uses"
                  type="number"
                  min={1}
                  max={500}
                  value={newMaxUses}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    setNewMaxUses(
                      Number.isFinite(parsed) && parsed >= 1 ? Math.min(500, Math.round(parsed)) : 1
                    );
                  }}
                  className="min-h-[46px] w-20 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-center font-mono-tabular text-base font-bold text-[#0F294A] outline-none focus:border-[#D4AF37] dark:text-[#FAF8F5]"
                />
              </div>
            </div>
          </div>

          {/* Note */}
          <div className="lg:col-span-6">
            <label
              htmlFor="admin-new-note"
              className="mb-1.5 block text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]"
            >
              Ghi chú (tên học viên / lớp / gói đã mua)
            </label>
            <input
              id="admin-new-note"
              type="text"
              maxLength={200}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="VD: Bạn Minh mua gói 2 người qua Zalo"
              className="min-h-[46px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-base text-[var(--text-ink)] outline-none focus:border-[#D4AF37]"
            />
          </div>

          {/* Optional Expiry */}
          <div className="lg:col-span-3">
            <label
              htmlFor="admin-new-expiry"
              className="mb-1.5 block text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]"
            >
              Ngày hết hạn (không bắt buộc)
            </label>
            <input
              id="admin-new-expiry"
              type="date"
              value={newExpiresDate}
              onChange={(e) => setNewExpiresDate(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-base text-[var(--text-ink)] outline-none focus:border-[#D4AF37]"
            />
          </div>

          {/* Submit */}
          <div className="flex items-end lg:col-span-3">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-60 cursor-pointer"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
              ) : (
                <Plus className="h-4 w-4 text-[#D4AF37]" />
              )}
              <span>{creating ? 'Đang tạo mã...' : 'Tạo mã mới'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Codes Management List */}
      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Danh sách mã đã phát hành ({codes.length})
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Bấm &quot;Sao chép&quot; để gửi nhanh cho học viên qua Zalo / Messenger
          </p>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
              />
            ))}
          </div>
        ) : codes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4AF37]/60 bg-[#FAF8F5] p-6 text-center text-xs text-[var(--text-muted)] dark:bg-[#171A21]">
            Chưa có mã kích hoạt nào. Hãy tạo mã mới ở biểu mẫu phía trên để cấp cho học viên
            hoặc nhóm học đôi/nhóm 3 người.
          </div>
        ) : (
          <div className="space-y-3">
            {codes.map((rec) => {
              const isEditing = editingId === rec.id;
              const isDeletingConfirm = confirmDeleteId === rec.id;
              const isExpired =
                Boolean(rec.expires_at) && new Date(rec.expires_at!).getTime() <= Date.now();
              const isFull = rec.used_count >= rec.max_uses;
              const usagePercent = Math.min(
                100,
                Math.round((rec.used_count / Math.max(1, rec.max_uses)) * 100)
              );

              return (
                <div
                  key={rec.id}
                  className="rounded-xl border border-[#D4AF37]/55 bg-[var(--bg-canvas)] p-4 transition-colors"
                >
                  {isEditing ? (
                    /* Inline Edit Form */
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                          Đang chỉnh sửa mã: {rec.code}
                        </p>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Đóng</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                        <div className="lg:col-span-3">
                          <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
                            Tên mã
                          </label>
                          <input
                            type="text"
                            value={editCode}
                            onChange={(e) => setEditCode(sanitizeActivationCodeText(e.target.value))}
                            className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] px-3 py-2 font-mono-tabular text-base font-bold text-[#0F294A] uppercase outline-none dark:text-[#FAF8F5]"
                          />
                        </div>

                        <div className="lg:col-span-2">
                          <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
                            Tổng lượt ({rec.used_count} đã dùng)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={editMaxUses}
                            onChange={(e) => {
                              const parsed = Number(e.target.value);
                              setEditMaxUses(
                                Number.isFinite(parsed) && parsed >= 1
                                  ? Math.min(500, Math.round(parsed))
                                  : 1
                              );
                            }}
                            className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] px-3 py-2 font-mono-tabular text-base font-bold text-[#0F294A] outline-none dark:text-[#FAF8F5]"
                          />
                        </div>

                        <div className="lg:col-span-4">
                          <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
                            Ghi chú
                          </label>
                          <input
                            type="text"
                            maxLength={200}
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] px-3 py-2 text-base text-[var(--text-ink)] outline-none"
                          />
                        </div>

                        <div className="lg:col-span-3">
                          <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
                            Hạn sử dụng
                          </label>
                          <input
                            type="date"
                            value={editExpiresDate}
                            onChange={(e) => setEditExpiresDate(e.target.value)}
                            className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] px-3 py-2 text-base text-[var(--text-ink)] outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => void handleSaveEdit(rec.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] disabled:opacity-60 cursor-pointer"
                        >
                          {savingEdit ? (
                            <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                          ) : (
                            <Save className="h-4 w-4 text-[#D4AF37]" />
                          )}
                          <span>Lưu thay đổi</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Standard Code Display Row */
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      {/* Left: Code + Copy + Note + Usage */}
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="inline-flex items-center rounded-lg border border-[#D4AF37]/75 bg-[#0F294A] px-3 py-1.5 font-mono-tabular text-sm font-bold tracking-wider text-[#D4AF37]">
                            {rec.code}
                          </span>

                          <button
                            type="button"
                            onClick={() => void handleCopyCode(rec)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/65 bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            {copiedCodeId === rec.id ? (
                              <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
                            )}
                            <span>{copiedCodeId === rec.id ? 'Đã chép' : 'Sao chép'}</span>
                          </button>

                          {!rec.is_active ? (
                            <span className="inline-flex items-center rounded-md border border-[#B45309]/45 bg-[#FFFBEB] px-2 py-1 text-[11px] font-bold text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
                              Đang tạm khóa
                            </span>
                          ) : isExpired ? (
                            <span className="inline-flex items-center rounded-md border border-[#B45309]/45 bg-[#FFFBEB] px-2 py-1 text-[11px] font-bold text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
                              Đã hết hạn
                            </span>
                          ) : isFull ? (
                            <span className="inline-flex items-center rounded-md border border-[#D4AF37]/60 bg-[#FAF8F5] px-2 py-1 text-[11px] font-bold text-[#0F294A] dark:bg-[#20242D] dark:text-[#D4AF37]">
                              Đã dùng hết lượt
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-md border border-[#0F766E]/35 bg-[#F0FDFA] px-2 py-1 text-[11px] font-bold text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]">
                              Đang mở kích hoạt
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                          <span>
                            <strong className="text-[#0F294A] dark:text-[#FAF8F5]">Ghi chú:</strong>{' '}
                            {rec.note || 'Chưa có ghi chú'}
                          </span>
                          <span className="font-mono-tabular">
                            <strong className="text-[#0F294A] dark:text-[#FAF8F5]">Đã dùng:</strong>{' '}
                            {rec.used_count} / {rec.max_uses} lượt
                          </span>
                          {rec.expires_at && (
                            <span className="font-mono-tabular">
                              Hạn: {new Date(rec.expires_at).toLocaleDateString('vi-VN')}
                            </span>
                          )}
                        </div>

                        {/* Usage Progress Bar */}
                        <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-[var(--border-hairline)]">
                          <div
                            className={`h-full transition-all ${
                              isFull ? 'bg-[#D4AF37]' : 'bg-[#0F766E]'
                            }`}
                            style={{ width: `${usagePercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Right: Controls (iPad-friendly 44px touch targets) */}
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Toggle Switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={rec.is_active}
                          disabled={togglingId === rec.id}
                          onClick={() => void handleToggleActive(rec)}
                          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                            rec.is_active
                              ? 'border-[#0F766E]/45 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                              : 'border-[#B45309]/50 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
                          }`}
                        >
                          <span
                            className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                              rec.is_active ? 'bg-[#0F766E]' : 'bg-[#B45309]/50'
                            }`}
                          >
                            <span
                              className={`h-3 w-3 rounded-full bg-white transition-transform ${
                                rec.is_active ? 'translate-x-3' : 'translate-x-0'
                              }`}
                            />
                          </span>
                          <span>{rec.is_active ? 'Đang bật' : 'Đã tắt'}</span>
                        </button>

                        {/* View Users */}
                        <button
                          type="button"
                          onClick={() => void handleOpenRedemptions(rec)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[#0F294A] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] cursor-pointer"
                        >
                          <Users className="h-4 w-4 text-[#D4AF37]" />
                          <span>Xem người dùng ({rec.used_count})</span>
                        </button>

                        {/* Edit */}
                        <button
                          type="button"
                          onClick={() => startEditing(rec)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-[#0F294A] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] cursor-pointer"
                        >
                          <Edit3 className="h-4 w-4 text-[#D4AF37]" />
                          <span>Sửa</span>
                        </button>

                        {/* Delete (2-tap inline confirmation, zero window.confirm) */}
                        {isDeletingConfirm ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === rec.id}
                              onClick={() => void handleDeleteCode(rec)}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#B45309] bg-[#B45309] px-3 py-2 text-xs font-bold text-white hover:bg-[#92400E] disabled:opacity-60 cursor-pointer"
                            >
                              {deletingId === rec.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              <span>Xác nhận xóa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#B45309]/45 bg-[#FFFBEB] px-3 py-2 text-xs font-bold text-[#92400E] hover:bg-[#FEF3C7] dark:bg-[#2A2212] dark:text-[#FCD34D] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>Xóa</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: View Code Redemptions (Users who redeemed this code) */}
      {redemptionsModalCode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="redemptions-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#D4AF37] bg-[var(--bg-surface)] p-5 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                  Chi tiết lượt sử dụng mã
                </p>
                <h3
                  id="redemptions-modal-title"
                  className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]"
                >
                  Mã <span className="font-mono-tabular">{redemptionsModalCode.code}</span> (
                  {redemptionsModalCode.used_count}/{redemptionsModalCode.max_uses} lượt)
                </h3>
              </div>

              <button
                type="button"
                aria-label="Đóng danh sách người dùng"
                onClick={() => setRedemptionsModalCode(null)}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[55vh] overflow-y-auto">
              {redemptionsLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--text-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                  <span>Đang tải danh sách tài khoản đã kích hoạt...</span>
                </div>
              ) : redemptionsError ? (
                <div className="rounded-xl border border-[#B45309]/45 bg-[#FFFBEB] p-3.5 text-xs font-medium text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
                  {redemptionsError}
                </div>
              ) : redemptions.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                  Chưa có tài khoản học viên nào nhập mã này.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)]">
                  {redemptions.map((item, idx) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {idx + 1}. {item.user_email || item.user_id}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-[var(--text-muted)]">
                        {formatViDateTime(item.redeemed_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 flex justify-end border-t border-[var(--border-hairline)] pt-3.5">
              <button
                type="button"
                onClick={() => setRedemptionsModalCode(null)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
