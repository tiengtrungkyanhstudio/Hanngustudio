'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Laptop,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import {
  MAX_DEVICES,
  MAX_DEVICE_REMOVALS_30_DAYS,
  formatDeviceLastActive,
  type UserDeviceRecord,
} from '@/lib/deviceTracking';
import { getBrowserSupabaseClient } from '@/lib/supabase';

interface AdminUserDeviceGroup {
  userId: string;
  userEmail: string;
  fullName: string;
  devices: UserDeviceRecord[];
  removalsLast30Days: number;
}

function DeviceKindIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes('ipad') || lower.includes('tablet')) {
    return <Tablet className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />;
  }
  if (lower.includes('iphone') || lower.includes('android')) {
    return <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />;
  }
  return <Laptop className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />;
}

export function AdminDevicesSection() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [userGroups, setUserGroups] = useState<AdminUserDeviceGroup[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(
    null
  );

  const loadDevices = useCallback(async () => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin/devices', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        missingTable?: boolean;
        users?: AdminUserDeviceGroup[];
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        setNotice({
          type: 'warning',
          text: payload.error || 'Không thể tải danh sách thiết bị học viên.',
        });
        return;
      }
      setMissingTable(Boolean(payload.missingTable));
      setUserGroups(payload.users ?? []);
    } catch {
      setNotice({
        type: 'warning',
        text: 'Kết nối máy chủ tạm gián đoạn khi tải thiết bị học viên.',
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadDevices();
    }
  }, [isAdmin, loadDevices]);

  if (!isAdmin) return null;

  const handleResetUserDevices = async (group: AdminUserDeviceGroup) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return;

    setBusyKey(`reset:${group.userId}`);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/devices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'reset_user',
          userId: group.userId,
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        setNotice({
          type: 'warning',
          text: payload.error || 'Không thể đặt lại thiết bị học viên.',
        });
        return;
      }
      setNotice({
        type: 'success',
        text: `Đã đặt lại thiết bị cho ${group.userEmail || group.fullName || group.userId}.`,
      });
      await loadDevices();
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveSingleDevice = async (group: AdminUserDeviceGroup, deviceId: string) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return;

    setBusyKey(`del:${group.userId}:${deviceId}`);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/devices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'remove_device',
          userId: group.userId,
          deviceId,
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        setNotice({
          type: 'warning',
          text: payload.error || 'Không thể gỡ thiết bị này.',
        });
        return;
      }
      setNotice({
        type: 'success',
        text: `Đã gỡ 1 thiết bị của ${group.userEmail || group.fullName || group.userId}.`,
      });
      await loadDevices();
    } finally {
      setBusyKey(null);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredGroups = q
    ? userGroups.filter(
        (g) =>
          g.userEmail.toLowerCase().includes(q) ||
          g.fullName.toLowerCase().includes(q) ||
          g.devices.some((d) => d.device_name.toLowerCase().includes(q))
      )
    : userGroups;

  return (
    <section className="mt-6 border-t border-[var(--border-hairline)] pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Quản lý Thiết bị Học viên (Giới hạn tối đa {MAX_DEVICES} máy / tài khoản)
          </h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Xem danh sách thiết bị đang đăng nhập của từng học viên và bấm &ldquo;Đặt lại thiết bị&rdquo; khi học viên đổi điện thoại mới nhờ hỗ trợ.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDevices()}
          disabled={loading}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới thiết bị</span>
        </button>
      </div>

      {missingTable && (
        <div className="mt-3 rounded-xl border border-[#D4AF37] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
          Chưa khởi tạo bảng <code className="font-mono">user_devices</code> &amp;{' '}
          <code className="font-mono">device_removal_logs</code> trên Supabase. Bấm{' '}
          <strong>&ldquo;Sao chép SQL bảng &amp; Bucket&rdquo;</strong> và chạy trong Supabase SQL Editor.
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`mt-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            notice.type === 'success'
              ? 'border-[#0F766E]/40 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              : 'border-[#B45309]/45 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo email, tên học viên hoặc thiết bị..."
            className="min-h-[40px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-9 pr-3 text-xs text-[var(--text-ink)]"
          />
        </div>
        <span className="text-xs text-[var(--text-muted)]">
          Tổng tài khoản có thiết bị:{' '}
          <strong className="font-mono-tabular text-[#0F294A] dark:text-[#D4AF37]">
            {filteredGroups.length}
          </strong>
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {loading ? (
          <p className="py-4 text-xs text-[var(--text-muted)]">
            Đang tải danh sách thiết bị học viên...
          </p>
        ) : filteredGroups.length === 0 ? (
          <p className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-muted)]">
            Chưa có học viên nào đăng ký thiết bị.
          </p>
        ) : (
          filteredGroups.map((group) => {
            const isResetting = busyKey === `reset:${group.userId}`;
            return (
              <article
                key={group.userId}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {group.fullName || group.userEmail || group.userId.slice(0, 8)}
                      </p>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono-tabular text-[11px] font-bold ${
                          group.devices.length >= MAX_DEVICES
                            ? 'bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
                            : 'bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                        }`}
                      >
                        {group.devices.length}/{MAX_DEVICES} thiết bị
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                        · Đổi 30 ngày: {group.removalsLast30Days}/{MAX_DEVICE_REMOVALS_30_DAYS}
                      </span>
                    </div>
                    {group.userEmail && (
                      <p className="mt-0.5 font-mono-tabular text-xs text-[var(--text-muted)]">
                        {group.userEmail}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void handleResetUserDevices(group)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer"
                  >
                    {isResetting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4AF37]" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5 text-[#D4AF37]" />
                    )}
                    <span>{isResetting ? 'Đang đặt lại...' : 'Đặt lại thiết bị'}</span>
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {group.devices.map((dev) => {
                    const isDel = busyKey === `del:${group.userId}:${dev.device_id}`;
                    return (
                      <div
                        key={dev.id || dev.device_id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <DeviceKindIcon name={dev.device_name} />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                              {dev.device_name}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                              {formatDeviceLastActive(dev.last_active)}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => void handleRemoveSingleDevice(group, dev.device_id)}
                          aria-label={`Gỡ thiết bị ${dev.device_name}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#B45309]/40 bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-45 dark:bg-[#2A2212] dark:text-[#FCD34D] cursor-pointer"
                        >
                          {isDel ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
