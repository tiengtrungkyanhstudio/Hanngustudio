'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { ADMIN_VIP_ACCESS_SQL } from '@/lib/learningSql';
import { getBrowserSupabaseClient } from '@/lib/supabase';

interface MemberVipStatusRow {
  userId: string;
  email: string;
  createdAt: string | null;
  isVip: boolean;
  vipSource: string;
  vipNote: string;
  grantedAt: string | null;
}

type MemberFilter = 'all' | 'vip' | 'free';

function isMissingRpcError(err: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!err) return false;
  const code = err.code ?? '';
  const msg = (err.message ?? '').toLowerCase();
  return (
    code === '42883' ||
    code === 'PGRST202' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

function normalizeVipSourceLabel(raw: unknown, isVip: boolean, isMainAdmin: boolean): string {
  if (isMainAdmin) return 'Admin';
  if (!isVip) return 'Miễn phí';
  const text = typeof raw === 'string' ? raw.trim() : '';
  const lower = text.toLowerCase();
  if (!text) return 'Admin cấp';
  if (lower === 'admin') return 'Admin';
  if (lower === 'admin_grant' || lower.includes('admin cấp')) return 'Admin cấp';
  if (lower === 'code' || lower === 'activation_code' || lower.includes('mã')) return 'Mã nhóm';
  if (
    lower === 'payment' ||
    lower === 'order' ||
    lower === 'payos' ||
    lower === 'sepay' ||
    lower.includes('thanh toán')
  ) {
    return 'Thanh toán';
  }
  return text;
}

function normalizeMemberRow(raw: Record<string, unknown>): MemberVipStatusRow | null {
  const userId =
    typeof raw.user_id === 'string'
      ? raw.user_id.trim()
      : typeof raw.id === 'string'
      ? raw.id.trim()
      : '';
  const email =
    typeof raw.email === 'string'
      ? raw.email.trim()
      : typeof raw.user_email === 'string'
      ? raw.user_email.trim()
      : '';
  if (!userId || !email) return null;

  const isMainAdmin = isOfficialAdminEmail(email);
  const isVip = Boolean(raw.is_vip) || isMainAdmin;
  const vipSource = normalizeVipSourceLabel(
    raw.vip_source ?? raw.source ?? raw.grant_source,
    isVip,
    isMainAdmin
  );
  const rawNote = raw.vip_note ?? raw.note ?? raw.payment_reference ?? raw.activation_code ?? '';
  const vipNote = typeof rawNote === 'string' ? rawNote.trim() : '';

  return {
    userId,
    email,
    createdAt: typeof raw.created_at === 'string' ? raw.created_at : null,
    isVip,
    vipSource,
    vipNote,
    grantedAt:
      typeof raw.granted_at === 'string'
        ? raw.granted_at
        : typeof raw.paid_at === 'string'
        ? raw.paid_at
        : null,
  };
}

function parseRpcFeedback(
  data: unknown,
  defaultSuccess: string,
  defaultError: string
): { ok: boolean; message: string } {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const obj = data as Record<string, unknown>;
    const ok = obj.ok !== undefined ? Boolean(obj.ok) : obj.success !== undefined ? Boolean(obj.success) : true;
    const message =
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message.trim()
        : ok
        ? defaultSuccess
        : defaultError;
    return { ok, message };
  }
  if (typeof data === 'boolean') {
    return {
      ok: data,
      message: data ? defaultSuccess : defaultError,
    };
  }
  if (typeof data === 'string' && data.trim()) {
    return { ok: true, message: data.trim() };
  }
  return { ok: true, message: defaultSuccess };
}

function formatViDate(iso: string | null): string {
  if (!iso) return 'Chưa rõ';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa rõ';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function AdminVipAccessPanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [members, setMembers] = useState<MemberVipStatusRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [missingRpc, setMissingRpc] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Quick grant form
  const [emailInput, setEmailInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [grantingForm, setGrantingForm] = useState(false);

  // Row mutations & list filters
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<MemberFilter>('all');
  const [notice, setNotice] = useState<{ type: 'success' | 'info'; text: string } | null>(
    null
  );

  const loadMembers = useCallback(async () => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('admin_get_all_users_status');
      if (error) {
        if (isMissingRpcError(error)) {
          setMissingRpc(true);
          setMembers([]);
          return;
        }
        setNotice({
          type: 'info',
          text: error.message || 'Không thể tải danh sách thành viên lúc này.',
        });
        return;
      }

      setMissingRpc(false);
      const rows = Array.isArray(data)
        ? data
            .map((row) =>
              row && typeof row === 'object'
                ? normalizeMemberRow(row as Record<string, unknown>)
                : null
            )
            .filter((item): item is MemberVipStatusRow => Boolean(item))
        : [];
      setMembers(rows);
    } catch {
      setNotice({
        type: 'info',
        text: 'Kết nối bị gián đoạn khi tải danh sách thành viên.',
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadMembers();
    }
  }, [isAdmin, loadMembers]);

  const stats = useMemo(() => {
    let vipCount = 0;
    let freeCount = 0;
    for (const m of members) {
      if (m.isVip) vipCount += 1;
      else freeCount += 1;
    }
    return { total: members.length, vipCount, freeCount };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (filterMode === 'vip' && !m.isVip) return false;
      if (filterMode === 'free' && m.isVip) return false;
      if (!q) return true;
      return (
        m.email.toLowerCase().includes(q) ||
        m.vipNote.toLowerCase().includes(q) ||
        m.vipSource.toLowerCase().includes(q)
      );
    });
  }, [filterMode, members, searchQuery]);

  if (!isAdmin) return null;

  const handleQuickGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setNotice({
        type: 'info',
        text: 'Vui lòng nhập đúng địa chỉ Email của học viên hoặc tài khoản test.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setGrantingForm(true);
    try {
      const cleanNote = noteInput.trim() || 'Admin cấp trực tiếp';
      const { data, error } = await supabase.rpc('admin_grant_vip_by_email', {
        p_email: cleanEmail,
        p_note: cleanNote,
      });

      if (error) {
        if (isMissingRpcError(error)) {
          setMissingRpc(true);
          setNotice({
            type: 'info',
            text: 'Cần chạy SQL khởi tạo 3 hàm quản trị VIP trên Supabase trước khi cấp quyền.',
          });
          return;
        }
        setNotice({
          type: 'info',
          text: error.message || 'Không thể cấp quyền VIP lúc này.',
        });
        return;
      }

      const parsed = parseRpcFeedback(
        data,
        `Đã cấp quyền VIP thành công cho ${cleanEmail}.`,
        'Không thể cấp VIP cho email này.'
      );
      setNotice({
        type: parsed.ok ? 'success' : 'info',
        text: parsed.message,
      });

      if (parsed.ok) {
        setEmailInput('');
        setNoteInput('');
        await loadMembers();
      }
    } catch {
      setNotice({
        type: 'info',
        text: 'Lỗi mạng khi gọi hàm cấp quyền VIP.',
      });
    } finally {
      setGrantingForm(false);
    }
  };

  const handleRowGrant = async (member: MemberVipStatusRow) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setBusyUserId(member.userId);
    setNotice(null);
    try {
      const { data, error } = await supabase.rpc('admin_grant_vip_by_email', {
        p_email: member.email,
        p_note: 'Admin cấp trực tiếp',
      });

      if (error) {
        if (isMissingRpcError(error)) setMissingRpc(true);
        setNotice({
          type: 'info',
          text: error.message || 'Không thể cấp VIP cho tài khoản này.',
        });
        return;
      }

      const parsed = parseRpcFeedback(
        data,
        `Đã cấp VIP cho ${member.email}.`,
        'Không thể cấp VIP cho tài khoản này.'
      );
      setNotice({ type: parsed.ok ? 'success' : 'info', text: parsed.message });
      if (parsed.ok) {
        await loadMembers();
      }
    } catch {
      setNotice({
        type: 'info',
        text: 'Lỗi kết nối khi cấp VIP cho tài khoản.',
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRowRevoke = async (member: MemberVipStatusRow) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setBusyUserId(member.userId);
    setNotice(null);
    try {
      const { data, error } = await supabase.rpc('admin_revoke_vip', {
        p_user_id: member.userId,
      });

      if (error) {
        if (isMissingRpcError(error)) setMissingRpc(true);
        setNotice({
          type: 'info',
          text: error.message || 'Không thể thu hồi quyền VIP lúc này.',
        });
        return;
      }

      const parsed = parseRpcFeedback(
        data,
        `Đã thu hồi quyền VIP của ${member.email} — chuyển về Tài khoản Miễn phí.`,
        'Không thể thu hồi quyền VIP của tài khoản này.'
      );
      setNotice({ type: parsed.ok ? 'success' : 'info', text: parsed.message });
      if (parsed.ok) {
        await loadMembers();
      }
    } catch {
      setNotice({
        type: 'info',
        text: 'Lỗi kết nối khi thu hồi quyền VIP.',
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(ADMIN_VIP_ACCESS_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section
      id="quan-ly-cap-quyen-vip"
      aria-label="Quản Lý Cấp Quyền VIP và Tài Khoản Test"
      className="mt-10 rounded-2xl border-2 border-[#D4AF37]/80 bg-[var(--bg-surface)] p-5 shadow-xs sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Khu vực Quản trị Admin</span>
          </p>
          <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
            Quản Lý Cấp Quyền VIP &amp; Tài Khoản Test
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Cấp quyền mở khóa Trọn Bộ HSK 1 (3.0) theo Email hoặc bật/tắt 1 chạm giữa Tài khoản Miễn phí &amp; VIP khi kiểm thử trên iPad / iPhone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/55 bg-[#FAF8F5] px-3 py-1.5 text-xs font-bold text-[#0F294A] dark:bg-[#1E2330] dark:text-[#D4AF37]">
            <Users className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>
              {stats.vipCount} VIP / {stats.total} tài khoản
            </span>
          </span>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadMembers()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Missing SQL RPC Setup Banner */}
      {missingRpc && (
        <div className="mt-4 space-y-3 rounded-xl border border-[#B45309]/55 bg-[#FFFBEB] p-4 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
          <p className="font-bold">
            Chưa khởi tạo 3 hàm quản trị VIP (<code>admin_grant_vip_by_email</code>, <code>admin_revoke_vip</code>, <code>admin_get_all_users_status</code>) trên Supabase.
          </p>
          <p>
            Hãy sao chép đoạn SQL bên dưới và chạy 1 lần trong Supabase SQL Editor để kích hoạt bảng điều khiển thành viên:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              {copiedSql ? (
                <Check className="h-3.5 w-3.5 text-[#D4AF37]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
              )}
              <span>{copiedSql ? 'Đã sao chép SQL Quản Trị VIP' : 'Sao chép SQL Quản Trị VIP'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadMembers()}
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[#D4AF37]/50 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] cursor-pointer"
            >
              Kiểm tra lại
            </button>
          </div>
        </div>
      )}

      {/* Part 1: Quick Grant VIP by Email Form */}
      <form
        onSubmit={handleQuickGrant}
        className="mt-5 rounded-xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-4 dark:bg-[#171A21]"
      >
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#D4AF37]" />
          <h3 className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Cấp VIP nhanh theo Email
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="admin-grant-vip-email"
              className="mb-1.5 block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]"
            >
              Email học viên / tài khoản test
            </label>
            <input
              id="admin-grant-vip-email"
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="hocvien@gmail.com"
              className="min-h-[48px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-ink)] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="admin-grant-vip-note"
              className="mb-1.5 block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]"
            >
              Ghi chú (tùy chọn)
            </label>
            <input
              id="admin-grant-vip-note"
              type="text"
              maxLength={100}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Ví dụ: Tài khoản test iPhone"
              className="min-h-[48px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-ink)] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={grantingForm}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-sm font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {grantingForm ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Crown className="h-4 w-4" />
              )}
              <span>{grantingForm ? 'Đang cấp...' : 'Cấp VIP miễn phí'}</span>
            </button>
          </div>
        </div>
      </form>

      {notice && (
        <div
          role="status"
          className={`mt-4 rounded-xl border p-3.5 text-xs font-semibold leading-relaxed sm:text-sm ${
            notice.type === 'success'
              ? 'border-[#0F766E]/45 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              : 'border-[#B45309]/50 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Part 2: Member Directory & 1-Tap VIP Toggle */}
      <div className="mt-6 space-y-4 border-t border-[var(--border-hairline)] pt-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Danh sách Thành viên &amp; Bật/Tắt VIP 1 chạm
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Chạm vào nút thao tác để chuyển đổi ngay giữa bản Miễn phí và bản VIP cho bất kỳ tài khoản nào.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[210px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo email hoặc ghi chú..."
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 pr-3 pl-9 text-xs text-[var(--text-ink)] focus:border-[#D4AF37] focus:outline-none sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
              {(
                [
                  { id: 'all', label: `Tất cả (${stats.total})` },
                  { id: 'vip', label: `VIP (${stats.vipCount})` },
                  { id: 'free', label: `Miễn phí (${stats.freeCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    filterMode === tab.id
                      ? 'bg-[#0F294A] text-white'
                      : 'text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading && members.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
            <span>Đang tải danh sách thành viên...</span>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-xs text-[var(--text-muted)]">
            {members.length === 0
              ? 'Chưa tải được danh sách tài khoản nào.'
              : 'Không có tài khoản nào khớp với bộ lọc hiện tại.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredMembers.map((member) => {
              const isPrimaryAdmin = isOfficialAdminEmail(member.email);
              const isBusy = busyUserId === member.userId;

              return (
                <article
                  key={member.userId}
                  className={`flex flex-col gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    member.isVip
                      ? 'border-[#D4AF37]/65 bg-[#FAF8F5] dark:bg-[#171A21]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {member.email}
                      </p>

                      {member.isVip ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#D4AF37] bg-[#D4AF37] px-2.5 py-0.5 text-[11px] font-bold text-[#0F294A]">
                          <Crown className="h-3 w-3" />
                          <span>VIP Đã mở khóa</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                          Tài khoản Miễn phí
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
                      <span>Tham gia: {formatViDate(member.createdAt)}</span>
                      {member.isVip && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#92400E] dark:text-[#D4AF37]">
                            Nguồn: {member.vipSource}
                          </span>
                        </>
                      )}
                      {member.vipNote && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="italic">Ghi chú: {member.vipNote}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* 1-Tap Action Button */}
                  <div className="flex shrink-0 items-center justify-end">
                    {isPrimaryAdmin ? (
                      <span className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/50 bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-[#D4AF37]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Admin chính</span>
                      </span>
                    ) : member.isVip ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRowRevoke(member)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#B45309]/60 bg-[#FFFBEB] px-4 py-2 text-xs font-bold text-[#92400E] transition-colors hover:border-[#B45309] disabled:opacity-60 dark:bg-[#2A2212] dark:text-[#FCD34D] sm:w-auto whitespace-nowrap cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <UserMinus className="h-3.5 w-3.5" />
                        )}
                        <span>{isBusy ? 'Đang thu hồi...' : 'Thu hồi VIP'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRowGrant(member)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-60 sm:w-auto whitespace-nowrap cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4AF37]" />
                        ) : (
                          <UserCheck className="h-3.5 w-3.5 text-[#D4AF37]" />
                        )}
                        <span>{isBusy ? 'Đang cấp...' : 'Cấp VIP'}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
