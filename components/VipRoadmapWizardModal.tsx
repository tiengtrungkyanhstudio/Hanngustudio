'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Layers,
  Loader2,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { VipContextIcon } from '@/components/VipContextIcon';
import type { UserLearningAnalyticsRecord } from '@/lib/hsk1Analytics';
import { VIP_2STEP_PERSONALIZATION_SQL } from '@/lib/learningSql';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  FOUNDATION_LEVEL_OPTIONS,
  VIP_CONTEXT_CATALOG,
  type FoundationLevelId,
  type PresetVipContextKey,
} from '@/lib/vipContexts';

interface VipRoadmapWizardModalProps {
  open: boolean;
  onClose: () => void;
  initialFoundation: FoundationLevelId;
  initialContexts: PresetVipContextKey[];
  initialCustomGoal: string;
  isAdmin: boolean;
  onSaved: (updated: UserLearningAnalyticsRecord) => void;
}

export function VipRoadmapWizardModal({
  open,
  onClose,
  initialFoundation,
  initialContexts,
  initialCustomGoal,
  isAdmin,
  onSaved,
}: VipRoadmapWizardModalProps) {
  const [mounted, setMounted] = useState(false);
  const [foundationLevel, setFoundationLevel] =
    useState<FoundationLevelId>(initialFoundation);
  const [selectedContexts, setSelectedContexts] =
    useState<PresetVipContextKey[]>(initialContexts);
  const [customGoal, setCustomGoal] = useState(initialCustomGoal);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsSqlUpgrade, setNeedsSqlUpgrade] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setFoundationLevel(initialFoundation);
    setSelectedContexts(initialContexts);
    setCustomGoal(initialCustomGoal);
    setErrorMsg(null);
    setNeedsSqlUpgrade(false);
  }, [initialContexts, initialCustomGoal, initialFoundation, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open || !mounted) return null;

  const toggleContext = (key: PresetVipContextKey) => {
    setSelectedContexts((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(VIP_2STEP_PERSONALIZATION_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2400);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleSaveRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCustom = customGoal.trim();
    if (selectedContexts.length === 0 && !cleanedCustom) {
      setErrorMsg(
        'Vui lòng chọn ít nhất 1 ngành nghề / ngữ cảnh thực chiến ở Bước 2 (hoặc nhập nhu cầu tùy chỉnh của riêng bạn).'
      );
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg('Không thể kết nối máy chủ xác thực lúc này.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setNeedsSqlUpgrade(false);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setErrorMsg('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        return;
      }

      const res = await fetch('/api/hsk1/analytics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          foundationLevel,
          selectedContexts,
          customContextGoal: cleanedCustom,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        missingTable?: boolean;
        missing2StepColumns?: boolean;
        analytics?: UserLearningAnalyticsRecord;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.analytics) {
        if (payload.missingTable || payload.missing2StepColumns) {
          setNeedsSqlUpgrade(true);
        }
        setErrorMsg(
          payload.error || 'Chưa lưu được lộ trình cá nhân hóa. Vui lòng thử lại.'
        );
        return;
      }

      onSaved(payload.analytics);
      onClose();
    } catch {
      setErrorMsg('Kết nối gián đoạn khi lưu lộ trình cá nhân hóa.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vip-roadmap-wizard-title"
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-[#0F294A]/70 p-3 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        className="my-auto flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-[#0F294A] px-5 py-4 text-[#FAF8F5] sm:px-6">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
              <Compass className="h-3.5 w-3.5" />
              <span>Đặc quyền VIP · Cá nhân hóa 2 Giai đoạn</span>
            </p>
            <h2
              id="vip-roadmap-wizard-title"
              className="font-display mt-0.5 text-lg font-bold text-white sm:text-xl"
            >
              Thiết lập Lộ trình: Nền tảng Cơ bản → Thực chiến Ngành nghề
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng thiết lập lộ trình"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/50 bg-white/10 text-[#FAF8F5] transition-colors hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSaveRoadmap} className="flex flex-1 flex-col overflow-y-auto">
          <div className="space-y-6 p-5 sm:p-6">
            {/* Step 1: Foundation Level */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D4AF37] bg-[#0F294A] text-xs font-bold text-[#D4AF37]">
                    1
                  </span>
                  <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-lg">
                    Phần A · Chọn Nền Tảng Cơ Bản Hiện Tại
                  </h3>
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  Chọn 1 lộ trình HSK 1 (3.0) phù hợp nhất
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {FOUNDATION_LEVEL_OPTIONS.map((opt) => {
                  const selected = foundationLevel === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFoundationLevel(opt.id)}
                      className={`flex flex-col justify-between gap-2.5 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#D4AF37] bg-[#0F294A] text-white shadow-xs'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wider ${
                              selected ? 'text-[#D4AF37]' : 'text-[#B45309] dark:text-[#D4AF37]'
                            }`}
                          >
                            {opt.badge}
                          </span>
                          {selected && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                          )}
                        </div>
                        <p className="text-sm font-bold leading-snug">{opt.title}</p>
                        <p
                          className={`text-xs leading-relaxed ${
                            selected ? 'text-[#FAF8F5]/85' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Real-world Contexts */}
            <section className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#D4AF37] bg-[#D4AF37] text-xs font-bold text-[#0F294A]">
                    2
                  </span>
                  <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-lg">
                    Phần B · Thực Chiến Theo Nhu Cầu &amp; Ngành Nghề
                  </h3>
                </div>
                <span className="text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                  Có thể chọn nhiều mục cùng lúc ({selectedContexts.length} đã chọn)
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {VIP_CONTEXT_CATALOG.map((ctx) => {
                  const selected = selectedContexts.includes(ctx.key);
                  return (
                    <button
                      key={ctx.key}
                      type="button"
                      onClick={() => toggleContext(ctx.key)}
                      className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#D4AF37] bg-[#FAF8F5] ring-1 ring-[#D4AF37] dark:bg-[#1E2430]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#D4AF37]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                            selected
                              ? 'border-[#D4AF37] bg-[#0F294A] text-[#D4AF37]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] dark:text-[#D4AF37]'
                          }`}
                        >
                          <VipContextIcon name={ctx.iconName} className="h-4 w-4" />
                        </span>
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            selected
                              ? 'border-[#0F766E] bg-[#0F766E] text-white'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </div>

                      <div>
                        <p className="text-xs font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5]">
                          {ctx.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                          {ctx.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Custom Goal Input */}
              <div className="rounded-xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                <label
                  htmlFor="vip-custom-context-goal"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>Nhu cầu tùy chỉnh khác (AI tự biên soạn từ vựng &amp; nhập vai riêng)</span>
                </label>
                <input
                  id="vip-custom-context-goal"
                  type="text"
                  maxLength={120}
                  value={customGoal}
                  onChange={(e) => setCustomGoal(e.target.value)}
                  placeholder="Ví dụ: Spa / Làm đẹp, Lái xe công trình, Bán hàng livestream, Kho vận..."
                  className="mt-2 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-ink)] outline-none focus:border-[#D4AF37]"
                />
              </div>
            </section>

            {errorMsg && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-[#B45309]/55 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
              >
                <p className="font-semibold">{errorMsg}</p>
                {needsSqlUpgrade && isAdmin && (
                  <button
                    type="button"
                    onClick={() => void handleCopySql()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                  >
                    {copiedSql ? (
                      <Check className="h-3.5 w-3.5 text-[#D4AF37]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
                    )}
                    <span>
                      {copiedSql
                        ? 'Đã sao chép SQL Lộ trình 2 Bước'
                        : 'Admin: Sao chép SQL Lộ trình 2 Bước'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3.5 sm:px-6">
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Có thể quay lại thay đổi hoặc thêm ngành nghề mới bất cứ lúc nào.</span>
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                Hủy bỏ
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-60 cursor-pointer sm:text-sm"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                ) : (
                  <Save className="h-4 w-4 text-[#D4AF37]" />
                )}
                <span>{saving ? 'Đang lưu lộ trình...' : 'Lưu lộ trình của tôi'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
