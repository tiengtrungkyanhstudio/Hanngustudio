'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Crown,
  Layers,
  Loader2,
  Lock,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  buildHsk1BasePersonalItems,
  groupTemplatesIntoPacks,
  type ContextualVocabTemplate,
  type PersonalDeckSourceType,
} from '@/lib/personalVocabData';

export interface NewDeckPayload {
  title: string;
  source_type: PersonalDeckSourceType;
  context_slug: string;
  description: string;
  items: {
    hanzi: string;
    pinyin: string;
    han_viet: string;
    meaning: string;
    hsk1_anchor: string;
    context_sentence: string;
    context_pinyin: string;
    context_meaning: string;
    memory_tip: string;
  }[];
}

interface AddContextDeckModalProps {
  open: boolean;
  onClose: () => void;
  hasFullVip: boolean;
  isSignedIn: boolean;
  templates: ContextualVocabTemplate[];
  onCreateDeck: (payload: NewDeckPayload) => Promise<void>;
  onRequireSignIn: () => void;
  onOpenCheckout: () => void;
}

type ModalTab = 'base' | 'templates' | 'ai';

const AI_EXAMPLE_CHIPS = [
  'Làm bánh ngọt',
  'Chăm con nhỏ',
  'Đi khám răng',
  'Bán hàng livestream',
  'Lái xe công nghệ',
  'Phỏng vấn xin việc',
  'Nói chuyện với sếp Đài Loan',
] as const;

export function AddContextDeckModal({
  open,
  onClose,
  hasFullVip,
  isSignedIn,
  templates,
  onCreateDeck,
  onRequireSignIn,
  onOpenCheckout,
}: AddContextDeckModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('templates');
  const [submittingKey, setSubmittingKey] = useState<string | null>(null);
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);

  // Cách C: AI custom context
  const [aiGoal, setAiGoal] = useState('');
  const [aiCount, setAiCount] = useState<8 | 12 | 15>(12);
  const [aiLoading, setAiLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const packs = useMemo(() => groupTemplatesIntoPacks(templates), [templates]);

  if (!open) return null;

  const handleAddBaseHsk1 = async (limit: 15 | 100 | 300) => {
    if (!hasFullVip && limit > 15) {
      onOpenCheckout();
      return;
    }
    setErrorMsg(null);
    setSubmittingKey(`base-${limit}`);
    try {
      const items = buildHsk1BasePersonalItems(limit);
      const label =
        limit === 15
          ? 'Nền Tảng HSK 1 (15 từ học thử)'
          : limit === 100
          ? 'Nền Tảng HSK 1 (100 từ sinh tồn)'
          : 'Nền Tảng HSK 1 (Trọn bộ 300 từ)';
      const desc =
        limit === 15
          ? '15 từ HSK 1 (3.0) đầu tiên để làm quen ghép bộ thủ và câu ví dụ.'
          : limit === 100
          ? '100 từ HSK 1 (3.0) giao tiếp sinh tồn thiết yếu theo 8 chủ đề.'
          : 'Trọn bộ 300 từ vựng chuẩn HSK 1 (3.0) đầy đủ 8 chủ đề thực tế.';

      await onCreateDeck({
        title: label,
        source_type: 'hsk1_base',
        context_slug: `hsk1-base-${limit}`,
        description: desc,
        items,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo bộ từ vựng.');
    } finally {
      setSubmittingKey(null);
    }
  };

  const handleAddTemplatePack = async (slug: string) => {
    const pack = packs.find((p) => p.context_slug === slug);
    if (!pack) return;

    const freeItems = pack.items.filter((t) => !t.is_premium);
    const isStarterFreePack = slug === packs[0]?.context_slug && freeItems.length > 0;

    if (!hasFullVip && !isStarterFreePack) {
      onOpenCheckout();
      return;
    }

    const chosenItems = hasFullVip ? pack.items : freeItems;
    if (chosenItems.length === 0) {
      onOpenCheckout();
      return;
    }

    setErrorMsg(null);
    setSubmittingKey(`tpl-${slug}`);
    try {
      const suffix = !hasFullVip && chosenItems.length < pack.totalCount ? ' (Dùng thử)' : '';
      await onCreateDeck({
        title: `${pack.context_title}${suffix}`,
        source_type: 'template',
        context_slug: pack.context_slug,
        description: pack.context_description,
        items: chosenItems.map((t) => ({
          hanzi: t.hanzi,
          pinyin: t.pinyin,
          han_viet: t.han_viet,
          meaning: t.meaning,
          hsk1_anchor: t.hsk1_anchor,
          context_sentence: t.context_sentence,
          context_pinyin: t.context_pinyin,
          context_meaning: t.context_meaning,
          memory_tip: t.memory_tip,
        })),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể thêm bối cảnh mẫu.');
    } finally {
      setSubmittingKey(null);
    }
  };

  const handleGenerateAiContext = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (!hasFullVip) {
      onOpenCheckout();
      return;
    }

    const cleanGoal = aiGoal.trim();
    if (cleanGoal.length < 2) {
      setErrorMsg('Hãy nhập bối cảnh hoặc công việc bạn muốn nói bằng tiếng Trung.');
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg('Chưa kết nối được hệ thống xác thực.');
      return;
    }

    setAiLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        onRequireSignIn();
        return;
      }

      const res = await fetch('/api/personal-vocab/generate-context', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          contextGoal: cleanGoal,
          wordCount: aiCount,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        contextGoal?: string;
        slug?: string;
        description?: string;
        items?: NewDeckPayload['items'];
      };

      if (!res.ok || !payload.ok || !Array.isArray(payload.items)) {
        setErrorMsg(payload.error || 'Không thể biên soạn bộ từ vựng lúc này.');
        return;
      }

      await onCreateDeck({
        title: `${payload.contextGoal || cleanGoal} (Biến tấu AI)`,
        source_type: 'ai_custom',
        context_slug: payload.slug || 'ai-custom',
        description:
          payload.description ||
          `Bộ ${payload.items.length} từ Biến tấu HSK 1+ cho bối cảnh: ${cleanGoal}.`,
        items: payload.items,
      });

      setAiGoal('');
      onClose();
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ AI. Vui lòng thử lại sau vài giây.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thêm bối cảnh từ vựng mong muốn"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0F294A]/55 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/50 bg-[#FAF8F5] text-[#0F294A] shadow-xl dark:bg-[#14171F] dark:text-[#FAF8F5]">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
              Kho nạp vào Sổ Cá Nhân
            </p>
            <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Thêm Bối Cảnh &amp; Bộ Từ Vựng Mong Muốn
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Way Switcher */}
        <div className="flex flex-wrap gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab('templates');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'templates'
                ? 'bg-[#0F294A] text-[#FAF8F5]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>6 Bối Cảnh Mẫu (Biến tấu HSK 1+)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('base');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'base'
                ? 'bg-[#0F294A] text-[#FAF8F5]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Bộ Gốc HSK 1 (3.0)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('ai');
              setErrorMsg(null);
            }}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'ai'
                ? 'bg-[#0F294A] text-[#FAF8F5]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Tạo Bối Cảnh Riêng Bằng AI</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#D97706]/45 bg-[#FFFBEB] px-4 py-3 text-xs font-medium text-[#92400E] dark:bg-[#78350F]/25 dark:text-[#FCD34D]"
            >
              {errorMsg}
            </div>
          )}

          {activeTab === 'base' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  Bộ Gốc &ldquo;Nền Tảng HSK 1 (3.0)&rdquo;
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Chép toàn bộ danh sách chuẩn từ giáo trình 300 từ HSK 1 (3.0) vào sổ cá nhân để bạn
                  tự ghi chú, ghim từ khó và chấm lịch ôn SRS riêng biệt.
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                    <div>
                      <span className="text-[11px] font-bold text-[#0D9488]">Miễn phí</span>
                      <p className="mt-1 text-sm font-bold">15 Từ Đầu Tiên</p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Làm quen giao tiếp chào hỏi, số đếm và từ căn bản.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={submittingKey !== null}
                      onClick={() => void handleAddBaseHsk1(15)}
                      className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-3 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer disabled:opacity-50"
                    >
                      {submittingKey === 'base-15' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5 text-[#D4AF37]" />
                      )}
                      <span>Nạp 15 từ thử</span>
                    </button>
                  </div>

                  <div className="flex flex-col justify-between rounded-xl border border-[#D4AF37]/55 bg-[var(--bg-canvas)] p-4">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4AF37]">
                        {!hasFullVip && <Lock className="h-3 w-3" />}
                        <span>VIP &amp; Admin</span>
                      </span>
                      <p className="mt-1 text-sm font-bold">100 Từ Sinh Tồn</p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Gói gọn 100 từ dùng nhiều nhất để bật miệng nhanh.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={submittingKey !== null}
                      onClick={() => void handleAddBaseHsk1(100)}
                      className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer disabled:opacity-50"
                    >
                      {submittingKey === 'base-100' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : hasFullVip ? (
                        <Plus className="h-3.5 w-3.5" />
                      ) : (
                        <Crown className="h-3.5 w-3.5" />
                      )}
                      <span>{hasFullVip ? 'Nạp 100 từ' : 'Mở khóa VIP'}</span>
                    </button>
                  </div>

                  <div className="flex flex-col justify-between rounded-xl border border-[#D4AF37] bg-[var(--bg-canvas)] p-4">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4AF37]">
                        {!hasFullVip && <Lock className="h-3 w-3" />}
                        <span>VIP &amp; Admin</span>
                      </span>
                      <p className="mt-1 text-sm font-bold">Trọn Bộ 300 Từ</p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Đầy đủ 8 chủ đề chuẩn HSK 1 (3.0) kèm ví dụ Bắc Kinh.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={submittingKey !== null}
                      onClick={() => void handleAddBaseHsk1(300)}
                      className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-3 text-xs font-bold text-[#FAF8F5] hover:bg-[#0A1D36] cursor-pointer disabled:opacity-50"
                    >
                      {submittingKey === 'base-300' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : hasFullVip ? (
                        <Plus className="h-3.5 w-3.5 text-[#D4AF37]" />
                      ) : (
                        <Crown className="h-3.5 w-3.5 text-[#D4AF37]" />
                      )}
                      <span>{hasFullVip ? 'Nạp trọn 300 từ' : 'Mở khóa VIP'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'templates' && (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                Chọn nhanh bộ bối cảnh thực tế biên soạn sẵn (mỗi từ đều có <strong>Gốc HSK 1</strong>{' '}
                nối thẳng sang <strong>Biến tấu HSK 1+</strong>, nạp tức thì không tốn lượt AI).
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {packs.map((pack, packIdx) => {
                  const hasFreeStarter = packIdx === 0 && pack.freeCount > 0;
                  const canAddDirectly = hasFullVip || hasFreeStarter;
                  const isExpanded = expandedSlug === pack.context_slug;

                  return (
                    <div
                      key={pack.context_slug}
                      className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                              {pack.context_title}
                            </h3>
                            <p className="font-mono-tabular mt-0.5 text-[11px] font-semibold text-[#D4AF37]">
                              {pack.totalCount} từ thực chiến
                              {!hasFullVip && hasFreeStarter
                                ? ` · ${pack.freeCount} từ học thử miễn phí`
                                : ''}
                            </p>
                          </div>
                          {!hasFullVip && !hasFreeStarter && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-bold text-[#B45309] dark:text-[#D4AF37]">
                              <Lock className="h-3 w-3 text-[#D4AF37]" />
                              <span>VIP</span>
                            </span>
                          )}
                        </div>

                        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                          {pack.context_description}
                        </p>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSlug(isExpanded ? null : pack.context_slug)
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F294A] hover:underline dark:text-[#D4AF37] cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" />
                              <span>Ẩn xem trước từ vựng</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" />
                              <span>Xem trước danh sách ({pack.totalCount} từ)</span>
                            </>
                          )}
                        </button>

                        {isExpanded && (
                          <ul className="mt-2 space-y-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 text-xs">
                            {pack.items.map((tpl) => {
                              const locked = !hasFullVip && tpl.is_premium;
                              return (
                                <li
                                  key={tpl.id}
                                  className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)]/60 pb-1 last:border-b-0 last:pb-0"
                                >
                                  <span className="font-medium text-[#0F294A] dark:text-[#FAF8F5]">
                                    <span className="font-hanzi font-bold">{tpl.hanzi}</span>{' '}
                                    <span className="text-[var(--text-muted)]">
                                      ({tpl.pinyin}) — {tpl.meaning}
                                    </span>
                                  </span>
                                  {locked ? (
                                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                                  ) : (
                                    <span className="shrink-0 text-[10px] font-semibold text-[#0D9488]">
                                      Mở
                                    </span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={submittingKey !== null}
                        onClick={() => void handleAddTemplatePack(pack.context_slug)}
                        className={`mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                          canAddDirectly
                            ? 'bg-[#0F294A] text-[#FAF8F5] hover:bg-[#0A1D36]'
                            : 'border border-[#D4AF37] bg-[#FAF8F5] text-[#0F294A] hover:bg-[#D4AF37]/15 dark:bg-[#1A1F2B] dark:text-[#D4AF37]'
                        }`}
                      >
                        {submittingKey === `tpl-${pack.context_slug}` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : canAddDirectly ? (
                          <Plus className="h-3.5 w-3.5 text-[#D4AF37]" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
                        )}
                        <span>
                          {hasFullVip
                            ? `Thêm trọn bộ (${pack.totalCount} từ)`
                            : hasFreeStarter
                            ? `Thêm ${pack.freeCount} từ học thử`
                            : 'Mở khóa VIP để thêm bộ này'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'ai' && (
            <form onSubmit={(e) => void handleGenerateAiContext(e)} className="space-y-4">
              <div className="rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      Tự Tạo Bối Cảnh &ldquo;Biến Tấu HSK 1+&rdquo; Bằng Gemini AI
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                      Nhập nghề nghiệp, tình huống đời sống hoặc câu chuyện bạn cần nói — AI sẽ gắn
                      mỗi từ mới vào đúng 1 câu neo HSK 1 quen thuộc và lưu vào sổ riêng của bạn.
                    </p>
                  </div>
                  {!hasFullVip && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#D4AF37] bg-[#D4AF37]/15 px-2.5 py-1 text-[11px] font-bold text-[#B45309] dark:text-[#D4AF37]">
                      <Lock className="h-3 w-3" />
                      <span>Dành cho VIP &amp; Admin</span>
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="ai-context-goal"
                    className="block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]"
                  >
                    Bối cảnh / công việc bạn muốn học:
                  </label>
                  <input
                    id="ai-context-goal"
                    type="text"
                    maxLength={120}
                    value={aiGoal}
                    onChange={(e) => setAiGoal(e.target.value)}
                    placeholder="Ví dụ: Làm bánh ngọt, Chăm con nhỏ, Bán hàng livestream..."
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
                  />

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {AI_EXAMPLE_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setAiGoal(chip)}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    Số lượng từ muốn tạo:
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {([8, 12, 15] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setAiCount(cnt)}
                        className={`min-h-[38px] rounded-lg px-4 text-xs font-bold transition-colors cursor-pointer ${
                          aiCount === cnt
                            ? 'bg-[#0F294A] text-[#FAF8F5]'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                        }`}
                      >
                        {cnt} từ thực chiến
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {!hasFullVip ? (
                    <button
                      type="button"
                      onClick={onOpenCheckout}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
                    >
                      <Crown className="h-4 w-4" />
                      <span>Mở khóa VIP để dùng AI tạo bối cảnh riêng</span>
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={aiLoading}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer disabled:opacity-50"
                    >
                      {aiLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>AI đang biên soạn {aiCount} từ Biến tấu HSK 1+...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          <span>Tạo bộ {aiCount} từ &amp; lưu vào Sổ của tôi</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
