'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Laptop,
  Loader2,
  Mail,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import {
  MAX_DEVICES,
  MAX_DEVICE_REMOVALS_30_DAYS,
  formatDeviceLastActive,
  getOrCreateClientDeviceInfo,
  type UserDeviceRecord,
} from '@/lib/deviceTracking';
import { getBrowserSupabaseClient } from '@/lib/supabase';

interface DeviceLimitModalProps {
  open: boolean;
  onClose: () => void;
  devices: UserDeviceRecord[];
  currentDeviceId: string;
  removalsUsedLast30Days: number;
  limitReached: boolean;
  onDevicesUpdated: (payload: {
    devices: UserDeviceRecord[];
    removalsUsedLast30Days: number;
    allowed: boolean;
    limitReached: boolean;
  }) => void;
}

function DeviceTypeIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes('ipad') || lower.includes('tablet')) {
    return <Tablet className="h-4 w-4 shrink-0 text-[#D4AF37]" />;
  }
  if (lower.includes('iphone') || lower.includes('android')) {
    return <Smartphone className="h-4 w-4 shrink-0 text-[#D4AF37]" />;
  }
  return <Laptop className="h-4 w-4 shrink-0 text-[#D4AF37]" />;
}

export function DeviceLimitModal({
  open,
  onClose,
  devices,
  currentDeviceId,
  removalsUsedLast30Days,
  limitReached,
  onDevicesUpdated,
}: DeviceLimitModalProps) {
  const [mounted, setMounted] = useState(false);
  const [removingDeviceId, setRemovingDeviceId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning';
    text: string;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      setRemovingDeviceId(null);
      setFeedback(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const remainingRemovals = Math.max(
    0,
    MAX_DEVICE_REMOVALS_30_DAYS - removalsUsedLast30Days
  );
  const quotaExceeded = remainingRemovals <= 0;

  const handleRemoveDevice = async (targetDevice: UserDeviceRecord) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      setFeedback({
        type: 'warning',
        text: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      });
      return;
    }

    const clientInfo = getOrCreateClientDeviceInfo();
    setRemovingDeviceId(targetDevice.device_id);
    setFeedback(null);

    try {
      const res = await fetch('/api/devices/remove', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetDeviceId: targetDevice.device_id,
          currentDeviceId: currentDeviceId || clientInfo.deviceId,
          currentDeviceName: clientInfo.deviceName,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        quotaExceeded?: boolean;
        allowed?: boolean;
        limitReached?: boolean;
        devices?: UserDeviceRecord[];
        removalsUsedLast30Days?: number;
        error?: string;
      };

      if (!res.ok || !payload.ok) {
        setFeedback({
          type: 'warning',
          text:
            payload.error ||
            'Không thể gỡ thiết bị lúc này. Vui lòng liên hệ Admin truongduckyanh@gmail.com để được hỗ trợ.',
        });
        if (typeof payload.removalsUsedLast30Days === 'number') {
          onDevicesUpdated({
            devices,
            removalsUsedLast30Days: payload.removalsUsedLast30Days,
            allowed: !limitReached,
            limitReached,
          });
        }
        return;
      }

      const nextDevices = payload.devices ?? devices.filter((d) => d.device_id !== targetDevice.device_id);
      const nextUsed =
        typeof payload.removalsUsedLast30Days === 'number'
          ? payload.removalsUsedLast30Days
          : removalsUsedLast30Days + 1;
      const nextAllowed = Boolean(payload.allowed);

      onDevicesUpdated({
        devices: nextDevices,
        removalsUsedLast30Days: nextUsed,
        allowed: nextAllowed,
        limitReached: !nextAllowed,
      });

      setFeedback({
        type: 'success',
        text: nextAllowed
          ? `Đã gỡ "${targetDevice.device_name}" và tự động kích hoạt quyền học trên thiết bị này!`
          : `Đã gỡ "${targetDevice.device_name}".`,
      });
    } catch {
      setFeedback({
        type: 'warning',
        text: 'Kết nối máy chủ tạm gián đoạn khi gỡ thiết bị.',
      });
    } finally {
      setRemovingDeviceId(null);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-limit-modal-title"
      style={{ zIndex: 10000 }}
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-xl max-h-[88dvh] overflow-y-auto rounded-2xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[#0F294A] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-white/10 text-[#D4AF37]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-[#D4AF37]">
                Bảo vệ tài khoản học viên ({devices.length}/{MAX_DEVICES} thiết bị)
              </p>
              <h2
                id="device-limit-modal-title"
                className="font-display text-base font-bold text-[#FAF8F5]"
              >
                Quản lý Thiết bị Đăng nhập
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại thiết bị"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/45 bg-white/10 text-[#FAF8F5] hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          {/* Polite Limit Notice */}
          <div
            className={`rounded-xl border p-4 text-xs leading-relaxed ${
              limitReached
                ? 'border-[#B45309]/60 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
                : 'border-[#D4AF37]/50 bg-[#FAF8F5] text-[#0F294A] dark:bg-[#171A21] dark:text-[#FAF8F5]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
              <p className="font-medium">
                {limitReached
                  ? 'Tài khoản của bạn đã đạt giới hạn tối đa 5 thiết bị đăng nhập. Vui lòng gỡ bớt thiết bị cũ để tiếp tục học trên thiết bị này.'
                  : 'Mỗi tài khoản học viên được phép sử dụng đồng thời tối đa 5 thiết bị. Bạn có thể tự gỡ thiết bị cũ tối đa 2 lần trong 30 ngày.'}
              </p>
            </div>
          </div>

          {/* Removal Quota Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs">
            <span className="text-[var(--text-muted)]">
              Lượt gỡ / đổi thiết bị trong 30 ngày gần nhất:
            </span>
            <span
              className={`font-mono-tabular font-bold ${
                quotaExceeded
                  ? 'text-[#B45309] dark:text-[#FCD34D]'
                  : 'text-[#0F766E] dark:text-[#2DD4BF]'
              }`}
            >
              Đã dùng {removalsUsedLast30Days}/{MAX_DEVICE_REMOVALS_30_DAYS} lượt (còn {remainingRemovals})
            </span>
          </div>

          {feedback && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-medium leading-relaxed ${
                feedback.type === 'success'
                  ? 'border-[#0F766E]/45 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                  : 'border-[#B45309]/50 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {quotaExceeded && (
            <div className="rounded-xl border border-[#D4AF37]/65 bg-[#FAF8F5] p-4 text-xs leading-relaxed text-[#0F294A] dark:bg-[#171A21] dark:text-[#FAF8F5]">
              <p className="font-bold">
                Đã hết 2 lượt tự gỡ thiết bị trong 30 ngày
              </p>
              <p className="mt-1 text-[var(--text-muted)]">
                Để chống chia sẻ tài khoản, mỗi tháng hệ thống giới hạn tối đa 2 lần đổi máy. Nếu bạn mới đổi điện thoại/iPad, vui lòng liên hệ Admin để được đặt lại thiết bị:
              </p>
              <a
                href="mailto:truongduckyanh@gmail.com"
                className="mt-2 inline-flex items-center gap-1.5 font-bold text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37]"
              >
                <Mail className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>truongduckyanh@gmail.com</span>
              </a>
            </div>
          )}

          {/* Device List */}
          <div className="space-y-2.5">
            {devices.length === 0 ? (
              <p className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-center text-xs text-[var(--text-muted)]">
                Chưa có thiết bị nào được ghi nhận cho tài khoản này.
              </p>
            ) : (
              devices.map((dev, index) => {
                const isCurrent = Boolean(currentDeviceId && dev.device_id === currentDeviceId);
                const isRemoving = removingDeviceId === dev.device_id;

                return (
                  <div
                    key={dev.id || dev.device_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/50 bg-[#0F294A]">
                        <DeviceTypeIcon name={dev.device_name} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                            {index + 1}. {dev.device_name}
                          </p>
                          {isCurrent && (
                            <span className="rounded-md border border-[#0F766E]/40 bg-[#F0FDFA] px-2 py-0.5 text-[10px] font-bold text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]">
                              Thiết bị này
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          Hoạt động gần nhất:{' '}
                          <span className="font-mono-tabular">
                            {formatDeviceLastActive(dev.last_active)}
                          </span>
                        </p>
                      </div>
                    </div>

                    {!isCurrent && (
                      <button
                        type="button"
                        disabled={removingDeviceId !== null || quotaExceeded}
                        onClick={() => void handleRemoveDevice(dev)}
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[#B45309]/50 bg-[#FFFBEB] px-3 py-1.5 text-xs font-bold text-[#92400E] transition-colors hover:bg-[#FEF3C7] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#2A2212] dark:text-[#FCD34D] cursor-pointer"
                      >
                        {isRemoving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span>{isRemoving ? 'Đang gỡ...' : 'Gỡ thiết bị'}</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex justify-end border-t border-[var(--border-hairline)] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
            >
              {limitReached ? 'Đóng' : 'Tiếp tục học'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
