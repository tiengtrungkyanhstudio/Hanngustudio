'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, Lock, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { AdminDevicesSection } from '@/components/AdminDevicesSection';
import { getBrowserSupabaseClient } from '@/lib/supabase';

interface MemberRow {
  id: string;
  email: string | null;
  full_name: string | null;
  role: 'admin' | 'student';
  created_at?: string | null;
}

const ADMIN_PROFILES_POLICY_SQL = `-- Cho phép Quản trị viên xem toàn bộ danh sách thành viên & Gmail gốc trong bảng profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all member profiles"
  ON public.profiles FOR SELECT
  USING (
    auth.uid() = id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );`;

export function AdminMembersPanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email) && profile?.role === 'admin');

  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorText(null);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, role, created_at')
        .order('role', { ascending: true })
        .limit(500);

      if (error) {
        // Fallback if profiles doesn't have created_at column
        if (error.code === '42703' || error.message.toLowerCase().includes('created_at')) {
          const retry = await supabase
            .from('profiles')
            .select('id, email, full_name, role')
            .limit(500);
          if (retry.error) {
            setErrorText(retry.error.message);
            return;
          }
          setMembers(
            (retry.data ?? []).map((r) => ({
              id: String(r.id),
              email: typeof r.email === 'string' ? r.email : null,
              full_name: typeof r.full_name === 'string' ? r.full_name : null,
              role: r.role === 'admin' ? 'admin' : 'student',
            }))
          );
          return;
        }
        setErrorText(error.message);
        return;
      }

      setMembers(
        (data ?? []).map((r) => ({
          id: String(r.id),
          email: typeof r.email === 'string' ? r.email : null,
          full_name: typeof r.full_name === 'string' ? r.full_name : null,
          role: r.role === 'admin' ? 'admin' : 'student',
          created_at: typeof r.created_at === 'string' ? r.created_at : null,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        (m.full_name ?? '').toLowerCase().includes(q) ||
        (m.email ?? '').toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(ADMIN_PROFILES_POLICY_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (!isAdmin) return null;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[var(--accent-seal)]" />
              <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
                Quản lý Thành viên &amp; Kiểm duyệt Gmail
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Chỉ Quản trị viên đã đăng nhập mới được phép xem địa chỉ Gmail gốc của từng học viên
              để phục vụ đối soát và kiểm duyệt nội dung.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadMembers()}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>

        {/* Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo biệt danh hoặc Gmail gốc..."
              aria-label="Tìm kiếm thành viên"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-9 pr-3 text-base text-[var(--text-ink)]"
            />
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs text-[var(--text-muted)]">
            <Lock className="h-3.5 w-3.5 text-[var(--accent-jade)]" />
            <span>
              Hiển thị <strong className="text-[var(--text-ink)]">{filteredMembers.length}</strong> /{' '}
              {members.length} tài khoản
            </span>
          </div>
        </div>

        {errorText && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-xs text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]">
            Không thể tải danh sách thành viên: {errorText}
          </div>
        )}

        {loading ? (
          <p className="py-6 text-center text-sm text-[var(--text-muted)]">
            Đang tải danh sách thành viên...
          </p>
        ) : filteredMembers.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-muted)]">
            Không tìm thấy thành viên nào phù hợp.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tên hiển thị (Công khai)</th>
                  <th className="px-4 py-3 font-semibold">Gmail gốc (Chỉ Admin thấy)</th>
                  <th className="px-4 py-3 font-semibold">Vai trò</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] bg-[var(--bg-surface)]">
                {filteredMembers.map((member) => (
                  <tr key={member.id} className="hover:bg-[var(--bg-canvas)]/60">
                    <td className="px-4 py-3 font-semibold text-[var(--text-ink)]">
                      {member.full_name || 'Chưa đặt biệt danh'}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[var(--text-ink)]">
                      {member.email || '—'}
                    </td>
                    <td className="px-4 py-3">
                      {member.role === 'admin' && isOfficialAdminEmail(member.email) ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[var(--accent-seal)]/35 bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-seal)] dark:bg-[#991B1B]/25">
                          <ShieldCheck className="h-3 w-3" />
                          <span>Quản trị viên</span>
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">Học viên</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <details className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
          <summary className="cursor-pointer font-semibold text-[var(--text-ink)]">
            Chính sách RLS Supabase khuyến nghị cho bảng profiles (nếu chỉ thấy 1 dòng)
          </summary>
          <div className="mt-2.5 space-y-2">
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-ink)] cursor-pointer"
            >
              {copiedSql ? (
                <Check className="h-3 w-3 text-[var(--accent-jade)]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copiedSql ? 'Đã sao chép SQL' : 'Sao chép SQL'}</span>
            </button>
            <pre className="overflow-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 font-mono text-[11px] text-[var(--text-ink)]">
              {ADMIN_PROFILES_POLICY_SQL}
            </pre>
          </div>
        </details>
      </section>

      <div className="rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] px-6 pb-6">
        <AdminDevicesSection />
      </div>
    </div>
  );
}
